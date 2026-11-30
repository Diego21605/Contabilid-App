import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveKeyFromPassword, encryptDoc, decryptDoc, encryptData, secureAddDoc, secureSetDoc, secureUpdateDoc } from '../src/security';

test('AES-GCM roundtrip uses fresh IV and no sensitive plaintext', async () => {
  const key = await deriveKeyFromPassword('test-password', 'test-uid');
  const record = { saldo: 123456, nombre: 'private', accountId: 'a' };
  const first = await encryptDoc(record, key);
  const second = await encryptDoc(record, key);
  assert.equal(first.isEncrypted, true);
  assert.equal(first.saldo, undefined);
  assert.equal(first.nombre, undefined);
  assert.equal(first.accountId, 'a');
  assert.notEqual(first.iv, second.iv);
  assert.notEqual(first.iv, 'fallback_iv');
  assert.deepEqual(await decryptDoc(first, key), record);
});

test('mock and absent keys reject all write routes before touching Firestore', async () => {
  const mock = { isMock: true } as unknown as CryptoKey;
  for (const key of [null, mock]) {
    await assert.rejects(encryptData({ saldo: 123 }, key as CryptoKey));
    await assert.rejects(secureAddDoc(null, { saldo: 123 }, key), /clave de cifrado/);
    await assert.rejects(secureSetDoc(null, { saldo: 123 }, key), /clave de cifrado/);
    await assert.rejects(secureUpdateDoc(null, {}, { saldo: 123 }, key), /clave de cifrado/);
  }
});

test('wrong key fails to decrypt; legacy fallback is readable but rewritten as AES-GCM', async () => {
  const key = await deriveKeyFromPassword('test-password', 'test-uid');
  const wrong = await deriveKeyFromPassword('wrong-password', 'test-uid');
  const record = { saldo: 123 };
  const encrypted = await encryptDoc(record, key);
  await assert.rejects(decryptDoc(encrypted, wrong));
  const legacy = { encryptedData: btoa(JSON.stringify(record)), iv: 'fallback_iv', isEncrypted: true };
  assert.deepEqual(await decryptDoc(legacy, key), record);
  const rewritten = await encryptDoc(await decryptDoc(legacy, key), key);
  assert.notEqual(rewritten.iv, 'fallback_iv');
  assert.deepEqual(await decryptDoc(rewritten, key), record);
});

test('no Web Crypto means no key derivation or encryption', async () => {
  const key = await deriveKeyFromPassword('test-password', 'test-uid');
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
  try {
    Object.defineProperty(globalThis, 'crypto', { value: undefined, configurable: true });
    await assert.rejects(deriveKeyFromPassword('pw', 'uid'), /Web Crypto/);
    await assert.rejects(encryptDoc({ saldo: 123 }, key), /Web Crypto/);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'crypto', descriptor);
    else Reflect.deleteProperty(globalThis, 'crypto');
  }
});
