import { collection, doc, runTransaction, type Firestore, type Transaction, type DocumentData, type DocumentReference } from 'firebase/firestore';
import { decryptDoc, encryptDoc, requireEncryptionKey } from '../security';
import { isCreditCardAccount } from '../utils/financialDomain';
import { applyImpact, moneyCents, planLifecycle, readMovement, signedImpact, validateId, type AccountImpact, type MovementAction, type MovementRecord } from '../domain/movementLifecycle';

type Ref = DocumentReference<DocumentData>;
type LinkedAccount = {
  ref: Ref; data: DocumentData; debt?: { ref: Ref; data: DocumentData };
  balance: number; original: number | null; creditLimit?: number; accountType: 'credito' | 'deuda'; loan: boolean;
};

async function readAccount(tx: Transaction, db: Firestore, uid: string, id: string, key: CryptoKey): Promise<LinkedAccount> {
  const ref = doc(db, 'usuarios', uid, 'cuentas', id);
  const snapshot = await tx.get(ref);
  if (!snapshot.exists()) throw new Error('Cuenta asociada no encontrada.');
  const data = await decryptDoc(snapshot.data(), key);
  const balance = moneyCents(data.saldo, 'Saldo');
  if (data.tipo !== 'credito' && data.tipo !== 'deuda') throw new Error('Tipo de cuenta no reconocido.');
  if (data.tipo === 'credito') {
    if (data.debtId) throw new Error('Cuenta con deuda vinculada inconsistente.');
    return { ref, data, balance, original: null, accountType: 'credito', loan: false };
  }
  if (balance < 0) throw new Error('Deuda legacy negativa; requiere conciliación.');
  const debtRef = doc(db, 'usuarios', uid, 'deudas', validateId(data.debtId, 'Deuda vinculada'));
  const debtSnap = await tx.get(debtRef);
  if (!debtSnap.exists()) throw new Error('Deuda vinculada no encontrada.');
  const linked = await decryptDoc(debtSnap.data(), key);
  if (linked.accountId !== id || moneyCents(linked.balance, 'Saldo de deuda') !== balance) throw new Error('Saldo o vinculación de deuda inconsistente.');
  const debt = { ref: debtRef, data: linked };
  if (isCreditCardAccount(data)) {
    const creditLimit = moneyCents(data.creditLimit, 'Cupo');
    if (creditLimit <= 0) throw new Error('Tarjeta sin cupo válido.');
    return { ref, data, debt, balance, original: null, accountType: 'deuda', loan: false, creditLimit };
  }
  // Do not guess capital from conflicting legacy fields.
  const originals = [data.originalDebtAmount, data.originalDebt, linked.originalDebtAmount, linked.originalDebt].filter(v => v != null).map(v => moneyCents(v, 'Deuda original'));
  const original = originals[0];
  if (original === undefined || original < balance || originals.some(v => v !== original)) throw new Error('Capital de deuda inconsistente; requiere conciliación.');
  const paid = [data.paidAmount, linked.paidAmount].filter(v => v != null).map(v => moneyCents(v, 'Capital pagado'));
  if (paid.some(v => v !== original - balance)) throw new Error('Capital pagado inconsistente; requiere conciliación.');
  return { ref, data, debt, balance, original, accountType: 'deuda', loan: true };
}

function impactFor(movement: MovementRecord, parsed: ReturnType<typeof readMovement>, account: LinkedAccount, paired: boolean): AccountImpact {
  const impact = signedImpact(parsed.amount, parsed.type, account.accountType, account.loan);
  const stored = movement.accountImpact as AccountImpact | undefined;
  if (stored != null) {
    if (stored.balance !== impact.balance || stored.original !== impact.original || stored.accountType !== impact.accountType || stored.loan !== impact.loan) throw new Error('Impacto histórico incompatible con la cuenta; requiere conciliación.');
    return stored;
  }
  // An old debt movement may have been clamped, or may have changed only
  // saldo (not principal). Its amount alone does not prove the actual effect.
  if (!paired && account.accountType === 'deuda') throw new Error('Movimiento de deuda anterior sin impacto verificable; requiere conciliación manual.');
  return impact;
}

async function prepareAccountWrites(account: LinkedAccount, impact: AccountImpact, factor: number, key: CryptoKey) {
  const patch = applyImpact(account.balance, account.original, impact, factor, account.creditLimit);
  const { saldo, ...capital } = patch;
  const writes: { ref: Ref; data: DocumentData }[] = [
    { ref: account.ref, data: await encryptDoc({ ...account.data, ...patch }, key) },
  ];
  if (account.debt) writes.push({ ref: account.debt.ref, data: await encryptDoc({ ...account.debt.data, ...capital, balance: saldo }, key) });
  return { writes, after: saldo };
}

