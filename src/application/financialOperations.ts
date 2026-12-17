import { collection, doc, runTransaction, type Firestore } from 'firebase/firestore';
import { decryptDoc, encryptDoc, requireEncryptionKey } from '../security';
import { canonicalizeDebtFields, canonicalizeMovement, moneyCents, signedImpact, validateId } from '../domain/movementLifecycle';
import { readAccount, prepareAccountWrites } from './movementLifecycle';

export async function payDebt(db: Firestore, uid: string, rawKey: CryptoKey | null,
  request: { debtId: string; sourceId: string; total: number; interest: number; operationId: string; date: string }) {
  const key = requireEncryptionKey(rawKey);
  const total = moneyCents(request.total, 'Pago total');
  const interest = moneyCents(request.interest, 'Intereses');
  const capital = total - interest;
  if (total <= 0 || interest < 0 || capital < 0) throw new Error('El pago debe ser positivo y los intereses no pueden superar el total.');
  const operationId = validateId(request.operationId, 'Operación');
  const date = new Date(request.date);
  if (!Number.isFinite(date.getTime())) throw new Error('Fecha inválida.');
  const markerRef = doc(db, 'usuarios', uid, 'pagos_deuda', operationId);
  const debtRef = doc(db, 'usuarios', uid, 'deudas', validateId(request.debtId, 'Deuda'));
  return runTransaction(db, async tx => {
    const marker = await tx.get(markerRef);
    if (marker.exists()) {
      const previous = await decryptDoc(marker.data(), key);
      if (previous.debtId !== request.debtId || previous.sourceId !== request.sourceId || previous.total !== request.total || previous.interest !== request.interest) throw new Error('Identificador de pago ya utilizado.');
      return { changed: false };
    }
    const debtSnap = await tx.get(debtRef);
    if (!debtSnap.exists()) throw new Error('Deuda no encontrada.');
    const debt = await decryptDoc(debtSnap.data(), key);
    const targetId = validateId(debt.accountId, 'Cuenta vinculada');
    if (targetId === request.sourceId) throw new Error('La cuenta de origen debe ser distinta de la deuda.');
    const source = await readAccount(tx, db, uid, validateId(request.sourceId, 'Cuenta de origen'), key);
    const target = await readAccount(tx, db, uid, targetId, key, true);
    if (source.accountType !== 'credito' || target.accountType !== 'deuda' || target.debt?.ref.path !== debtRef.path) throw new Error('Selecciona una cuenta de activo y una deuda vinculada válida.');
    if (source.balance < total) throw new Error('Saldo insuficiente en la cuenta de origen.');
    if (capital > target.balance) throw new Error('El capital supera el saldo pendiente.');
    const outImpact = signedImpact(total, 'expense', 'credito');
    const inImpact = signedImpact(capital, 'income', 'deuda', target.loan);
    const out = await prepareAccountWrites(source, outImpact, 1, key, 1);
    const incoming = await prepareAccountWrites(target, inImpact, 1, key, capital > 0 ? 1 : 0, interest);
    const movement = async (accountId: string, amount: number, type: 'income' | 'expense', impact: typeof outImpact) => {
      const description = type === 'expense' ? 'Pago de deuda (capital e intereses)' : 'Abono a capital';
      return encryptDoc(canonicalizeMovement({ accountId, cuentaId: accountId, amount: amount / 100, monto: amount / 100, type,
        tipo: type === 'income' ? 'ingreso' : 'egreso', category: 'Pago Deuda', categoria: 'Pago Deuda',
        description, descripcion: description, fecha: date.toISOString().slice(0, 10), date: date.toISOString(),
        fechaCreacion: date.toISOString(), accountImpact: impact, paymentId: operationId,
        reconciliationStatus: 'conciliado', estadoConciliacion: 'conciliado' }), key);
    };
    const outRef = doc(db, 'usuarios', uid, 'movimientos', 'payment-' + operationId + '-out');
    const inRef = doc(db, 'usuarios', uid, 'movimientos', 'payment-' + operationId + '-in');
    const [outSnap, inSnap] = await Promise.all([tx.get(outRef), tx.get(inRef)]);
    if (outSnap.exists() || inSnap.exists()) throw new Error('Identificador de movimiento de pago ya utilizado.');
    const [outDoc, inDoc, markerData] = await Promise.all([
      movement(request.sourceId, total, 'expense', outImpact), capital > 0 ? movement(targetId, capital, 'income', inImpact) : Promise.resolve(null),
      encryptDoc({ debtId: request.debtId, sourceId: request.sourceId, targetId, total: request.total, capital: capital / 100, interest: request.interest, fechaCreacion: date.toISOString() }, key)
    ]);
    for (const write of [...out.writes, ...incoming.writes]) tx.set(write.ref, write.data);
    tx.set(outRef, outDoc); if (inDoc) tx.set(inRef, inDoc); tx.set(markerRef, markerData);
    return { changed: true };
  });
}

