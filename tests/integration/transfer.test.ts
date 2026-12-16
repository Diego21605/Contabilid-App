import { provisionTestAccess } from './accessFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, collection, getDocs, terminate } from 'firebase/firestore';
import { deriveKeyFromGoogleUid, encryptDoc, decryptDoc } from '../../src/security';
import { transferFunds, type TransferRequest } from '../../src/application/transferFunds';
import { mutateMovement, recordAccountMovement } from '../../src/application/movementLifecycle';
import { createAccountWithOpening } from '../../src/application/recalculateBalance';

const projectId = 'demo-contabilid-app';
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error('Integration tests require both Firebase emulators. Never use a real project.');
}
// Compatibility with the existing browser-only crypto implementation.
if (typeof globalThis.window === 'undefined') Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true });

async function fixture() {
  const app = initializeApp({ projectId, apiKey: 'demo-api-key', authDomain: projectId + '.firebaseapp.com' }, 'test-' + crypto.randomUUID());
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST, { disableWarnings: true });
  const db = getFirestore(app);
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(':');
  connectFirestoreEmulator(db, host, Number(port));
  try {
    const { user } = await signInAnonymously(auth);
    const uid = user.uid;
    await provisionTestAccess(uid);
    const key = await deriveKeyFromGoogleUid(uid);
    const account = (id: string) => doc(db, 'usuarios', uid, 'cuentas', id);
    const debt = (id: string) => doc(db, 'usuarios', uid, 'deudas', id);
    const movements = collection(db, 'usuarios', uid, 'movimientos');
    const seed = async (id: string, saldo: number) => setDoc(account(id), await encryptDoc({ tipo: 'credito', nombre: id, saldo }, key));
    const read = async (id: string) => decryptDoc((await getDoc(account(id))).data(), key);
    const request = (operationId: string, amount: number, targetId = 'b'): TransferRequest => ({
      sourceId: 'a', targetId, amount, date: '2026-11-30', dateISO: '2026-11-30T12:00:00.000Z', description: 'Integration test', operationId
    });
    await seed('a', 1000000);
    await seed('b', 200000);
    return { db, uid, key, account, debt, movements, seed, read, request, close: async () => { await terminate(db); await deleteApp(app); } };
  } catch (error) {
    await terminate(db);
    await deleteApp(app);
    throw error;
  }
}

test('encrypted transfer conserves assets and replay is idempotent', async () => {
  const f = await fixture();
  try {
    const req = f.request('op-1', 300000);
    await transferFunds(f.db, f.uid, f.key, req);
    await transferFunds(f.db, f.uid, f.key, req);
    assert.equal((await f.read('a')).saldo, 700000);
    assert.equal((await f.read('b')).saldo, 500000);
    const docs = (await getDocs(f.movements)).docs;
    assert.equal(docs.length, 2);
    for (const d of docs) {
      assert.equal(d.data().isEncrypted, true);
      assert.equal(d.data().amount, undefined);
      assert.equal((await decryptDoc(d.data(), f.key)).transferId, 'op-1');
    }
    await assert.rejects(
      transferFunds(f.db, f.uid, f.key, f.request('op-1', 100)),
      (error: unknown) => (error as { code?: string }).code === 'transfer-operation-conflict'
    );
  } finally { await f.close(); }
});

test('concurrent transfers read latest balances and do not lose updates', async () => {
  const f = await fixture();
  try {
    await Promise.all([
      transferFunds(f.db, f.uid, f.key, f.request('op-a', 300000)),
      transferFunds(f.db, f.uid, f.key, f.request('op-b', 200000))
    ]);
    assert.equal((await f.read('a')).saldo, 500000);
    assert.equal((await f.read('b')).saldo, 700000);
    assert.equal((await getDocs(f.movements)).size, 4);
  } finally { await f.close(); }
});

test('insufficient balance and missing target do not persist partial changes', async () => {
  const f = await fixture();
  try {
    await assert.rejects(transferFunds(f.db, f.uid, f.key, f.request('op-insufficient', 1000001)));
    await assert.rejects(transferFunds(f.db, f.uid, f.key, f.request('op-missing', 100, 'missing')));
    assert.equal((await f.read('a')).saldo, 1000000);
    assert.equal((await f.read('b')).saldo, 200000);
    assert.equal((await getDocs(f.movements)).size, 0);
  } finally { await f.close(); }
});

