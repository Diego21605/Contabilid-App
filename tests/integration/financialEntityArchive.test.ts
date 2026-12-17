import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, getDocs, getFirestore, setDoc, terminate } from 'firebase/firestore';
import { decryptDoc, deriveKeyFromGoogleUid } from '../../src/security';
import { createAccountWithOpening } from '../../src/application/recalculateBalance';
import { recordAccountMovement } from '../../src/application/movementLifecycle';
import { setFinancialAccountArchived } from '../../src/application/financialEntityArchive';
import { transferFunds } from '../../src/application/transferFunds';
import { provisionTestAccess } from './accessFixture';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!host || !authHost || !/^(127\.0\.0\.1|localhost):\d+$/.test(host) ||
    !/^(127\.0\.0\.1|localhost):\d+$/.test(authHost)) throw new Error('Solo emuladores locales.');

test('archive preserves history, blocks writes and restores linked debts atomically', async () => {
  const app = initializeApp({ projectId: 'demo-contabilid-app', apiKey: 'demo-api-key' }, crypto.randomUUID());
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const db = getFirestore(app);
  const [hostname, port] = host.split(':');
  connectFirestoreEmulator(db, hostname, Number(port));
  try {
    const { user } = await signInAnonymously(auth);
    await provisionTestAccess(user.uid);
    const uid = user.uid;
    const key = await deriveKeyFromGoogleUid(uid);
    const list = (name: string) => getDocs(collection(db, 'usuarios', uid, name));
    const read = async (name: string, id: string) => {
      const snapshot = await getDocs(collection(db, 'usuarios', uid, name));
      const found = snapshot.docs.find(d => d.id === id);
      assert.ok(found);
      return decryptDoc(found.data(), key);
    };
    const movement = (accountId: string, amount: number, type: 'income' | 'expense') => ({
      accountId, amount, type, fecha: '2026-12-17', fechaCreacion: '2026-12-17T12:00:00Z'
    });
    const account = await createAccountWithOpening(db, uid, key, { tipo: 'credito', saldo: 100 }, null, movement('', 100, 'income'));
    const other = await createAccountWithOpening(db, uid, key, { tipo: 'credito', saldo: 0 }, null, null);
    const archive = (id: string, value: boolean) => setFinancialAccountArchived(db, uid, key, id, value);
    await assert.rejects(archive(account, true), /saldo cero/);
    await recordAccountMovement(db, uid, key, movement(account, 100, 'expense'));
    const historyCount = (await list('movimientos')).size;
    const debitRef = doc(db, 'usuarios', uid, 'debitos_automaticos', 'active');
    await setDoc(debitRef, { accountId: account, active: true });
    await assert.rejects(archive(account, true), /Pausa los débitos/);
    await setDoc(debitRef, { accountId: account, active: false });
    await archive(account, true);
    assert.equal((await read('cuentas', account)).archived, true);
    assert.equal((await list('movimientos')).size, historyCount);
    await assert.rejects(recordAccountMovement(db, uid, key, movement(account, 1, 'income')), /archivada/);
    await assert.rejects(transferFunds(db, uid, key, { sourceId: other, targetId: account, amount: 1,
      date: '2026-12-17', dateISO: '2026-12-17T12:00:00Z', description: 'Prueba' }), /archivada/);
    await archive(account, false);
    await recordAccountMovement(db, uid, key, movement(account, 1, 'income'));
    assert.equal((await read('cuentas', account)).saldo, 1);

    const loan = await createAccountWithOpening(db, uid, key,
      { tipo: 'deuda', saldo: 0, originalDebt: 100, paidAmount: 100 },
      { originalDebt: 100, paidAmount: 100 }, null);
    const debtId = (await read('cuentas', loan)).debtId;
    await archive(loan, true);
    assert.equal((await read('deudas', debtId)).archived, true);
    await archive(loan, false);
    assert.equal((await read('deudas', debtId)).archived, false);
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
});
