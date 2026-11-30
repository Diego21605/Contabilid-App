import { provisionTestAccess } from './accessFixture';
import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, collection, getDocs, terminate } from 'firebase/firestore';
import { deriveKeyFromGoogleUid, encryptDoc, decryptDoc } from '../src/security';
import { transferFunds, type TransferRequest } from '../src/application/transferFunds';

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
    await assert.rejects(transferFunds(f.db, f.uid, f.key, f.request('op-1', 100)));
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
