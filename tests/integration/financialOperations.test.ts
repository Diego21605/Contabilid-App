import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, getDocs, collection, terminate, deleteDoc } from 'firebase/firestore';
import { deriveKeyFromGoogleUid, encryptDoc, decryptDoc, secureUpdateDoc } from '../../src/security';
import { recordAccountMovement, mutateMovement } from '../../src/application/movementLifecycle';
import { contributeToSavingsGoal, executeAutomaticDebit, payDebt, updateLinkedDebt } from '../../src/application/financialOperations';
import { isFinancialExpense, isInternalTransfer } from '../../src/domain/financialActivity';
import { createAccountWithOpening, migrateTrackedOpeningMovements, previewBalance, applyBalancePreview } from '../../src/application/recalculateBalance';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!host || !authHost || !/^(127\.0\.0\.1|localhost):\d+$/.test(host) || !/^(127\.0\.0\.1|localhost):\d+$/.test(authHost)) throw new Error('Solo emuladores locales.');

const movement = (accountId: string, amount: number, type: 'income' | 'expense') => ({
  accountId, cuentaId: accountId, amount, monto: amount, type, tipo: type === 'income' ? 'ingreso' : 'egreso',
  fecha: '2026-12-10', fechaCreacion: '2026-12-10T12:00:00.000Z'
});
async function fixture() {
  const app = initializeApp({ projectId: 'demo-contabilid-app', apiKey: 'demo-api-key' }, crypto.randomUUID());
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const db = getFirestore(app);
  const [hostname, port] = host!.split(':'); connectFirestoreEmulator(db, hostname, Number(port));
  try {
    const { user } = await signInAnonymously(auth);
    const uid = user.uid;
    // Compatible with both pre- and post-BUG-010 emulator rules; never production.
    const response = await fetch('http://' + host + '/v1/projects/demo-contabilid-app/databases/(default)/documents/access_control/' + encodeURIComponent(uid), {
      method: 'PATCH', headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { active: { booleanValue: true }, authorized: { booleanValue: true }, role: { stringValue: 'user' } } })
    });
    assert.ok(response.ok);
    const key = await deriveKeyFromGoogleUid(uid);
    const ref = (name: string, id: string) => doc(db, 'usuarios', uid, name, id);
    const put = async (name: string, id: string, data: any) => setDoc(ref(name, id), await encryptDoc(data, key));
    const read = async (name: string, id: string) => decryptDoc((await getDoc(ref(name, id))).data(), key);
    const list = (name: string) => getDocs(collection(db, 'usuarios', uid, name));
    const sourceId = await createAccountWithOpening(db, uid, key, { tipo: 'credito', saldo: 1000000 }, null, movement('', 1000000, 'income'));
    const targetId = await createAccountWithOpening(db, uid, key, { tipo: 'deuda', saldo: 500000, originalDebt: 500000 }, { originalDebt: 500000, interestPaidYear: 0 }, movement('', 500000, 'expense'));
    const debtId = (await read('cuentas', targetId)).debtId;
    return { db, uid, key, ref, put, read, list, sourceId, targetId, debtId, close: async () => { await terminate(db); await deleteApp(app); } };
  } catch (err) { await terminate(db); await deleteApp(app); throw err; }
}
const annul = { kind: 'transition', expected: 'conciliado', target: 'anulado' } as const;
const reactivate = { kind: 'transition', expected: 'anulado', target: 'pendiente' } as const;
const remove = { kind: 'delete' } as const;

test('reconstruct encrypted opening, active movements and annulments; confirmed repair and stale preview rejection', async () => {
  const f = await fixture();
  try {
    const id = await recordAccountMovement(f.db, f.uid, f.key, movement(f.sourceId, 50000, 'expense'));
    await recordAccountMovement(f.db, f.uid, f.key, movement(f.sourceId, 100000, 'income'));
    await mutateMovement(f.db, f.uid, f.key, id, annul);
    const preview = await previewBalance(f.db, f.uid, f.key, f.sourceId);
    assert.equal(preview.balance, 1100000);
    assert.equal(preview.active, 1);
    const account = await f.read('cuentas', f.sourceId);
    await f.put('cuentas', f.sourceId, { ...account, saldo: 123 });
    await assert.rejects(applyBalancePreview(f.db, f.uid, f.key, f.sourceId, preview.fingerprint), /cambiaron/);
    const fresh = await previewBalance(f.db, f.uid, f.key, f.sourceId);
    assert.equal(fresh.current, 123); assert.equal(fresh.balance, 1100000);
    await applyBalancePreview(f.db, f.uid, f.key, f.sourceId, fresh.fingerprint);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 1100000);
    const openingId = account.openingMovementId;
    await assert.rejects(mutateMovement(f.db, f.uid, f.key, openingId, remove), /apertura/);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 1100000);
  } finally { await f.close(); }
});

