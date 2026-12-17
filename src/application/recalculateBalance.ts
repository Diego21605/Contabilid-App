import { collection, doc, getDocFromServer, getDocsFromServer, query, where, runTransaction, writeBatch, type Firestore, type DocumentData } from 'firebase/firestore';
import { decryptDoc, encryptDoc, requireEncryptionKey } from '../security';
import { canonicalizeDebtFields, canonicalizeMovement, moneyCents, readMovement, readStatus, signedImpact, validateId } from '../domain/movementLifecycle';
import { isCreditCardAccount } from '../utils/financialDomain';
import { isOpeningMovement } from '../domain/financialActivity';

type Opening = { balance: number; original: number | null };
const signature = (data: DocumentData) => JSON.stringify(Object.keys(data).sort().map(key => [key, data[key]]));
const openingDescription = (data: DocumentData) => [data.descripcion, data.description].some(v => typeof v === 'string' && /^Saldo (inicial|pendiente inicial)/i.test(v));

function readOpeningMovement(data: DocumentData) {
  const type = data.tipo ?? data.type;
  if (type !== 'apertura' && type !== 'opening') return readMovement(data);
  if ((data.tipo != null && data.tipo !== 'apertura') || (data.type != null && data.type !== 'opening')) throw new Error('Tipos de apertura inconsistentes.');
  const accountId = validateId(data.accountId ?? data.cuentaId, 'Cuenta asociada');
  if (data.accountId != null && data.cuentaId != null && data.accountId !== data.cuentaId) throw new Error('Cuentas asociadas inconsistentes.');
  const amount = moneyCents(data.monto ?? data.amount, 'Apertura');
  if (amount <= 0 || (data.monto != null && data.amount != null && moneyCents(data.amount, 'Apertura') !== amount)) throw new Error('Monto de apertura inconsistente.');
  return { accountId, amount, type: 'opening' as const, status: readStatus(data) };
}

export async function createAccountWithOpening(db: Firestore, uid: string, rawKey: CryptoKey | null,
  data: DocumentData, linkedDebt: DocumentData | null, openingMovement: DocumentData | null) {
  const key = requireEncryptionKey(rawKey);
  // Validate numeric fields before encrypting or writing either document.
  for (const record of [data, linkedDebt]) {
    if (!record) continue;
    for (const field of ['creditLimit', 'initialDebt', 'originalDebt', 'originalDebtAmount', 'paidAmount', 'initialPaid', 'balance', 'minPayment', 'interestRate', 'interestPaidYear']) {
      if (record[field] != null && !Number.isFinite(record[field])) {
        throw new Error('Campo financiero inválido: ' + field + '.');
      }
    }
  }
  const balance = moneyCents(data.saldo, 'Apertura');
  const loan = data.tipo === 'deuda' && !isCreditCardAccount(data);
  if (data.tipo !== 'credito' && data.tipo !== 'deuda') throw new Error('Tipo de cuenta inválido.');
  if (data.tipo === 'deuda' && (!linkedDebt || balance < 0)) throw new Error('Deuda inicial inválida.');
  if (data.tipo === 'credito' && linkedDebt) throw new Error('Cuenta de activo con deuda vinculada.');
  if (data.tipo === 'deuda' && isCreditCardAccount(data)) {
    const limit = moneyCents(data.creditLimit, 'Cupo');
    if (limit <= 0 || balance > limit) throw new Error('La deuda inicial no puede superar el cupo de la tarjeta.');
  }
  const original = loan ? moneyCents(data.originalDebtAmount ?? data.originalDebt ?? linkedDebt?.originalDebt, 'Capital inicial') : null;
  if (original !== null && original < balance) throw new Error('Capital inicial inconsistente.');
  if ((balance !== 0) !== Boolean(openingMovement)) throw new Error('Movimiento de apertura inconsistente.');
  const ref = doc(collection(db, 'usuarios', uid, 'cuentas'));
  const debtRef = linkedDebt ? doc(collection(db, 'usuarios', uid, 'deudas')) : null;
  const movementRef = openingMovement ? doc(collection(db, 'usuarios', uid, 'movimientos')) : null;
  const opening: Opening = { balance, original };
  const loanFields = original === null ? {} : { originalDebt: original / 100, originalDebtAmount: original / 100, paidAmount: (original - balance) / 100 };
  const accountData = await encryptDoc(canonicalizeDebtFields({ ...data, ...loanFields, ...(debtRef ? { debtId: debtRef.id } : {}),
    ledgerOpening: opening, ledgerMovementCount: 0, openingMovementId: movementRef?.id ?? null }), key);
  const batch = writeBatch(db);
  batch.set(ref, accountData);
  if (debtRef && linkedDebt) batch.set(debtRef, await encryptDoc(canonicalizeDebtFields({ ...linkedDebt, ...loanFields, accountId: ref.id, balance: balance / 100 }), key));
  if (movementRef && openingMovement) batch.set(movementRef, await encryptDoc(canonicalizeMovement({ ...openingMovement,
    tipo: 'apertura', type: 'opening', movementKind: 'opening', accountId: ref.id, cuentaId: ref.id,
    openingBalance: balance / 100, isOpening: true, reconciliationStatus: 'conciliado', estadoConciliacion: 'conciliado' }), key));
  await batch.commit();
  return ref.id;
}