export async function executeAutomaticDebit(db: Firestore, uid: string, rawKey: CryptoKey | null, debitId: string, now: Date, manual = false) {
  const key = requireEncryptionKey(rawKey);
  if (!Number.isFinite(now.getTime())) throw new Error('Fecha inválida.');
  // Use one UTC calendar across devices, matching the historical month marker.
  const period = String(now.getUTCFullYear()) + '-' + String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = now.getUTCDate();
  const debitRef = doc(db, 'usuarios', uid, 'debitos_automaticos', validateId(debitId, 'Débito'));
  const operationId = 'debit-' + debitId + '-' + period;
  const executionRef = doc(db, 'usuarios', uid, 'ejecuciones_debito', operationId);
  const movementRef = doc(db, 'usuarios', uid, 'movimientos', operationId);
  return runTransaction(db, async tx => {
    const [debitSnap, execution, movement] = await Promise.all([tx.get(debitRef), tx.get(executionRef), tx.get(movementRef)]);
    if (!debitSnap.exists()) return { status: 'skipped' } as const;
    const debit = await decryptDoc(debitSnap.data(), key);
    if (execution.exists()) return { status: 'skipped' } as const;
    if (movement.exists()) throw new Error('Ejecución anterior inconsistente.');
    if (debit.active !== true) return { status: 'skipped' } as const;
    if (debit.lastExecutedDate && !/^\d{4}-\d{2}$/.test(debit.lastExecutedDate)) throw new Error('Período de débito inválido.');
    if (debit.lastExecutedDate >= period) return { status: 'skipped' } as const;
    if (!Number.isInteger(debit.dayOfMonth) || debit.dayOfMonth < 1 || debit.dayOfMonth > 31) throw new Error('Día de débito inválido.');
    if (!manual && day < Math.min(debit.dayOfMonth, new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate())) return { status: 'skipped' } as const;
    const amount = moneyCents(debit.amount, 'Débito');
    if (amount <= 0) throw new Error('Monto de débito inválido.');
    const accountId = validateId(debit.accountId, 'Cuenta de débito');
    const account = await readAccount(tx, db, uid, accountId, key);
    if (account.accountType !== 'credito') throw new Error('El débito automático requiere una cuenta de activo.');
    if (account.balance < amount) return { status: 'insufficient_funds', name: debit.name } as const;
    const impact = signedImpact(amount, 'expense', 'credito');
    const prepared = await prepareAccountWrites(account, impact, 1, key, 1);
    const date = now.toISOString();
    const description = 'Débito Automático - ' + String(debit.name);
    const [encryptedMovement, encryptedDebit, receipt] = await Promise.all([
      encryptDoc(canonicalizeMovement({ accountId, cuentaId: accountId, amount: debit.amount, monto: debit.amount, type: 'expense', tipo: 'egreso',
        category: debit.category ?? 'Otros', categoria: debit.category ?? 'Otros', description, descripcion: description,
        fecha: period + '-' + String(day).padStart(2, '0'), date, fechaCreacion: date,
        accountImpact: impact, automaticDebitId: debitId, automaticDebitPeriod: period,
        reconciliationStatus: 'conciliado', estadoConciliacion: 'conciliado' }), key),
      encryptDoc({ ...debit, lastExecutedDate: period, status: 'ok' }, key),
      encryptDoc({ debitId, accountId, period, amount: debit.amount, fechaCreacion: date }, key)
    ]);
    for (const write of prepared.writes) tx.set(write.ref, write.data);
    tx.set(movementRef, encryptedMovement); tx.set(debitRef, encryptedDebit); tx.set(executionRef, receipt);
    return { status: 'executed', name: debit.name, amount: debit.amount } as const;
  });
}