test('tracked legacy openings migrate to a distinct type and remain in the account ledger', async () => {
  const f = await fixture();
  try {
    const account = await f.read('cuentas', f.sourceId);
    const openingId = account.openingMovementId;
    const existing = await f.read('movimientos', openingId);
    const legacy = { ...existing, tipo: 'ingreso', type: 'income' };
    delete legacy.movementKind;
    delete legacy.openingBalance;
    await f.put('movimientos', openingId, legacy);

    assert.equal(await migrateTrackedOpeningMovements(f.db, f.uid, f.key), 1);
    assert.equal(await migrateTrackedOpeningMovements(f.db, f.uid, f.key), 0);
    const migrated = await f.read('movimientos', openingId);
    assert.equal(migrated.tipo, 'apertura');
    assert.equal(migrated.type, 'opening');
    assert.equal(migrated.openingBalance, 1000000);
    assert.equal((await previewBalance(f.db, f.uid, f.key, f.sourceId)).balance, 1000000);
  } finally { await f.close(); }
});

test('credit limit validation is enforced for account movements, debt edits, and card creation', async () => {
  const f = await fixture();
  try {
    const cardId = await createAccountWithOpening(f.db, f.uid, f.key, {
      tipo: 'deuda', subtipo: 'tarjeta_credito', isCreditCard: true, creditLimit: 5000000, saldo: 4500000
    }, { balance: 4500000, originalDebt: 5000000, originalDebtAmount: 5000000, interestPaidYear: 0 },
    movement('', 4500000, 'expense'));
    const card = await f.read('cuentas', cardId);
    const cardDebtId = card.debtId;
    const cardDebt = await f.read('deudas', cardDebtId);
    const movementCount = (await f.list('movimientos')).size;

    await assert.rejects(recordAccountMovement(f.db, f.uid, f.key, movement(cardId, 800000, 'expense')), /saldo inválido|cupo/i);
    await assert.rejects(updateLinkedDebt(f.db, f.uid, f.key, cardDebtId, {
      balance: 5100000, originalDebt: 5000000, minPayment: 100000, dueDate: '2026-12-30', interestRate: 20
    }), /deuda inválidos|cupo disponible/i);
    await assert.rejects(createAccountWithOpening(f.db, f.uid, f.key, {
      tipo: 'deuda', subtipo: 'tarjeta_credito', isCreditCard: true, creditLimit: 5000000, saldo: 5200000
    }, { balance: 5200000 }, movement('', 5200000, 'expense')), /cupo/i);

    assert.equal((await f.read('cuentas', cardId)).saldo, 4500000);
    assert.equal((await f.read('deudas', cardDebtId)).balance, cardDebt.balance);
    assert.equal((await f.list('movimientos')).size, movementCount);
  } finally { await f.close(); }
});

test('missing or unverified history never overwrites balance; legacy preview does not apply', async () => {
  const f = await fixture();
  try {
    const id = await recordAccountMovement(f.db, f.uid, f.key, movement(f.sourceId, 50000, 'expense'));
    await deleteDoc(f.ref('movimientos', id));
    await assert.rejects(previewBalance(f.db, f.uid, f.key, f.sourceId), /conteo/);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 950000);
    await f.put('cuentas', 'legacy', { tipo: 'credito', saldo: 120000 });
    await f.put('movimientos', 'legacy-opening', { ...movement('legacy', 100000, 'income'), descripcion: 'Saldo inicial - Efectivo' });
    await f.put('movimientos', 'legacy-expense', movement('legacy', 10000, 'expense'));
    const preview = await previewBalance(f.db, f.uid, f.key, 'legacy');
    assert.equal(preview.balance, 90000); assert.equal(preview.canApply, false);
    await assert.rejects(applyBalancePreview(f.db, f.uid, f.key, 'legacy', preview.fingerprint), /informativa/);
    assert.equal((await f.read('cuentas', 'legacy')).saldo, 120000);
  } finally { await f.close(); }
});

