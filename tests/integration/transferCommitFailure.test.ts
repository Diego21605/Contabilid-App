import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, setDoc, getDoc, collection, getDocs, terminate } from 'firebase/firestore';
import { deriveKeyFromGoogleUid, encryptDoc, decryptDoc } from '../../src/security';
import { transferFunds } from '../../src/application/transferFunds';

// Run with: firebase emulators:exec --only auth,firestore --project demo-contabilid-app
//   --config tests/fixtures/transfer-commit-failure/firebase.json
//   "node --import tsx --test tests/integration/transferCommitFailure.test.ts"
const projectId = 'demo-contabilid-app';
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error('Integration tests require both Firebase emulators. Never use a real project.');
}
if (typeof globalThis.window === 'undefined') Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true });

test('a denied movement write aborts the whole transfer commit', async () => {
  const app = initializeApp({ projectId, apiKey: 'demo-api-key', authDomain: projectId + '.firebaseapp.com' }, 'commit-failure-' + crypto.randomUUID());
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST, { disableWarnings: true });
  const db = getFirestore(app);
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(':');
  connectFirestoreEmulator(db, host, Number(port));

  try {
    const { user } = await signInAnonymously(auth);
    const uid = user.uid;
    const key = await deriveKeyFromGoogleUid(uid);
    const account = (id: string) => doc(db, 'usuarios', uid, 'cuentas', id);
    const movements = collection(db, 'usuarios', uid, 'movimientos');
    await setDoc(account('source'), await encryptDoc({ tipo: 'credito', nombre: 'source', saldo: 1000000 }, key));
    await setDoc(account('target'), await encryptDoc({ tipo: 'credito', nombre: 'target', saldo: 200000 }, key));

    await assert.rejects(transferFunds(db, uid, key, {
      sourceId: 'source', targetId: 'target', amount: 300000,
      date: '2026-12-16', dateISO: '2026-12-16T12:00:00.000Z',
      description: 'Forced commit rejection', operationId: 'deny-transfer'
    }));

    assert.equal((await decryptDoc((await getDoc(account('source'))).data(), key)).saldo, 1000000);
    assert.equal((await decryptDoc((await getDoc(account('target'))).data(), key)).saldo, 200000);
    assert.equal((await getDocs(movements)).size, 0);
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
});
