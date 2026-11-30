import test from 'node:test';
import assert from 'node:assert/strict';
import { createKeyEnvelope, unlockKeyEnvelope, changeEnvelopePassphrase } from '../src/security/keyEnvelope';
import { encryptData, decryptData } from '../src/security';
const uid = 'test-user';
const passphrase = 'correct horse battery staple for tests';

test('random non-extractable key can be recovered on another session', async () => {
  const { envelope, key } = await createKeyEnvelope(uid, passphrase);
  assert.equal(key.extractable, false);
  assert.equal(envelope.version, 2);
  const encrypted = await encryptData({ saldo: 1200000 }, key);
  const recovered = await unlockKeyEnvelope(uid, passphrase, envelope);
  assert.deepEqual(await decryptData(encrypted, recovered), { saldo: 1200000 });
  assert.equal(recovered.extractable, false);
  await assert.rejects(crypto.subtle.exportKey('raw', recovered));
});
test('UID alone, wrong phrase and other account cannot unwrap key', async () => {
  const { envelope } = await createKeyEnvelope(uid, passphrase);
  await assert.rejects(unlockKeyEnvelope(uid, 'incorrect phrase for tests', envelope));
  await assert.rejects(unlockKeyEnvelope('another-user', passphrase, envelope));
  await assert.rejects(unlockKeyEnvelope(uid, uid, envelope));
});
test('random keys are independent and tampering is rejected', async () => {
  const a = await createKeyEnvelope(uid, passphrase);
  const b = await createKeyEnvelope(uid, passphrase);
  assert.notEqual(a.envelope.salt, b.envelope.salt);
  assert.notEqual(a.envelope.wrappedKey, b.envelope.wrappedKey);
  await assert.rejects(decryptData(await encryptData({ amount: 1 }, a.key), b.key));
  const wrapped = Uint8Array.from(atob(a.envelope.wrappedKey), c => c.charCodeAt(0));
  wrapped[0] ^= 1;
  await assert.rejects(unlockKeyEnvelope(uid, passphrase, { ...a.envelope, wrappedKey: btoa(String.fromCharCode(...wrapped)) }));
  await assert.rejects(unlockKeyEnvelope(uid, passphrase, { ...a.envelope, iterations: 1 }));
});
test('passphrase change preserves existing records and invalidates old phrase for new envelope', async () => {
  const { envelope, key } = await createKeyEnvelope(uid, passphrase);
  const encrypted = await encryptData({ amount: 123 }, key);
  const replacement = await changeEnvelopePassphrase(uid, passphrase, 'another long test passphrase', envelope);
  await assert.rejects(unlockKeyEnvelope(uid, passphrase, replacement));
  const recovered = await unlockKeyEnvelope(uid, 'another long test passphrase', replacement);
  assert.deepEqual(await decryptData(encrypted, recovered), { amount: 123 });
});
