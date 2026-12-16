import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changeEnvelopePassphrase,
  changeRecoveryCode,
  createKeyEnvelope,
  unlockKeyEnvelope,
  unlockKeyEnvelopeWithRecoveryCode
} from '../src/security/keyEnvelope';
import { decryptData, encryptData } from '../src/security';

const uid = 'test-user';
const passphrase = 'correct horse battery staple for tests';

test('random non-extractable key can be recovered with phrase or independent recovery code', async () => {
  const { envelope, key, recoveryCode } = await createKeyEnvelope(uid, passphrase);
  assert.equal(key.extractable, false);
  assert.equal(envelope.version, 2);
  assert.equal(recoveryCode.length, 43);
  assert.equal(JSON.stringify(envelope).includes(recoveryCode), false);

  const encrypted = await encryptData({ saldo: 1200000 }, key);
  const recoveredByPhrase = await unlockKeyEnvelope(uid, passphrase, envelope);
  const recoveredByCode = await unlockKeyEnvelopeWithRecoveryCode(uid, recoveryCode, envelope);
  assert.deepEqual(await decryptData(encrypted, recoveredByPhrase), { saldo: 1200000 });
  assert.deepEqual(await decryptData(encrypted, recoveredByCode), { saldo: 1200000 });
  assert.equal(recoveredByCode.extractable, false);
  await assert.rejects(crypto.subtle.exportKey('raw', recoveredByCode));
});

test('UID, wrong phrase, wrong recovery code and other account cannot unwrap the key', async () => {
  const { envelope, recoveryCode } = await createKeyEnvelope(uid, passphrase);
  await assert.rejects(unlockKeyEnvelope(uid, 'incorrect phrase for tests', envelope));
  await assert.rejects(unlockKeyEnvelope('another-user', passphrase, envelope));
  await assert.rejects(unlockKeyEnvelope(uid, uid, envelope));
  await assert.rejects(unlockKeyEnvelopeWithRecoveryCode(uid, 'A'.repeat(43), envelope));
  await assert.rejects(unlockKeyEnvelopeWithRecoveryCode('another-user', recoveryCode, envelope));
});

test('random data keys and recovery envelopes are independent; tampering is rejected', async () => {
  const a = await createKeyEnvelope(uid, passphrase);
  const b = await createKeyEnvelope(uid, passphrase);
  assert.notEqual(a.envelope.salt, b.envelope.salt);
  assert.notEqual(a.envelope.wrappedKey, b.envelope.wrappedKey);
  assert.notEqual(a.envelope.recovery?.wrappedKey, b.envelope.recovery?.wrappedKey);
  await assert.rejects(decryptData(await encryptData({ amount: 1 }, a.key), b.key));

  const wrapped = Uint8Array.from(atob(a.envelope.recovery!.wrappedKey), c => c.charCodeAt(0));
  wrapped[0] ^= 1;
  await assert.rejects(unlockKeyEnvelopeWithRecoveryCode(uid, a.recoveryCode, {
    ...a.envelope,
    recovery: { ...a.envelope.recovery!, wrappedKey: btoa(String.fromCharCode(...wrapped)) }
  }));
  await assert.rejects(unlockKeyEnvelope(uid, passphrase, { ...a.envelope, iterations: 1 }));
});

test('passphrase change preserves the recovery path and existing encrypted records', async () => {
  const { envelope, key, recoveryCode } = await createKeyEnvelope(uid, passphrase);
  const encrypted = await encryptData({ amount: 123 }, key);
  const replacement = await changeEnvelopePassphrase(uid, passphrase, 'another long test passphrase', envelope);
  await assert.rejects(unlockKeyEnvelope(uid, passphrase, replacement));
  const recoveredByPhrase = await unlockKeyEnvelope(uid, 'another long test passphrase', replacement);
  const recoveredByCode = await unlockKeyEnvelopeWithRecoveryCode(uid, recoveryCode, replacement);
  assert.deepEqual(await decryptData(encrypted, recoveredByPhrase), { amount: 123 });
  assert.deepEqual(await decryptData(encrypted, recoveredByCode), { amount: 123 });
});

test('recovery code can be rotated without changing the data key', async () => {
  const { envelope, key, recoveryCode } = await createKeyEnvelope(uid, passphrase);
  const encrypted = await encryptData({ amount: 789 }, key);
  const replacement = await changeRecoveryCode(uid, passphrase, envelope);

  await assert.rejects(unlockKeyEnvelopeWithRecoveryCode(uid, recoveryCode, replacement.envelope));
  const recovered = await unlockKeyEnvelopeWithRecoveryCode(uid, replacement.recoveryCode, replacement.envelope);
  assert.deepEqual(await decryptData(encrypted, recovered), { amount: 789 });
  assert.deepEqual(await decryptData(encrypted, await unlockKeyEnvelope(uid, passphrase, replacement.envelope)), { amount: 789 });
});

test('recovery code requires a v2 recovery envelope and canonical encoding', async () => {
  const { envelope } = await createKeyEnvelope(uid, passphrase);
  await assert.rejects(unlockKeyEnvelopeWithRecoveryCode(uid, 'not-a-code', envelope));
  await assert.rejects(unlockKeyEnvelopeWithRecoveryCode(uid, 'A'.repeat(43), { ...envelope, recovery: undefined }));
});