test('zero opening, debt original and linked balance reconstructed; manual edit invalidates ledger', async () => {
  const f = await fixture();
  try {
    const zero = await createAccountWithOpening(f.db, f.uid, f.key, { tipo: 'credito', saldo: 0 }, null, null);
    assert.equal((await previewBalance(f.db, f.uid, f.key, zero)).balance, 0);
    await recordAccountMovement(f.db, f.uid, f.key, movement(f.targetId, 50000, 'expense'));
    await recordAccountMovement(f.db, f.uid, f.key, movement(f.targetId, 100000, 'income'));
    const p = await previewBalance(f.db, f.uid, f.key, f.targetId);
    assert.equal(p.balance, 450000); assert.equal(p.original, 550000); assert.equal(p.paid, 100000);
    const debt = await f.read('deudas', f.debtId);
    await f.put('deudas', f.debtId, { ...debt, balance: 123 });
    const fresh = await previewBalance(f.db, f.uid, f.key, f.targetId);
    await applyBalancePreview(f.db, f.uid, f.key, f.targetId, fresh.fingerprint);
    assert.equal((await f.read('deudas', f.debtId)).balance, 450000);
    await updateLinkedDebt(f.db, f.uid, f.key, f.debtId, { balance: 400000, originalDebt: 550000, minPayment: 20000, dueDate: '2026-12-30', interestRate: 20 });
    await assert.rejects(previewBalance(f.db, f.uid, f.key, f.targetId), /ajustes manuales/);
  } finally { await f.close(); }
});

test('capital payment preserves net worth, interest decreases it; concurrent retry and paired reversal', async () => {
  const f = await fixture();
  try {
    const req = { debtId: f.debtId, sourceId: f.sourceId, total: 150000, interest: 50000, operationId: 'payment1', date: '2026-12-10T12:00:00Z' };
    const results = await Promise.all([payDebt(f.db, f.uid, f.key, req), payDebt(f.db, f.uid, f.key, req)]);
    assert.equal(results.filter(x => x.changed).length, 1);
    const source = await f.read('cuentas', f.sourceId); const debt = await f.read('deudas', f.debtId);
    assert.equal(source.saldo, 850000); assert.equal(debt.balance, 400000); assert.equal(debt.paidAmount, 100000); assert.equal(debt.interestPaidYear, 50000);
    assert.equal(source.saldo - debt.balance, 450000);
    assert.equal((await previewBalance(f.db, f.uid, f.key, f.targetId)).balance, 400000);
    await mutateMovement(f.db, f.uid, f.key, 'payment-payment1-out', annul);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 1000000); assert.equal((await f.read('deudas', f.debtId)).balance, 500000);
    assert.equal((await f.read('deudas', f.debtId)).interestPaidYear, 0);
    await mutateMovement(f.db, f.uid, f.key, 'payment-payment1-in', reactivate);
    assert.equal((await f.read('deudas', f.debtId)).interestPaidYear, 50000);
    await mutateMovement(f.db, f.uid, f.key, 'payment-payment1-out', remove);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 1000000); assert.equal((await f.read('deudas', f.debtId)).balance, 500000);
    assert.equal((await f.read('deudas', f.debtId)).interestPaidYear, 0);
    assert.equal((await payDebt(f.db, f.uid, f.key, req)).changed, false);
    assert.equal((await previewBalance(f.db, f.uid, f.key, f.sourceId)).balance, 1000000);
  } finally { await f.close(); }
});