test('a card transfer cannot exceed its remaining limit and leaves both accounts unchanged', async () => {
  const f = await fixture();
  try {
    const cardId = await createAccountWithOpening(f.db, f.uid, f.key, {
      tipo: 'deuda', subtipo: 'tarjeta_credito', isCreditCard: true, creditLimit: 5000000, saldo: 4500000
    }, { balance: 4500000, originalDebt: 5000000, originalDebtAmount: 5000000, interestPaidYear: 0 }, {
      accountId: '', cuentaId: '', monto: 4500000, amount: 4500000, tipo: 'egreso', type: 'expense',
      descripcion: 'Saldo inicial adeudado', description: 'Saldo inicial adeudado', fecha: '2026-12-10', fechaCreacion: '2026-12-10T12:00:00.000Z'
    });
    const card = await decryptDoc((await getDoc(f.account(cardId))).data(), f.key);
    const debt = await decryptDoc((await getDoc(f.debt(card.debtId))).data(), f.key);
    const openingCount = (await getDocs(f.movements)).size;
    await assert.rejects(transferFunds(f.db, f.uid, f.key, {
      sourceId: cardId, targetId: 'b', amount: 800000, date: '2026-12-10', dateISO: '2026-12-10T12:00:00.000Z', description: 'Card transfer', operationId: 'over-limit-card'
    }), /cupo/i);
    assert.equal((await decryptDoc((await getDoc(f.account(cardId))).data(), f.key)).saldo, 4500000);
    assert.equal((await decryptDoc((await getDoc(f.account('b'))).data(), f.key)).saldo, 200000);
    assert.equal((await decryptDoc((await getDoc(f.debt(card.debtId))).data(), f.key)).balance, debt.balance);
    assert.equal((await getDocs(f.movements)).size, openingCount);
  } finally { await f.close(); }
});

test('linked loan is updated atomically with both accounts and movements', async () => {
  const f = await fixture();
  try {
    await setDoc(f.account('b'), await encryptDoc({ tipo: 'deuda', saldo: 800000, nombre: 'loan', debtId: 'loan', originalDebt: 1000000, paidAmount: 200000 }, f.key));
    await setDoc(f.debt('loan'), await encryptDoc({ accountId: 'b', balance: 800000, originalDebt: 1000000, paidAmount: 200000 }, f.key));
    await transferFunds(f.db, f.uid, f.key, f.request('loan-payment', 300000));
    const obligation = await decryptDoc((await getDoc(f.debt('loan'))).data(), f.key);
    assert.equal((await f.read('a')).saldo, 700000);
    assert.equal((await f.read('b')).saldo, 500000);
    assert.equal(obligation.balance, 500000);
    assert.equal(obligation.paidAmount, 500000);
    assert.equal((await getDocs(f.movements)).size, 2);
  } finally { await f.close(); }
});

test('wrong encryption key does not change balances or write movements', async () => {
  const f = await fixture();
  try {
    const wrongKey = await deriveKeyFromGoogleUid('unrelated-test-user');
    await assert.rejects(transferFunds(f.db, f.uid, wrongKey, f.request('wrong-key', 100)));
    assert.equal((await f.read('a')).saldo, 1000000);
    assert.equal((await f.read('b')).saldo, 200000);
    assert.equal((await getDocs(f.movements)).size, 0);
  } finally { await f.close(); }
});

const annul = { kind: 'transition', expected: 'conciliado', target: 'anulado' } as const;
const reactivate = { kind: 'transition', expected: 'anulado', target: 'pendiente' } as const;
const reconcile = { kind: 'transition', expected: 'pendiente', target: 'conciliado' } as const;
const remove = { kind: 'delete' } as const;
const movementData = (amount: number, type: 'income' | 'expense', accountId = 'a') => ({
  amount, monto: amount, type, tipo: type === 'income' ? 'ingreso' : 'egreso',
  accountId, cuentaId: accountId, fechaCreacion: new Date().toISOString()
});
const history = (f: Awaited<ReturnType<typeof fixture>>) => collection(f.db, 'usuarios', f.uid, 'historial_movimientos');

