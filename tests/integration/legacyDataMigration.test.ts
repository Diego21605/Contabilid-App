import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInAnonymously } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, collection, doc, getDoc, setDoc, terminate } from 'firebase/firestore';
import { decryptDoc, deriveKeyFromGoogleUid, encryptDoc } from '../../src/security';
import { classifyLegacyDocument, migrateLegacyDocuments, scanLegacyDocuments } from '../../src/application/legacyDataMigration';

const projectId = 'demo-contabilid-app';
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  throw new Error('Integration tests require both Firebase emulators. Never use a real project.');
}
if (typeof globalThis.window === 'undefined') Object.defineProperty(globalThis, 'window', { value: globalThis, configurable: true });

test('legacy inventory is private and migration resumes without changing malformed records', async () => {
  const app = initializeApp({ projectId, apiKey: 'demo-api-key', authDomain: projectId + '.firebaseapp.com' }, 'legacy-migration-' + crypto.randomUUID());
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + process.env.FIREBASE_AUTH_EMULATOR_HOST, { disableWarnings: true });
  const db = getFirestore(app);
  const [host, port] = process.env.FIRESTORE_EMULATOR_HOST!.split(':');
  connectFirestoreEmulator(db, host, Number(port));

  try {
    const { user } = await signInAnonymously(auth);
    const uid = user.uid;
    const accessResponse = await fetch(
      'http://' + process.env.FIRESTORE_EMULATOR_HOST + '/v1/projects/' + projectId + '/databases/(default)/documents/access_control/' + encodeURIComponent(uid),
      {
        method: 'PATCH',
        headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: { active: { booleanValue: true }, authorized: { booleanValue: true } } })
      }
    );
    assert.ok(accessResponse.ok, 'emulator user must be provisioned for the current rules');
    const key = await deriveKeyFromGoogleUid(uid);
    const records = collection(db, 'usuarios', uid, 'cuentas');
    const fallback = { encryptedData: btoa(JSON.stringify({ saldo: 500, nombre: 'legacy' })), iv: 'fallback_iv', isEncrypted: true, accountId: 'account-1' };
    const plaintext = { saldo: 123, nombre: 'plain', accountId: 'account-2' };
    const encrypted = await encryptDoc({ saldo: 456, nombre: 'aes', accountId: 'account-3' }, key);
    const mixed = { encryptedData: 'not-base64', iv: 'fallback_iv', isEncrypted: true };
    const queuedPlaintext = { saldo: 789, nombre: 'queued', accountId: 'account-4' };
    await setDoc(doc(records, 'a-fallback'), fallback);
    await setDoc(doc(records, 'b-plaintext'), plaintext);
    await setDoc(doc(records, 'c-encrypted'), encrypted);
    await setDoc(doc(records, 'd-mixed'), mixed);
    await setDoc(doc(records, 'e-plaintext'), queuedPlaintext);

    assert.equal(classifyLegacyDocument(fallback), 'legacy-base64');
    assert.equal(classifyLegacyDocument(plaintext), 'plaintext');
    assert.equal(classifyLegacyDocument(encrypted), 'encrypted');
    assert.equal(classifyLegacyDocument(mixed), 'mixed-or-invalid');

    const inventory = await scanLegacyDocuments(db, uid, ['cuentas']);
    assert.deepEqual(inventory.collections.cuentas, {
      scanned: 5, legacyBase64: 1, plaintext: 2, encrypted: 1, mixedOrInvalid: 1
    });
    assert.equal(JSON.stringify(inventory).includes('nombre'), false);
    assert.equal(JSON.stringify(inventory).includes('account-1'), false);
    await assert.rejects(migrateLegacyDocuments(db, uid, null, { collections: ['cuentas'] }));

    const firstRun = await migrateLegacyDocuments(db, uid, key, { collections: ['cuentas'], maxDocuments: 2 });
    assert.equal(firstRun.migrated, 2);
    assert.equal(firstRun.complete, false);
    assert.equal(firstRun.failed, 0);

    const resumed = await migrateLegacyDocuments(db, uid, key, { collections: ['cuentas'] });
    assert.equal(resumed.complete, true);
    assert.equal(resumed.migrated, 1);
    assert.equal(resumed.failed, 0);
    assert.equal(resumed.collections.cuentas?.encrypted, 3);
    assert.equal(resumed.collections.cuentas?.mixedOrInvalid, 1);

    const migratedFallback = (await getDoc(doc(records, 'a-fallback'))).data()!;
    assert.equal(migratedFallback.iv === 'fallback_iv', false);
    assert.equal(migratedFallback.saldo, undefined);
    assert.deepEqual(await decryptDoc(migratedFallback, key), { accountId: 'account-1', saldo: 500, nombre: 'legacy' });
    const migratedPlaintext = (await getDoc(doc(records, 'b-plaintext'))).data()!;
    assert.equal(migratedPlaintext.saldo, undefined);
    assert.deepEqual(await decryptDoc(migratedPlaintext, key), plaintext);
    const resumedPlaintext = (await getDoc(doc(records, 'e-plaintext'))).data()!;
    assert.deepEqual(await decryptDoc(resumedPlaintext, key), queuedPlaintext);
    assert.deepEqual((await getDoc(doc(records, 'd-mixed'))).data(), mixed);
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
});
