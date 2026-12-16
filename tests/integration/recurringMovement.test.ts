import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, setDoc, terminate
} from 'firebase/firestore';
import { decryptDoc, deriveKeyFromGoogleUid, encryptDoc } from '../../src/security.ts';
import { recordRecurringAccountMovement } from '../../src/application/movementLifecycle.ts';

const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!firestoreHost || !authHost) throw new Error('Esta prueba solo se ejecuta con Firebase Emulator local.');

test('recurring movement writes are idempotent and independent templates may share a description', async () => {
  const app = initializeApp({ projectId: 'demo-contabilid-app', apiKey: 'demo-api-key' }, 'recurring-' + crypto.randomUUID());
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const db = getFirestore(app);
  const [hostname, port] = firestoreHost.split(':');
  connectFirestoreEmulator(db, hostname, Number(port));

  try {
    const { user } = await signInAnonymously(auth);
    const uid = user.uid;
    const accessResponse = await fetch(
      'http://' + firestoreHost + '/v1/projects/demo-contabilid-app/databases/(default)/documents/access_control/' + encodeURIComponent(uid),
      {
        method: 'PATCH',
        headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { active: { booleanValue: true }, authorized: { booleanValue: true } } })
      }
    );
    assert.ok(accessResponse.ok, 'emulator user must be provisioned for the current rules');

    const key = await deriveKeyFromGoogleUid(uid);
    await setDoc(doc(db, 'usuarios', uid, 'cuentas', 'cash'), await encryptDoc({ tipo: 'credito', saldo: 1000 }, key));

    const occurrence = {
      monto: 50, tipo: 'egreso', categoria: 'Hogar', descripcion: '[Recurrente] Servicio',
      fecha: '2026-12-15', fechaCreacion: new Date().toISOString(), accountId: 'cash', cuentaId: 'cash',
      amount: 50, type: 'expense', category: 'Hogar', description: '[Recurrente] Servicio',
      date: new Date('2026-12-15T00:00:00.000Z').toISOString(), reconciliationStatus: 'conciliado'
    };
    const [first, retry] = await Promise.all([
      recordRecurringAccountMovement(db, uid, key, occurrence, 'template-a', '2026-12-15'),
      recordRecurringAccountMovement(db, uid, key, occurrence, 'template-a', '2026-12-15')
    ]);
    assert.equal([first, retry].filter(Boolean).length, 1, 'only one concurrent request may create the instance');

    const sameDescriptionOtherTemplate = await recordRecurringAccountMovement(
      db, uid, key, occurrence, 'template-b', '2026-12-15'
    );
    assert.equal(sameDescriptionOtherTemplate, true, 'a different template is a distinct recurring instance');

    await assert.rejects(
      () => recordRecurringAccountMovement(
        db, uid, key, { ...occurrence, accountId: 'missing-account', cuentaId: 'missing-account' },
        'template-after-error', '2026-12-16'
      ),
      /Cuenta asociada no encontrada/
    );
    const retryAfterError = await recordRecurringAccountMovement(
      db, uid, key, occurrence, 'template-after-error', '2026-12-16'
    );
    assert.equal(retryAfterError, true, 'a failed transaction must leave the instance available for retry');

    const account = await decryptDoc((await getDoc(doc(db, 'usuarios', uid, 'cuentas', 'cash'))).data(), key);
    assert.equal(account.saldo, 850, 'each distinct recurring instance affects the balance exactly once');

    const movements = await getDocs(collection(db, 'usuarios', uid, 'movimientos'));
    assert.equal(movements.size, 3);
    const records = await Promise.all(movements.docs.map(snapshot => decryptDoc(snapshot.data(), key)));
    assert.deepEqual(new Set(records.map(record => record.recurringTemplateId)), new Set(['template-a', 'template-b', 'template-after-error']));
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
});