test('payments reject overpayment, invalid interest, insufficient assets or wrong source without writes', async () => {
  const f = await fixture();
  try {
    const base = { debtId: f.debtId, sourceId: f.sourceId, total: 100000, interest: 0, operationId: 'bad', date: '2026-12-10T12:00:00Z' };
    for (const change of [{ total: 600000 }, { interest: -1 }, { interest: 120000 }, { total: 1100000, interest: 700000 }, { sourceId: f.targetId }]) {
      await assert.rejects(payDebt(f.db, f.uid, f.key, { ...base, ...change }));
    }
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 1000000); assert.equal((await f.read('deudas', f.debtId)).balance, 500000);
    assert.equal((await f.list('pagos_deuda')).size, 0);
    assert.equal((await f.list('movimientos')).size, 2);
  } finally { await f.close(); }
});

test('two simultaneous debits use current balance, unique receipt survives deletion; insufficient funds changes nothing', async () => {
  const f = await fixture();
  try {
    const debit = (amount: number) => ({ accountId: f.sourceId, amount, active: true, dayOfMonth: 1, lastExecutedDate: '', name: 'Débito' });
    await f.put('debitos_automaticos', 'a', debit(50000));
    await f.put('debitos_automaticos', 'b', debit(100000));
    const now = new Date('2026-12-10T12:00:00Z');
    const execute = (id: string) => executeAutomaticDebit(f.db, f.uid, f.key, id, now);
    const results = await Promise.all([execute('a'), execute('b'), execute('a')]);
    assert.equal(results.filter(x => x.status === 'executed').length, 2);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 850000);
    assert.equal((await f.list('ejecuciones_debito')).size, 2);
    assert.equal((await previewBalance(f.db, f.uid, f.key, f.sourceId)).balance, 850000);
    await f.put('debitos_automaticos', 'c', debit(900000));
    const before = await f.read('debitos_automaticos', 'c');
    assert.equal((await execute('c')).status, 'insufficient_funds');
    assert.deepEqual(await f.read('debitos_automaticos', 'c'), before);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 850000);
    await mutateMovement(f.db, f.uid, f.key, 'debit-a-2026-12', remove);
    assert.equal((await execute('a')).status, 'skipped');
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 900000);
  } finally { await f.close(); }
});

test('debit uses persisted schedule and active flag, clamps day to month end', async () => {
  const f = await fixture();
  try {
    await f.put('debitos_automaticos', 'late', { accountId: f.sourceId, amount: 100, active: true, dayOfMonth: 31, lastExecutedDate: '', name: 'Late' });
    const run = (day: string) => executeAutomaticDebit(f.db, f.uid, f.key, 'late', new Date(day + 'T12:00:00Z'));
    assert.equal((await run('2026-02-27')).status, 'skipped');
    assert.equal((await run('2026-02-28')).status, 'executed');
    assert.equal((await run('2026-02-28')).status, 'skipped');
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 999900);
  } finally { await f.close(); }
});

test('interest-only payment reduces assets without changing principal and reverses accrued interest', async () => {
  const f = await fixture();
  try {
    const req = { debtId: f.debtId, sourceId: f.sourceId, total: 50000, interest: 50000, operationId: 'interest', date: '2026-12-10T12:00:00Z' };
    await payDebt(f.db, f.uid, f.key, req);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 950000);
    assert.equal((await f.read('deudas', f.debtId)).balance, 500000);
    assert.equal((await f.read('deudas', f.debtId)).interestPaidYear, 50000);
    assert.equal((await f.list('movimientos')).size, 3);
    await mutateMovement(f.db, f.uid, f.key, 'payment-interest-out', annul);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 1000000);
    assert.equal((await f.read('deudas', f.debtId)).interestPaidYear, 0);
    await mutateMovement(f.db, f.uid, f.key, 'payment-interest-out', reactivate);
    assert.equal((await f.read('deudas', f.debtId)).interestPaidYear, 50000);
    await mutateMovement(f.db, f.uid, f.key, 'payment-interest-out', remove);
    assert.equal((await f.read('deudas', f.debtId)).interestPaidYear, 0);
    assert.equal((await previewBalance(f.db, f.uid, f.key, f.targetId)).balance, 500000);
  } finally { await f.close(); }
});