// New ordinary movements record the exact financial effect and commit with
// the account and linked debt. No rounding/clamping of unrecorded amounts.
export async function recordAccountMovement(db: Firestore, uid: string, rawKey: CryptoKey | null, data: MovementRecord): Promise<string> {
  const key = requireEncryptionKey(rawKey);
  validateId(uid, 'Usuario');
  if (data.transferId != null) throw new Error('Usa el servicio de transferencias.');
  const parsed = readMovement(data);
  if (parsed.status === 'anulado') throw new Error('No se puede registrar un movimiento anulado.');
  const movementRef = doc(collection(db, 'usuarios', uid, 'movimientos'));
  await runTransaction(db, async tx => {
    const account = await readAccount(tx, db, uid, parsed.accountId, key);
    const impact = signedImpact(parsed.amount, parsed.type, account.accountType, account.loan);
    const prepared = await prepareAccountWrites(account, impact, 1, key);
    const encrypted = await encryptDoc({ ...data, accountImpact: impact, reconciliationStatus: parsed.status, estadoConciliacion: parsed.status }, key);
    for (const write of prepared.writes) tx.set(write.ref, write.data);
    tx.set(movementRef, encrypted);
  });
  return movementRef.id;
}

export async function mutateMovement(db: Firestore, uid: string, rawKey: CryptoKey | null, id: string, action: MovementAction) {
  const key = requireEncryptionKey(rawKey);
  validateId(uid, 'Usuario');
  validateId(id, 'Movimiento');
  const movementRef = (movementId: string) => doc(db, 'usuarios', uid, 'movimientos', movementId);
  const audit = collection(db, 'usuarios', uid, 'historial_movimientos');
  const eventRef = doc(audit);
  const at = new Date().toISOString();
  return runTransaction(db, async tx => {
    const ref = movementRef(id);
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      if (action.kind === 'delete') return { changed: false, status: null };
      throw new Error('Movimiento no encontrado.');
    }
    const data = await decryptDoc(snap.data(), key);
    const parsed = readMovement(data);
    const entries = [{ ref, data, parsed }];
    let transferId: string | null = null;
    if (data.transferId != null) {
      transferId = validateId(data.transferId, 'Transferencia');
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(transferId)) throw new Error('Identificador de transferencia inválido.');
      const out = transferId + '-out';
      const incoming = transferId + '-in';
      if (id !== out && id !== incoming) throw new Error('Identificador de movimiento de transferencia inválido.');
      const otherRef = movementRef(id === out ? incoming : out);
      const otherSnap = await tx.get(otherRef);
      if (!otherSnap.exists()) throw new Error('Transferencia incompleta; requiere conciliación.');
      const other = await decryptDoc(otherSnap.data(), key);
      const otherParsed = readMovement(other);
      if (other.transferId !== transferId || parsed.accountId === otherParsed.accountId ||
          parsed.amount !== otherParsed.amount || parsed.status !== otherParsed.status || data.fecha !== other.fecha ||
          parsed.type !== (id === out ? 'expense' : 'income') ||
          otherParsed.type !== (id === out ? 'income' : 'expense')) throw new Error('Transferencia inconsistente; requiere conciliación.');
      entries.push({ ref: otherRef, data: other, parsed: otherParsed });
    } else if (data.accountImpact == null && [data.categoria, data.category].some(v => typeof v === 'string' && v.trim().toLowerCase() === 'transferencia')) {
      throw new Error('Transferencia anterior sin vínculo verificable; requiere conciliación manual.');
    }
    const plan = planLifecycle(parsed.status, action);
    if (!plan.changed) return { changed: false, status: plan.target };
    const writes: { ref: Ref; data: DocumentData }[] = [];
    const effects: { movementId: string; accountId: string; amount: number; type: string; before?: number; after?: number }[] = [];
    for (const entry of entries) {
      let verifiedImpact = entry.data.accountImpact;
      const detail = { movementId: entry.ref.id, accountId: entry.parsed.accountId, amount: entry.parsed.amount / 100, type: entry.parsed.type };
      if (plan.factor === 1 && entry.data.lifecycleReversed !== true) throw new Error('Anulación anterior sin reversión verificable; requiere conciliación manual.');
      if (plan.factor !== 0) {
        const account = await readAccount(tx, db, uid, entry.parsed.accountId, key);
        const impact = impactFor(entry.data, entry.parsed, account, Boolean(transferId));
        verifiedImpact = impact;
        const result = await prepareAccountWrites(account, impact, plan.factor, key);
        writes.push(...result.writes);
        effects.push({ ...detail, before: account.balance / 100, after: result.after });
      } else {
        effects.push(detail);
      }
      if (action.kind !== 'delete') {
        writes.push({ ref: entry.ref, data: await encryptDoc({ ...entry.data, reconciliationStatus: plan.target, estadoConciliacion: plan.target,
          ...(verifiedImpact != null ? { accountImpact: verifiedImpact } : {}), lifecycleReversed: plan.target === 'anulado', fechaActualizacion: at }, key) });
      }
    }
    if (new Set(writes.map(w => w.ref.path)).size !== writes.length) throw new Error('Documentos vinculados duplicados; requiere conciliación.');
    const history = await encryptDoc({ action: action.kind, previousStatus: parsed.status, nextStatus: plan.target, transferId, effects, fechaCreacion: at }, key);
    // All reads, validation and encryption finish before any writes. A failed
    // commit leaves movements, accounts, linked debts and history untouched.
    for (const write of writes) tx.set(write.ref, write.data);
    if (action.kind === 'delete') for (const entry of entries) tx.delete(entry.ref);
    tx.set(action.kind === 'delete' && transferId ? doc(audit, 'deleted-transfer-' + transferId) : eventRef, history);
    return { changed: true, status: plan.target };
  });
}