test('legacy encrypted active income and expense deletion restores exact balances and logs once', async () => {
  const f = await fixture();
  try {
    await f.seed('a', 700000);
    const expense = doc(f.movements, 'expense');
    await setDoc(expense, await encryptDoc(movementData(300000, 'expense'), f.key));
    assert.equal((await getDoc(expense)).data()?.monto, undefined);
    await mutateMovement(f.db, f.uid, f.key, expense.id, remove);
    await mutateMovement(f.db, f.uid, f.key, expense.id, remove);
    assert.equal((await f.read('a')).saldo, 1000000);
    await f.seed('a', 1000100.25);
    const income = doc(f.movements, 'income');
    await setDoc(income, await encryptDoc(movementData(100.25, 'income'), f.key));
    await mutateMovement(f.db, f.uid, f.key, income.id, remove);
    assert.equal((await f.read('a')).saldo, 1000000);
    assert.equal((await getDocs(f.movements)).size, 0);
    const events = await getDocs(history(f));
    assert.equal(events.size, 2);
    for (const event of events.docs) {
      assert.equal(event.data().isEncrypted, true);
      assert.equal(event.data().effects, undefined);
      assert.equal((await decryptDoc(event.data(), f.key)).action, 'delete');
    }
  } finally { await f.close(); }
});

test('annul and reactivate are idempotent under concurrent requests, deletion of annulled changes no balance', async () => {
  const f = await fixture();
  try {
    const id = await recordAccountMovement(f.db, f.uid, f.key, movementData(100000, 'expense'));
    assert.equal((await f.read('a')).saldo, 900000);
    await Promise.all([mutateMovement(f.db, f.uid, f.key, id, annul), mutateMovement(f.db, f.uid, f.key, id, annul)]);
    assert.equal((await f.read('a')).saldo, 1000000);
    await Promise.all([mutateMovement(f.db, f.uid, f.key, id, reactivate), mutateMovement(f.db, f.uid, f.key, id, reactivate)]);
    assert.equal((await f.read('a')).saldo, 900000);
    await mutateMovement(f.db, f.uid, f.key, id, reconcile);
    assert.equal((await f.read('a')).saldo, 900000);
    await mutateMovement(f.db, f.uid, f.key, id, annul);
    await mutateMovement(f.db, f.uid, f.key, id, remove);
    assert.equal((await f.read('a')).saldo, 1000000);
    assert.equal((await getDocs(history(f))).size, 5);
    assert.equal((await getDoc(doc(f.movements, id))).exists(), false);
  } finally { await f.close(); }
});

test('deleting a paired transfer restores both accounts and rejects reuse of deleted operation ID', async () => {
  const f = await fixture();
  try {
    const req = f.request('paired', 300000);
    await transferFunds(f.db, f.uid, f.key, req);
    await Promise.all([mutateMovement(f.db, f.uid, f.key, 'paired-out', remove), mutateMovement(f.db, f.uid, f.key, 'paired-in', remove)]);
    assert.equal((await f.read('a')).saldo, 1000000);
    assert.equal((await f.read('b')).saldo, 200000);
    assert.equal((await getDocs(f.movements)).size, 0);
    assert.equal((await getDocs(history(f))).size, 1);
    await assert.rejects(transferFunds(f.db, f.uid, f.key, req));
  } finally { await f.close(); }
});

test('paired transfer to a loan restores both accounts, principal and linked loan across annul/reactivate', async () => {
  const f = await fixture();
  try {
    await setDoc(f.account('b'), await encryptDoc({ tipo: 'deuda', saldo: 800000, nombre: 'loan', debtId: 'loan', originalDebt: 1000000, paidAmount: 200000 }, f.key));
    await setDoc(f.debt('loan'), await encryptDoc({ accountId: 'b', balance: 800000, originalDebt: 1000000, paidAmount: 200000 }, f.key));
    await transferFunds(f.db, f.uid, f.key, f.request('loan-reverse', 300000));
    await mutateMovement(f.db, f.uid, f.key, 'loan-reverse-in', annul);
    assert.equal((await f.read('a')).saldo, 1000000);
    assert.equal((await f.read('b')).saldo, 800000);
    const loan = () => getDoc(f.debt('loan')).then(d => decryptDoc(d.data(), f.key));
    assert.equal((await loan()).paidAmount, 200000);
    assert.equal((await loan()).balance, 800000);
    for (const m of (await getDocs(f.movements)).docs) assert.equal((await decryptDoc(m.data(), f.key)).reconciliationStatus, 'anulado');
    await mutateMovement(f.db, f.uid, f.key, 'loan-reverse-out', reactivate);
    assert.equal((await f.read('a')).saldo, 700000);
    assert.equal((await f.read('b')).saldo, 500000);
    assert.equal((await loan()).paidAmount, 500000);
    assert.equal((await loan()).balance, 500000);
  } finally { await f.close(); }
});