// Only migrate openings whose account stores the exact movement ID and opening
// balance. Unmarked historical movements are left for explicit reconciliation.
export async function migrateTrackedOpeningMovements(db: Firestore, uid: string, rawKey: CryptoKey | null) {
  const key = requireEncryptionKey(rawKey);
  const accounts = await getDocsFromServer(collection(db, 'usuarios', uid, 'cuentas'));
  let migrated = 0;
  for (const accountSnap of accounts.docs) {
    const account = await decryptDoc(accountSnap.data(), key);
    const movementId = account.openingMovementId;
    const opening = account.ledgerOpening as Opening | undefined;
    if (typeof movementId !== 'string' || !opening || !Number.isSafeInteger(opening.balance) || opening.balance === 0) continue;
    const movementRef = doc(db, 'usuarios', uid, 'movimientos', validateId(movementId, 'Apertura'));
    const movementSnap = await getDocFromServer(movementRef);
    if (!movementSnap.exists()) continue;
    const movement = await decryptDoc(movementSnap.data(), key);
    if (!movement.isOpening && !openingDescription(movement)) continue;
    const parsed = readOpeningMovement(movement);
    const expectedType = account.tipo === 'deuda' || opening.balance < 0 ? 'expense' : 'income';
    if (parsed.accountId !== accountSnap.id || parsed.amount !== Math.abs(opening.balance) || parsed.status === 'anulado' ||
        (parsed.type !== 'opening' && parsed.type !== expectedType)) throw new Error('No se pudo verificar una apertura existente; requiere conciliación manual.');
    if (movement.tipo === 'apertura' && movement.type === 'opening' && movement.movementKind === 'opening') continue;
    const changed = await runTransaction(db, async tx => {
      const currentSnap = await tx.get(movementRef);
      if (!currentSnap.exists()) throw new Error('La apertura cambió durante la migración; vuelve a intentarlo.');
      const current = await decryptDoc(currentSnap.data(), key);
      const verified = readOpeningMovement(current);
      if ((!current.isOpening && !openingDescription(current)) || verified.accountId !== accountSnap.id ||
          verified.amount !== Math.abs(opening.balance) || verified.status === 'anulado' ||
          (verified.type !== 'opening' && verified.type !== expectedType)) throw new Error('La apertura cambió durante la migración; requiere conciliación manual.');
      if (current.tipo === 'apertura' && current.type === 'opening' && current.movementKind === 'opening') return false;
      if (signature(currentSnap.data()!) !== signature(movementSnap.data()!)) throw new Error('La apertura cambió durante la migración; vuelve a intentarlo.');
      tx.set(movementRef, await encryptDoc(canonicalizeMovement({ ...current, tipo: 'apertura', type: 'opening', movementKind: 'opening', openingBalance: opening.balance / 100, isOpening: true }), key));
      return true;
    });
    if (changed) migrated++;
  }
  return migrated;
}