test('failed decryption during secure update preserves the existing encrypted document', async () => {
  const f = await fixture();
  try {
    const ref = f.ref('cuentas', 'protected-account');
    const original = { nombre: 'Cuenta privada', tipo: 'credito', saldo: 456000 };
    await setDoc(ref, await encryptDoc(original, f.key));

    const wrongKey = await deriveKeyFromGoogleUid('another-user');
    await assert.rejects(
      secureUpdateDoc(ref, original, { saldo: 0 }, wrongKey)
    );

    const stored = (await getDoc(ref)).data();
    assert.ok(stored);
    assert.equal(stored.isEncrypted, true);
    assert.equal(stored.saldo, undefined);
    assert.deepEqual(await decryptDoc(stored, f.key), original);
  } finally { await f.close(); }
});


test('savings goal contributions move funds internally and are idempotent', async () => {
  const f = await fixture();
  try {
    await f.put('metas', 'goal-one', { name: 'Viaje', targetAmount: 2000000, currentSaved: 0, history: [] });
    const request = { goalId: 'goal-one', sourceId: f.sourceId, amount: 500000, operationId: 'goal-op-1', date: '2026-12-16T12:00:00.000Z' };
    const concurrentResults = await Promise.all([
      contributeToSavingsGoal(f.db, f.uid, f.key, request),
      contributeToSavingsGoal(f.db, f.uid, f.key, request)
    ]);
    assert.deepEqual(concurrentResults.map(result => result.changed).sort(), [false, true]);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 500000);
    const goal = await f.read('metas', 'goal-one');
    assert.equal(goal.currentSaved, 500000);
    assert.equal(goal.history.length, 1);
    const movementRecord = await f.read('movimientos', 'goal-goal-op-1');
    assert.equal(movementRecord.movementKind, 'transfer');
    assert.equal(isInternalTransfer(movementRecord), true);
    assert.equal(isFinancialExpense(movementRecord), false);
  } finally { await f.close(); }
});

test('savings goal contribution rejects insufficient funds without partial writes', async () => {
  const f = await fixture();
  try {
    await f.put('metas', 'goal-two', { name: 'Computador', targetAmount: 2000000, currentSaved: 0, history: [] });
    await assert.rejects(contributeToSavingsGoal(f.db, f.uid, f.key, {
      goalId: 'goal-two', sourceId: f.sourceId, amount: 1500000, operationId: 'goal-op-2', date: '2026-12-16T12:00:00.000Z'
    }), /Saldo insuficiente/);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 1000000);
    assert.equal((await f.read('metas', 'goal-two')).currentSaved, 0);
    assert.equal((await f.list('aportes_metas')).size, 0);
    assert.equal((await f.list('movimientos')).size, 2);
  } finally { await f.close(); }
});

test('annulling, reactivating and deleting a savings contribution reverse both balances', async () => {
  const f = await fixture();
  try {
    await f.put('metas', 'goal-three', { name: 'Viaje', targetAmount: 2000000, currentSaved: 0, history: [] });
    const id = 'goal-op-3';
    await contributeToSavingsGoal(f.db, f.uid, f.key, {
      goalId: 'goal-three', sourceId: f.sourceId, amount: 500000, operationId: id, date: '2026-12-16T12:00:00.000Z'
    });
    await mutateMovement(f.db, f.uid, f.key, 'goal-' + id, annul);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 1000000);
    assert.equal((await f.read('metas', 'goal-three')).currentSaved, 0);
    assert.equal((await f.read('aportes_metas', id)).status, 'anulado');

    await mutateMovement(f.db, f.uid, f.key, 'goal-' + id, reactivate);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 500000);
    assert.equal((await f.read('metas', 'goal-three')).currentSaved, 500000);
    assert.equal((await f.read('aportes_metas', id)).status, 'pendiente');

    await mutateMovement(f.db, f.uid, f.key, 'goal-' + id, remove);
    assert.equal((await f.read('cuentas', f.sourceId)).saldo, 1000000);
    const goal = await f.read('metas', 'goal-three');
    assert.equal(goal.currentSaved, 0);
    assert.equal(goal.history[0].reconciliationStatus, 'eliminado');
    assert.equal((await f.read('aportes_metas', id)).status, 'eliminado');
    assert.equal((await getDoc(f.ref('movimientos', 'goal-' + id))).exists(), false);
  } finally { await f.close(); }
});
