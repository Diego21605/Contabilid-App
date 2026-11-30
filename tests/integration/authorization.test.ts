import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, doc, getDocFromServer, setDoc, deleteDoc, collection, getDocsFromServer, terminate } from 'firebase/firestore';
import { provisionTestAccess } from './accessFixture';

if (!/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIRESTORE_EMULATOR_HOST ?? '') ||
    !/^(127\.0\.0\.1|localhost):\d+$/.test(process.env.FIREBASE_AUTH_EMULATOR_HOST ?? '')) {
  throw new Error('Both local emulators are required.');
}

test('server authorization denies self-grants, missing access, cross-user access and suspended users', async () => {
  const app = initializeApp({ projectId: 'demo-contabilid-app', apiKey: 'demo-api-key', authDomain: 'demo-contabilid-app.firebaseapp.com' }, 'access-' + crypto.randomUUID());
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST, { disableWarnings: true });
  const db = getFirestore(app);
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(':');
  connectFirestoreEmulator(db, host, Number(port));
  try {
    const { user } = await signInAnonymously(auth);
    const access = doc(db, 'access_control', user.uid);
    const account = doc(db, 'usuarios', user.uid, 'cuentas', 'a');
    const legacy = doc(db, 'usuarios', user.uid, 'configuracion', 'acceso');
    const other = doc(db, 'usuarios', 'another-user', 'cuentas', 'a');
    const permissionDenied = (error: unknown) => (error as { code?: string }).code === 'permission-denied';
    assert.equal((await getDocFromServer(access)).exists(), false);
    await assert.rejects(setDoc(access, { active: true, authorized: true }), permissionDenied);
    await assert.rejects(setDoc(account, { saldo: 1 }), permissionDenied);
    await provisionTestAccess(user.uid);
    assert.equal((await getDocFromServer(access)).data()?.active, true);
    await setDoc(account, { saldo: 1 });
    assert.equal((await getDocFromServer(account)).data()?.saldo, 1);
    await assert.rejects(setDoc(access, { active: true, authorized: true, role: 'admin' }), permissionDenied);
    await assert.rejects(deleteDoc(access), permissionDenied);
    await assert.rejects(setDoc(legacy, { authorized: true }), permissionDenied);
    await assert.rejects(getDocFromServer(other), permissionDenied);
    await assert.rejects(getDocFromServer(doc(db, 'access_control', 'another-user')), permissionDenied);
    await assert.rejects(getDocsFromServer(collection(db, 'access_control')), permissionDenied);
    await provisionTestAccess(user.uid, false, true);
    assert.equal((await getDocFromServer(access)).data()?.active, false);
    await assert.rejects(getDocFromServer(account), permissionDenied);
    await assert.rejects(setDoc(account, { saldo: 2 }), permissionDenied);
    await provisionTestAccess(user.uid, true, false);
    await assert.rejects(getDocFromServer(account), permissionDenied);
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
});