// The existing manual debt edit must not race with reconciliation or leave
// the linked account and debt inconsistent. Financial edits invalidate opening-based replay.
export async function updateLinkedDebt(db: Firestore, uid: string, rawKey: CryptoKey | null,
  debtId: string, changes: { balance: number; originalDebt: number; minPayment: number; dueDate: string; interestRate: number; fechaInicio?: string }) {
  const key = requireEncryptionKey(rawKey);
  const balance = moneyCents(changes.balance, 'Saldo');
  const original = moneyCents(changes.originalDebt, 'Capital');
  if (balance < 0 || original < balance || moneyCents(changes.minPayment, 'Cuota') < 0 ||
      !Number.isFinite(changes.interestRate) || changes.interestRate < 0) throw new Error('Valores de deuda inválidos.');
  await runTransaction(db, async tx => {
    const debtRef = doc(db, 'usuarios', uid, 'deudas', validateId(debtId, 'Deuda'));
    const debtSnap = await tx.get(debtRef);
    if (!debtSnap.exists()) throw new Error('Deuda no encontrada.');
    const debt = await decryptDoc(debtSnap.data(), key);
    const account = await readAccount(tx, db, uid, validateId(debt.accountId, 'Cuenta vinculada'), key, true);
    if (account.accountType !== 'deuda' || account.debt?.ref.id !== debtId) throw new Error('Vinculación de deuda inválida.');
    const isCard = !account.loan;
    const updatedLimit = isCard ? moneyCents(changes.originalDebt, 'Cupo') : undefined;
    if (isCard && (updatedLimit === undefined || updatedLimit <= 0 || balance > updatedLimit)) throw new Error('El saldo de tarjeta no puede superar el cupo disponible.');
    const changed = debt.balance !== changes.balance || debt.originalDebt !== changes.originalDebt ||
      account.data.saldo !== changes.balance;
    const loanFields = isCard
      ? { creditLimit: changes.originalDebt, originalDebt: changes.originalDebt }
      : { originalDebt: changes.originalDebt, originalDebtAmount: changes.originalDebt, paidAmount: (original - balance) / 100 };
    const [accountData, debtData] = await Promise.all([
      encryptDoc(canonicalizeDebtFields({ ...account.data, ...loanFields, saldo: changes.balance, ...(changed ? { ledgerInvalidated: true } : {}) }), key),
      encryptDoc(canonicalizeDebtFields({ ...debt, ...changes, ...loanFields }), key)
    ]);
    tx.set(account.ref, accountData); tx.set(debtRef, debtData);
  });
}