test('new ordinary loan charge stores exact impact and restores linked capital', async () => {
  const f = await fixture();
  try {
    await setDoc(f.account('b'), await encryptDoc({ tipo: 'deuda', saldo: 800000, nombre: 'loan', debtId: 'loan', originalDebt: 1000000, paidAmount: 200000 }, f.key));
    await setDoc(f.debt('loan'), await encryptDoc({ accountId: 'b', balance: 800000, originalDebt: 1000000, paidAmount: 200000 }, f.key));
    const id = await recordAccountMovement(f.db, f.uid, f.key, movementData(100000, 'expense', 'b'));
    assert.equal((await f.read('b')).originalDebt, 1100000);
    await mutateMovement(f.db, f.uid, f.key, id, remove);
    assert.equal((await f.read('b')).saldo, 800000);
    assert.equal((await f.read('b')).originalDebt, 1000000);
    const loan = await decryptDoc((await getDoc(f.debt('loan'))).data(), f.key);
    assert.equal(loan.balance, 800000);
    assert.equal(loan.originalDebt, 1000000);
    assert.equal(loan.paidAmount, 200000);
  } finally { await f.close(); }
});

test('wrong key, missing account and incomplete transfer leave movements, balances and audit intact', async () => {
  const f = await fixture();
  try {
    const id = await recordAccountMovement(f.db, f.uid, f.key, movementData(100000, 'expense'));
    const wrong = await deriveKeyFromGoogleUid('wrong-user');
    await assert.rejects(mutateMovement(f.db, f.uid, wrong, id, remove));
    await setDoc(doc(f.movements, 'missing'), await encryptDoc(movementData(1000, 'income', 'missing'), f.key));
    await assert.rejects(mutateMovement(f.db, f.uid, f.key, 'missing', annul));
    await setDoc(doc(f.movements, 'incomplete-out'), await encryptDoc({ ...movementData(1000, 'expense'), transferId: 'incomplete' }, f.key));
    await assert.rejects(mutateMovement(f.db, f.uid, f.key, 'incomplete-out', remove));
    assert.equal((await f.read('a')).saldo, 900000);
    assert.equal((await f.read('b')).saldo, 200000);
    assert.equal((await getDocs(f.movements)).size, 3);
    assert.equal((await getDocs(history(f))).size, 0);
  } finally { await f.close(); }
});

test('unknown legacy debt impact and legacy annulment cannot be guessed or reapplied', async () => {
  const f = await fixture();
  try {
    await setDoc(f.account('b'), await encryptDoc({ tipo: 'deuda', saldo: 800000, nombre: 'loan', debtId: 'loan', originalDebt: 1000000, paidAmount: 200000 }, f.key));
    await setDoc(f.debt('loan'), await encryptDoc({ accountId: 'b', balance: 800000, originalDebt: 1000000, paidAmount: 200000 }, f.key));
    await setDoc(doc(f.movements, 'legacy-loan'), await encryptDoc(movementData(100000, 'expense', 'b'), f.key));
    await assert.rejects(mutateMovement(f.db, f.uid, f.key, 'legacy-loan', remove), /impacto verificable/);
    await setDoc(doc(f.movements, 'legacy-annulled'), await encryptDoc({ ...movementData(100000, 'expense'), reconciliationStatus: 'anulado' }, f.key));
    await assert.rejects(mutateMovement(f.db, f.uid, f.key, 'legacy-annulled', reactivate), /reversión verificable/);
    assert.equal((await f.read('a')).saldo, 1000000);
    assert.equal((await f.read('b')).saldo, 800000);
    assert.equal((await getDocs(history(f))).size, 0);
  } finally { await f.close(); }
});

