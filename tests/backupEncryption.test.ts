import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BACKUP_COLLECTIONS,
  decryptBackup,
  encryptBackup,
  type BackupRecord,
  type UserBackupPayload
} from '../src/application/backupEncryption.ts';

function validPayload(): UserBackupPayload {
  const collections = Object.fromEntries(
    BACKUP_COLLECTIONS.map(name => [name, [] as BackupRecord[]])
  ) as UserBackupPayload['collections'];
  collections.cuentas.push({
    id: 'account-1',
    data: { name: 'Private account', balance: 125000 }
  });
  collections.movimientos.push({
    id: 'movement-1',
    data: { description: 'Confidential movement', amount: 25000 }
  });

  return {
    schemaVersion: 1,
    uid: 'user-demo',
    exportedAt: '2026-12-16T00:00:00.000Z',
    collections,
    preferences: {
      id: 'preferencias',
      data: { currency: 'COP' }
    }
  };
}

describe('encrypted backup format', () => {
  const password = 'a-long-backup-password-2026';

  it('round-trips data without exposing plaintext', async () => {
    const payload = validPayload();
    const encrypted = await encryptBackup(payload, password);

    assert.equal(encrypted.format, 'contabilidapp.encrypted-backup');
    assert.equal(JSON.stringify(encrypted).includes('Private account'), false);
    assert.equal(JSON.stringify(encrypted).includes('Confidential movement'), false);
    assert.deepEqual(await decryptBackup(encrypted, password), payload);
  });

  it('rejects an incorrect password', async () => {
    const encrypted = await encryptBackup(validPayload(), password);
    await assert.rejects(
      () => decryptBackup(encrypted, 'another-long-password-2026'),
      /No se pudo descifrar/
    );
  });

  it('rejects tampered ciphertext and unsupported versions', async () => {
    const encrypted = await encryptBackup(validPayload(), password);
    const tampered = structuredClone(encrypted);
    tampered.ciphertext =
      tampered.ciphertext.slice(0, 8) +
      (tampered.ciphertext[8] === 'A' ? 'B' : 'A') +
      tampered.ciphertext.slice(9);
    await assert.rejects(() => decryptBackup(tampered, password), /No se pudo descifrar/);

    const unsupported = structuredClone(encrypted);
    unsupported.version = 2 as typeof unsupported.version;
    await assert.rejects(() => decryptBackup(unsupported, password), /versión no está soportada/);
  });

  it('uses a fresh salt and IV for every export', async () => {
    const first = await encryptBackup(validPayload(), password);
    const second = await encryptBackup(validPayload(), password);

    assert.notEqual(first.encryption.salt, second.encryption.salt);
    assert.notEqual(first.encryption.iv, second.encryption.iv);
  });

  it('rejects malformed payloads before encryption', async () => {
    await assert.rejects(
      () => encryptBackup({ schemaVersion: 1 } as UserBackupPayload, password),
      /formato de respaldo válido/
    );
  });
});