export function reconstructBalance(account: DocumentData, movements: { id: string; data: DocumentData }[]) {
  const type = account.tipo;
  if (type !== 'credito' && type !== 'deuda') throw new Error('Tipo de cuenta inválido.');
  const loan = type === 'deuda' && !isCreditCardAccount(account);
  const tracked = account.ledgerOpening != null;
  if (account.ledgerInvalidated) throw new Error('La cuenta tiene ajustes manuales; requiere conciliación.');
  const openings = movements.filter(m => isOpeningMovement(m.data) || (!tracked && openingDescription(m.data)));
  let opening: Opening;
  if (tracked) {
    opening = account.ledgerOpening;
    if (!Number.isSafeInteger(opening.balance) || (loan ? !Number.isSafeInteger(opening.original) : opening.original !== null)) throw new Error('Apertura inválida.');
    if (opening.balance !== 0) {
      if (openings.length !== 1 || openings[0].id !== account.openingMovementId) throw new Error('No se encontró la apertura registrada.');
    } else if (openings.length || account.openingMovementId != null) throw new Error('Apertura duplicada.');
  } else {
    // Historical text can help preview but does not prove complete history.
    if (type === 'deuda' || openings.length !== 1) throw new Error('No hay apertura verificable; requiere conciliación manual.');
    const parsed = readOpeningMovement(openings[0].data);
    if ((parsed.type !== 'income' && parsed.type !== 'opening') || parsed.status === 'anulado') throw new Error('Apertura histórica inconsistente.');
    opening = { balance: parsed.amount, original: null };
  }
  for (const item of openings) {
    const parsed = readOpeningMovement(item.data);
    const legacyType = type === 'deuda' || opening.balance < 0 ? 'expense' : 'income';
    if (parsed.status === 'anulado' || parsed.amount !== Math.abs(opening.balance) ||
        (parsed.type !== 'opening' && parsed.type !== legacyType)) throw new Error('Movimiento de apertura inconsistente.');
  }
  const ordinary = movements.filter(m => !openings.includes(m));
  if (tracked && account.ledgerMovementCount !== ordinary.length) throw new Error('El historial no coincide con el conteo registrado.');
  let balance = opening.balance;
  let original = opening.original;
  let active = 0;
  for (const { data } of ordinary) {
    const parsed = readMovement(data);
    if (parsed.status === 'anulado') {
      if (tracked && data.lifecycleReversed !== true) throw new Error('Anulación histórica no verificable.');
      continue;
    }
    const expected = signedImpact(parsed.amount, parsed.type, type, loan);
    const impact = data.accountImpact;
    if (impact == null && (tracked || type === 'deuda' || data.transferId || data.paymentId || /^Transferencia$/i.test(String(data.category ?? data.categoria)))) throw new Error('Movimiento sin impacto verificable.');
    if (impact && (impact.balance !== expected.balance || impact.original !== expected.original || impact.accountType !== expected.accountType || impact.loan !== expected.loan)) throw new Error('Impacto contable inconsistente.');
    balance += expected.balance;
    if (original !== null) original += expected.original;
    if (!Number.isSafeInteger(balance) || (original !== null && !Number.isSafeInteger(original))) throw new Error('Saldo fuera de rango.');
    active++;
  }
  if (type === 'deuda' && (balance < 0 || (loan && (original === null || original < balance)))) throw new Error('Saldo de deuda reconstruido inválido.');
  if (type === 'deuda' && !loan && account.creditLimit != null && balance > moneyCents(account.creditLimit, 'Cupo')) throw new Error('Saldo reconstruido excede el cupo.');
  return { balance: balance / 100, original: original === null ? null : original / 100, paid: original === null ? null : (original - balance) / 100, active, canApply: tracked };
}