export async function contributeToSavingsGoal(db: Firestore, uid: string, rawKey: CryptoKey | null,
  request: { goalId: string; sourceId: string; amount: number; operationId: string; date: string; note?: string }) {
  const key = requireEncryptionKey(rawKey);
  const amount = moneyCents(request.amount, 'Aporte');
  if (amount <= 0) throw new Error('El aporte debe ser mayor que cero.');
  const operationId = validateId(request.operationId, 'Operación');
  const goalId = validateId(request.goalId, 'Meta');
  const sourceId = validateId(request.sourceId, 'Cuenta de origen');
  const date = new Date(request.date);
  if (!Number.isFinite(date.getTime())) throw new Error('Fecha inválida.');
  const markerRef = doc(db, 'usuarios', uid, 'aportes_metas', operationId);
  const goalRef = doc(db, 'usuarios', uid, 'metas', goalId);
  const movementRef = doc(db, 'usuarios', uid, 'movimientos', 'goal-' + operationId);
  return runTransaction(db, async tx => {
    const [markerSnap, goalSnap, movementSnap] = await Promise.all([
      tx.get(markerRef), tx.get(goalRef), tx.get(movementRef)
    ]);
    if (markerSnap.exists()) {
      const marker = await decryptDoc(markerSnap.data(), key);
      if (marker.goalId !== goalId || marker.sourceId !== sourceId || moneyCents(marker.amount, 'Aporte') !== amount) {
        throw new Error('Identificador de aporte ya utilizado.');
      }
      if (!movementSnap.exists() || marker.movementId !== movementRef.id) throw new Error('Aporte anterior inconsistente; requiere conciliación.');
      return { changed: false };
    }
    if (movementSnap.exists()) throw new Error('Identificador de movimiento de aporte ya utilizado.');
    if (!goalSnap.exists()) throw new Error('Meta de ahorro no encontrada.');
    const [goal, source] = await Promise.all([
      decryptDoc(goalSnap.data(), key),
      readAccount(tx, db, uid, sourceId, key)
    ]);
    if (source.accountType !== 'credito') throw new Error('Selecciona una cuenta de activo como origen del aporte.');
    if (source.balance < amount) throw new Error('Saldo insuficiente en la cuenta de origen.');
    const currentSaved = moneyCents(goal.currentSaved ?? 0, 'Saldo de la meta');
    if (currentSaved < 0) throw new Error('Saldo de la meta inconsistente.');
    const nextSaved = currentSaved + amount;
    if (!Number.isSafeInteger(nextSaved)) throw new Error('El saldo de la meta excede el límite permitido.');
    const amountValue = amount / 100;
    const dateIso = date.toISOString();
    const impact = signedImpact(amount, 'expense', 'credito');
    const prepared = await prepareAccountWrites(source, impact, 1, key, 1);
    const contribution = {
      id: operationId, movementId: movementRef.id, amount: amountValue, date: dateIso,
      note: request.note?.trim() || 'Aporte a la meta', sourceAccountId: sourceId,
      reconciliationStatus: 'conciliado'
    };
    const [goalData, movementData, markerData] = await Promise.all([
      encryptDoc({ ...goal, currentSaved: nextSaved / 100, history: [contribution, ...(Array.isArray(goal.history) ? goal.history : [])] }, key),
      encryptDoc(canonicalizeMovement({
        accountId: sourceId, cuentaId: sourceId, amount: amountValue, monto: amountValue,
        type: 'expense', tipo: 'egreso', category: 'Transferencia', categoria: 'Transferencia',
        description: 'Aporte a meta: ' + String(goal.name ?? 'Meta'), descripcion: 'Aporte a meta: ' + String(goal.name ?? 'Meta'),
        fecha: dateIso.slice(0, 10), date: dateIso, fechaCreacion: dateIso,
        accountImpact: impact, movementKind: 'transfer', savingsGoalId: goalId, goalContributionId: operationId,
        reconciliationStatus: 'conciliado', estadoConciliacion: 'conciliado'
      }), key),
      encryptDoc({ goalId, sourceId, amount: amountValue, movementId: movementRef.id, status: 'conciliado', fechaCreacion: dateIso }, key)
    ]);
    for (const write of prepared.writes) tx.set(write.ref, write.data);
    tx.set(goalRef, goalData);
    tx.set(movementRef, movementData);
    tx.set(markerRef, markerData);
    return { changed: true };
  });
}

export async function deleteSavingsGoal(db: Firestore, uid: string, rawKey: CryptoKey | null, goalId: string) {
  const key = requireEncryptionKey(rawKey);
  const ref = doc(db, 'usuarios', uid, 'metas', validateId(goalId, 'Meta'));
  return runTransaction(db, async tx => {
    const snapshot = await tx.get(ref);
    if (!snapshot.exists()) return false;
    const goal = await decryptDoc(snapshot.data(), key);
    const saved = moneyCents(goal.currentSaved ?? 0, 'Saldo de la meta');
    const hasHistory = Array.isArray(goal.history) && goal.history.some((entry: any) => entry?.reconciliationStatus !== 'eliminado');
    if (saved > 0 || hasHistory) throw new Error('No se puede eliminar una meta con saldo o aportes vinculados. Anula o elimina sus aportes primero.');
    tx.delete(ref);
    return true;
  });
}
