import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import { collection, connectFirestoreEmulator, getDocs, getFirestore, terminate } from 'firebase/firestore';
import { deriveKeyFromGoogleUid } from '../../src/security';
import { createAccountWithOpening } from '../../src/application/recalculateBalance';
import { provisionTestAccess } from './accessFixture';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!host || !authHost || !/^(127\.0\.0\.1|localhost):\d+$/.test(host) ||
    !/^(127\.0\.0\.1|localhost):\d+$/.test(authHost)) throw new Error('Solo emuladores locales.');

test('account creation rejects non-finite financial fields before writing', async () => {
  const app = initializeApp({ projectId: 'demo-contabilid-app', apiKey: 'demo-api-key' }, crypto.randomUUID());
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const db = getFirestore(app);
  const [hostname, port] = host.split(':');
  connectFirestoreEmulator(db, hostname, Number(port));
  try {
    const { user } = await signInAnonymously(auth);
    await provisionTestAccess(user.uid);
    const key = await deriveKeyFromGoogleUid(user.uid);
    for (const value of [NaN, Infinity, -Infinity]) {
      await assert.rejects(createAccountWithOpening(db, user.uid, key, {
        tipo: 'deuda', subtipo: 'tarjeta_credito', isCreditCard: true, creditLimit: 1000, saldo: 100
      }, { balance: 100, originalDebt: 1000, minPayment: 10, interestRate: value },
      { tipo: 'egreso', monto: 100 }), /financiero inválido/);
      await assert.rejects(createAccountWithOpening(db, user.uid, key, {
        tipo: 'credito', saldo: value
      }, null, null), /monto inválido/);
    }
    for (const name of ['cuentas', 'deudas', 'movimientos']) {
      assert.equal((await getDocs(collection(db, 'usuarios', user.uid, name))).size, 0);
    }
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
});
