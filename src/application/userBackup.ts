import {
  collection,
  doc,
  getDocFromServer,
  getDocsFromServer,
  writeBatch,
  type Firestore
} from 'firebase/firestore';
import { decryptDoc, encryptDoc, requireEncryptionKey } from '../security.ts';
import {
  BACKUP_COLLECTIONS,
  validateUserBackupPayload,
  type BackupRecord,
  type UserBackupPayload
} from './backupEncryption.ts';

function cleanDocumentData(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Un documento del respaldo no contiene un objeto válido.');
  }
  const data = { ...(value as Record<string, unknown>) };
  delete data.id;
  return data;
}

export class BackupRestoreError extends Error {
  public readonly restoredCount: number;

  constructor(restoredCount: number, cause: unknown) {
    super('La restauración del respaldo se detuvo después de ' + restoredCount + ' documentos.', { cause });
    this.name = 'BackupRestoreError';
    this.restoredCount = restoredCount;
  }
}

export async function collectUserBackup(
  db: Firestore,
  uid: string,
  key: CryptoKey
): Promise<UserBackupPayload> {
  if (!uid) throw new Error('Se requiere una cuenta para crear el respaldo.');
  requireEncryptionKey(key);

  const entries = await Promise.all(BACKUP_COLLECTIONS.map(async (collectionName) => {
    const snapshot = await getDocsFromServer(collection(db, 'usuarios', uid, collectionName));
    const documents = await Promise.all(snapshot.docs.map(async snapshotDoc => {
      const data = await decryptDoc(snapshotDoc.data(), key);
      return { id: snapshotDoc.id, data: cleanDocumentData(data) } satisfies BackupRecord;
    }));
    return [collectionName, documents] as const;
  }));
  const collections = Object.fromEntries(entries) as UserBackupPayload['collections'];

  const preferencesSnapshot = await getDocFromServer(doc(db, 'usuarios', uid, 'configuracion', 'preferencias'));
  let preferences: UserBackupPayload['preferences'] = null;
  if (preferencesSnapshot.exists()) {
    const data = await decryptDoc(preferencesSnapshot.data(), key);
    preferences = {
      id: 'preferencias',
      data: cleanDocumentData(data)
    };
  }

  return {
    schemaVersion: 1,
    uid,
    exportedAt: new Date().toISOString(),
    collections,
    preferences
  };
}

export async function restoreUserBackup(
  db: Firestore,
  uid: string,
  key: CryptoKey,
  payload: UserBackupPayload
): Promise<number> {
  if (!uid) throw new Error('Se requiere una cuenta para restaurar el respaldo.');
  requireEncryptionKey(key);
  if (!validateUserBackupPayload(payload)) throw new Error('El contenido del respaldo no cumple el formato requerido.');
  if (payload.uid !== uid) throw new Error('Este respaldo pertenece a otra cuenta.');

  let restoredCount = 0;
  try {
    for (const collectionName of BACKUP_COLLECTIONS) {
      const records = payload.collections[collectionName];
      for (let offset = 0; offset < records.length; offset += 400) {
        const batch = writeBatch(db);
        const chunk = records.slice(offset, offset + 400);
        for (const record of chunk) {
          const encryptedData = await encryptDoc(cleanDocumentData(record.data), key);
          batch.set(doc(db, 'usuarios', uid, collectionName, record.id), encryptedData);
        }
        await batch.commit();
        restoredCount += chunk.length;
      }
    }

    if (payload.preferences) {
      const encryptedPreferences = await encryptDoc(cleanDocumentData(payload.preferences.data), key);
      const batch = writeBatch(db);
      batch.set(doc(db, 'usuarios', uid, 'configuracion', 'preferencias'), encryptedPreferences);
      await batch.commit();
      restoredCount += 1;
    }
  } catch (error) {
    throw new BackupRestoreError(restoredCount, error);
  }

  return restoredCount;
}
