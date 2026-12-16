import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, doc, getDoc, getFirestore, setDoc, terminate
} from 'firebase/firestore';
import { decryptDoc, deriveKeyFromGoogleUid, encryptDoc } from '../../src/security.ts';
import { collectUserBackup, restoreUserBackup } from '../../src/application/userBackup.ts';
import { BACKUP_COLLECTIONS, decryptBackup, encryptBackup } from '../../src/application/backupEncryption.ts';

const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!firestoreHost || !authHost) throw new Error('Esta prueba solo se ejecuta con Firebase Emulator local.');

test('collects and restores every user collection and preferences with wrong-password and UID guards', async () => {
  const app = initializeApp({ projectId: 'demo-contabilid-app', apiKey: 'demo-api-key' }, 'backup-' + crypto.randomUUID());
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
    const ids = new Map<string, string>();
    const expected = new Map<string, Record<string, unknown>>();
    for (const [index, collectionName] of BACKUP_COLLECTIONS.entries()) {
      const id = 'backup-' + index;
      const value = { collectionName, privateValue: 'secret-' + collectionName, sortOrder: index };
      ids.set(collectionName, id);
      expected.set(collectionName, value);
      await setDoc(doc(db, 'usuarios', uid, collectionName, id), await encryptDoc(value, key));
    }
    const preferences = { name: 'Backup user', currency: 'COP', customSetting: 'preserve-me' };
    await setDoc(doc(db, 'usuarios', uid, 'configuracion', 'preferencias'), await encryptDoc(preferences, key));

    const payload = await collectUserBackup(db, uid, key);
    assert.equal(BACKUP_COLLECTIONS.reduce((sum, name) => sum + payload.collections[name].length, 0), BACKUP_COLLECTIONS.length);
    assert.deepEqual(payload.preferences?.data, preferences);

    const encryptedFile = await encryptBackup(payload, 'a-long-backup-password-2026');
    const accountsRef = doc(db, 'usuarios', uid, 'cuentas', ids.get('cuentas')!);
    const marker = { privateValue: 'kept-until-confirmed' };
    await setDoc(accountsRef, await encryptDoc(marker, key));
    await assert.rejects(() => restoreUserBackup(db, uid, key, { ...payload, uid: 'another-user' }), /otra cuenta/);
    assert.deepEqual(await decryptDoc((await getDoc(accountsRef)).data(), key), marker);

    await assert.rejects(() => decryptBackup(encryptedFile, 'incorrect-password-2026'), /No se pudo descifrar/);
    assert.deepEqual(await decryptDoc((await getDoc(accountsRef)).data(), key), marker);

    const restoredPayload = await decryptBackup(encryptedFile, 'a-long-backup-password-2026');
    const restoredCount = await restoreUserBackup(db, uid, key, restoredPayload);
    assert.equal(restoredCount, BACKUP_COLLECTIONS.length + 1);

    for (const collectionName of BACKUP_COLLECTIONS) {
      const restored = await getDoc(doc(db, 'usuarios', uid, collectionName, ids.get(collectionName)!));
      assert.ok(restored.exists(), 'restored ID must remain stable for ' + collectionName);
      assert.deepEqual(await decryptDoc(restored.data(), key), expected.get(collectionName));
      assert.equal(restored.data()?.isEncrypted, true);
    }
    const restoredPreferences = await getDoc(doc(db, 'usuarios', uid, 'configuracion', 'preferencias'));
    assert.deepEqual(await decryptDoc(restoredPreferences.data(), key), preferences);
  } finally {
    await terminate(db);
    await deleteApp(app);
  }
});
