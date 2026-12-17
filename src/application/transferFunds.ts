import { collection, doc, runTransaction, type Firestore, type DocumentData, type DocumentReference } from 'firebase/firestore';
import { decryptDoc, encryptDoc } from '../security';
import { ledgerCountPatch } from './movementLifecycle';
import { canonicalizeDebtFields, canonicalizeMovement, moneyCents, signedImpact } from '../domain/movementLifecycle';
import { planTransfer, type TransferAccount, type AccountPatch } from '../domain/transfer';

export class TransferOperationConflictError extends Error {
  readonly code = 'transfer-operation-conflict';

  constructor(message: string) {
    super(message);
    this.name = 'TransferOperationConflictError';
  }
}

export interface TransferRequest {
  sourceId: string;
  targetId: string;
  amount: number;
  date: string;
  dateISO: string;
  description: string;
  allowOverdraft?: boolean;
  metadata?: Record<string, unknown>;
  operationId?: string;
}

// Both forms use this service. No UI state or writes outside the transaction.
export async function transferFunds(db: Firestore, uid: string, key: CryptoKey | null, request: TransferRequest): Promise<string> {
  if (!uid || !key || !globalThis.crypto?.subtle || (key as CryptoKey & { isMock?: boolean }).isMock) {
    throw new Error('Se requiere una clave de cifrado valida para transferir.');
  }
  if (!request.sourceId || !request.targetId || request.sourceId === request.targetId) throw new Error('Selecciona dos cuentas diferentes.');
  if (!Number.isFinite(request.amount) || request.amount <= 0) throw new Error('Monto invalido.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(request.date) || !Number.isFinite(Date.parse(request.dateISO))) throw new Error('Fecha invalida.');
  const movements = collection(db, 'usuarios', uid, 'movimientos');
  const operationId = request.operationId ?? doc(movements).id;
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(operationId)) throw new Error('Identificador de operacion invalido.');
  const outRef = doc(movements, operationId + '-out');
  const inRef = doc(movements, operationId + '-in');
  const sourceRef = doc(db, 'usuarios', uid, 'cuentas', request.sourceId);
  const targetRef = doc(db, 'usuarios', uid, 'cuentas', request.targetId);
  const createdAt = new Date().toISOString();

  await runTransaction(db, async transaction => {
    const [outSnap, inSnap, sourceSnap, targetSnap] = await Promise.all([
      transaction.get(outRef), transaction.get(inRef), transaction.get(sourceRef), transaction.get(targetRef),
    ]);
    const deleted = await transaction.get(doc(db, 'usuarios', uid, 'historial_movimientos', 'deleted-transfer-' + operationId));
    if (deleted.exists()) throw new Error('La transferencia ya fue eliminada; utiliza una nueva operación.');
    if (outSnap.exists() || inSnap.exists()) {
      if (!outSnap.exists() || !inSnap.exists()) throw new TransferOperationConflictError('Transferencia previa incompleta; requiere conciliacion.');
      const [out, incoming] = await Promise.all([decryptDoc(outSnap.data(), key), decryptDoc(inSnap.data(), key)]);
      if (out.transferId !== operationId || incoming.transferId !== operationId ||
          out.accountId !== request.sourceId || incoming.accountId !== request.targetId ||
          out.amount !== request.amount || incoming.amount !== request.amount ||
          out.fecha !== request.date || incoming.fecha !== request.date) throw new TransferOperationConflictError('Identificador de transferencia ya utilizado.');
      return;
    }
    if (!sourceSnap.exists() || !targetSnap.exists()) throw new Error('Cuentas no encontradas.');
    const [sourceData, targetData] = await Promise.all([decryptDoc(sourceSnap.data(), key), decryptDoc(targetSnap.data(), key)]);
    if (sourceData.archived === true || targetData.archived === true) throw new Error('Una cuenta está archivada. Restáurala antes de transferir.');
    type LinkedDebt = { ref: DocumentReference<DocumentData>; data: DocumentData };
    async function readDebt(account: DocumentData, accountId: string): Promise<LinkedDebt | null> {
      if (account.tipo !== 'deuda' && !account.debtId) return null;
      if (account.tipo !== 'deuda' || typeof account.debtId !== 'string' || !account.debtId) {
        throw new Error('Cuenta de deuda sin vinculacion consistente; requiere conciliacion.');
      }
      const ref = doc(db, 'usuarios', uid, 'deudas', account.debtId);
      const snap = await transaction.get(ref);
      if (!snap.exists()) throw new Error('Deuda vinculada no encontrada.');
      const data = await decryptDoc(snap.data(), key!);
      if (data.archived === true) throw new Error('La deuda vinculada está archivada.');
      if (data.accountId !== accountId) throw new Error('Vinculacion de deuda inconsistente.');
      return { ref, data };
    }
    const [sourceDebt, targetDebt] = await Promise.all([readDebt(sourceData, request.sourceId), readDebt(targetData, request.targetId)]);
    function forPlanning(data: DocumentData, id: string, debt: LinkedDebt | null): TransferAccount {
      return { ...data, id, saldo: data.saldo,
        originalDebtAmount: data.originalDebtAmount ?? data.originalDebt ?? debt?.data.originalDebtAmount ?? debt?.data.originalDebt,
        paidAmount: data.paidAmount ?? debt?.data.paidAmount ?? data.initialPaid,
      };
    }
    const plan = planTransfer(forPlanning(sourceData, request.sourceId, sourceDebt), forPlanning(targetData, request.targetId, targetDebt), request.amount, request.allowOverdraft);
    const movement = (outgoing: boolean) => {
      const accountId = outgoing ? request.sourceId : request.targetId;
      const other = outgoing ? targetData : sourceData;
      const account = outgoing ? sourceData : targetData;
      const accountPatch = outgoing ? plan.source : plan.target;
      const accountImpact = signedImpact(moneyCents(request.amount, 'Monto'), outgoing ? 'expense' : 'income', account.tipo, accountPatch.originalDebtAmount !== undefined);
      const description = request.description + (outgoing ? ' (Enviado a ' : ' (Recibido de ') + (other.nombre ?? 'Cuenta') + ')';
      return { ...request.metadata, transferId: operationId, movementKind: 'transfer', accountImpact, accountId, cuentaId: accountId,
        monto: request.amount, amount: request.amount, tipo: outgoing ? 'egreso' : 'ingreso', type: outgoing ? 'expense' : 'income',
        categoria: 'Transferencia', category: 'Transferencia', descripcion: description, description,
        fecha: request.date, date: request.dateISO, fechaCreacion: createdAt };
    };
    function debtData(debt: LinkedDebt, patch: AccountPatch) {
      const { saldo, ...rest } = patch;
      return canonicalizeDebtFields({ ...debt.data, ...rest, balance: saldo });
    }
    // Finish every read and encryption before issuing any transaction writes.
    const [outData, inData, sourceEncrypted, targetEncrypted, sourceDebtEncrypted, targetDebtEncrypted] = await Promise.all([
      encryptDoc(canonicalizeMovement(movement(true)), key), encryptDoc(canonicalizeMovement(movement(false)), key),
      encryptDoc(canonicalizeDebtFields({ ...sourceData, ...plan.source, ...ledgerCountPatch(sourceData, 1) }), key), encryptDoc(canonicalizeDebtFields({ ...targetData, ...plan.target, ...ledgerCountPatch(targetData, 1) }), key),
      sourceDebt ? encryptDoc(debtData(sourceDebt, plan.source), key) : Promise.resolve(null),
      targetDebt ? encryptDoc(debtData(targetDebt, plan.target), key) : Promise.resolve(null),
    ]);
    transaction.set(outRef, outData);
    transaction.set(inRef, inData);
    transaction.set(sourceRef, sourceEncrypted);
    transaction.set(targetRef, targetEncrypted);
    if (sourceDebt && sourceDebtEncrypted) transaction.set(sourceDebt.ref, sourceDebtEncrypted);
    if (targetDebt && targetDebtEncrypted) transaction.set(targetDebt.ref, targetDebtEncrypted);
  });
  return operationId;
}