async function fetchPreview(db: Firestore, uid: string, id: string, key: CryptoKey) {
  const accountRef = doc(db, 'usuarios', uid, 'cuentas', validateId(id, 'Cuenta'));
  const movementCol = collection(db, 'usuarios', uid, 'movimientos');
  const [accountSnap, a, b] = await Promise.all([getDocFromServer(accountRef),
    getDocsFromServer(query(movementCol, where('accountId', '==', id))),
    getDocsFromServer(query(movementCol, where('cuentaId', '==', id)))]);
  if (!accountSnap.exists()) throw new Error('Cuenta no encontrada.');
  const account = await decryptDoc(accountSnap.data(), key);
  const docs = [...new Map([...a.docs, ...b.docs].map(d => [d.id, d])).values()].sort((a, b) => a.id.localeCompare(b.id));
  if (docs.length > 400) throw new Error('Historial demasiado extenso para una conciliación interactiva segura.');
  const movements = await Promise.all(docs.map(async d => {
    const data = await decryptDoc(d.data(), key);
    const parsed = isOpeningMovement(data) ? readOpeningMovement(data) : readMovement(data);
    if (parsed.accountId !== id) throw new Error('Vinculación del movimiento inconsistente.');
    return { id: d.id, data };
  }));
  const result = reconstructBalance(account, movements);
  const current = moneyCents(account.saldo, 'Saldo actual') / 100;
  let debtSnap = null;
  if (account.tipo === 'deuda') {
    debtSnap = await getDocFromServer(doc(db, 'usuarios', uid, 'deudas', validateId(account.debtId, 'Deuda vinculada')));
    if (!debtSnap.exists() || (await decryptDoc(debtSnap.data(), key)).accountId !== id) throw new Error('Deuda vinculada inconsistente.');
  }
  const fingerprint = JSON.stringify([signature(accountSnap.data()), debtSnap ? signature(debtSnap.data()!) : null, docs.map(d => [d.id, signature(d.data())])]);
  return { result, current, fingerprint, account, accountSnap, debtSnap, docs };
}

export async function previewBalance(db: Firestore, uid: string, rawKey: CryptoKey | null, id: string) {
  const preview = await fetchPreview(db, uid, id, requireEncryptionKey(rawKey));
  return { ...preview.result, current: preview.current, fingerprint: preview.fingerprint };
}

export async function applyBalancePreview(db: Firestore, uid: string, rawKey: CryptoKey | null, id: string, fingerprint: string) {
  const key = requireEncryptionKey(rawKey);
  const preview = await fetchPreview(db, uid, id, key);
  if (preview.account.archived === true) throw new Error('Restaura la cuenta antes de conciliar su saldo.');
  if (!preview.result.canApply) throw new Error('Historial anterior no verificable; la vista es solo informativa.');
  if (preview.fingerprint !== fingerprint) throw new Error('Los datos cambiaron; genera otra vista previa.');
  const auditRef = doc(collection(db, 'usuarios', uid, 'historial_movimientos'));
  await runTransaction(db, async tx => {
    const snapshots = await Promise.all([tx.get(preview.accountSnap.ref), ...(preview.debtSnap ? [tx.get(preview.debtSnap.ref)] : []), ...preview.docs.map(d => tx.get(d.ref))]);
    const originals = [preview.accountSnap, ...(preview.debtSnap ? [preview.debtSnap] : []), ...preview.docs];
    if (snapshots.some((s, i) => !s.exists() || signature(s.data()!) !== signature(originals[i].data()!))) throw new Error('Los datos cambiaron; genera otra vista previa.');
    // All tracked balance writers update the account and count atomically.
    const result = preview.result;
    const capital = result.original === null ? {} : { originalDebt: result.original, originalDebtAmount: result.original, paidAmount: result.paid };
    const account = await encryptDoc(canonicalizeDebtFields({ ...preview.account, ...capital, saldo: result.balance }), key);
    const debt = preview.debtSnap ? await encryptDoc(canonicalizeDebtFields({ ...await decryptDoc(preview.debtSnap.data(), key), ...capital, balance: result.balance }), key) : null;
    const audit = await encryptDoc({ action: 'recalculate', accountId: id, before: preview.current, after: result.balance, fechaCreacion: new Date().toISOString() }, key);
    tx.set(preview.accountSnap.ref, account);
    if (preview.debtSnap && debt) tx.set(preview.debtSnap.ref, debt);
    tx.set(auditRef, audit);
  });
  return preview.result.balance;
}
