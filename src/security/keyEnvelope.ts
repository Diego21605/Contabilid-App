/**
 * Versioned, passphrase-wrapped random data encryption keys.
 * Foundation for migration; not yet used by the production login flow.
 */
const ITERATIONS = 600_000;
const encoder = new TextEncoder();
export interface KeyEnvelopeV2 {
  version: 2;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  wrappedKey: string;
}

function cryptoApi(): Crypto {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto no disponible.');
  return globalThis.crypto;
}
function base64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}
function decode(value: string, expectedLength: number): Uint8Array<ArrayBuffer> {
  if (typeof value !== 'string' || value.length > 256) throw new Error('Sobre de clave invalido.');
  const decoded = Uint8Array.from(atob(value), c => c.charCodeAt(0));
  if (decoded.length !== expectedLength || base64(decoded) !== value) throw new Error('Sobre de clave invalido.');
  return decoded;
}
function aad(uid: string) {
  if (!uid) throw new Error('UID requerido.');
  return encoder.encode(JSON.stringify(['contabilid-app', 'key-envelope', 2, uid]));
}
function validatePassphrase(passphrase: string) {
  if (typeof passphrase !== 'string' || passphrase.length < 16 || passphrase.length > 1024) {
    throw new Error('La frase de cifrado debe tener entre 16 y 1024 caracteres.');
  }
}
async function deriveWrappingKey(passphrase: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  validatePassphrase(passphrase);
  const api = cryptoApi();
  const material = await api.subtle.importKey('raw', encoder.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return api.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS }, material,
    { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function wrapRawKey(uid: string, passphrase: string, raw: Uint8Array<ArrayBuffer>): Promise<KeyEnvelopeV2> {
  const api = cryptoApi();
  const salt = api.getRandomValues(new Uint8Array(16));
  const iv = api.getRandomValues(new Uint8Array(12));
  const key = await deriveWrappingKey(passphrase, salt);
  const wrapped = await api.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(uid), tagLength: 128 }, key, raw);
  return { version: 2, kdf: 'PBKDF2-SHA256', iterations: ITERATIONS,
    salt: base64(salt), iv: base64(iv), wrappedKey: base64(new Uint8Array(wrapped)) };
}
async function unwrapRawKey(uid: string, passphrase: string, envelope: KeyEnvelopeV2): Promise<Uint8Array<ArrayBuffer>> {
  if (!envelope || envelope.version !== 2 || envelope.kdf !== 'PBKDF2-SHA256' || envelope.iterations !== ITERATIONS) {
    throw new Error('Version o parametros de cifrado no soportados.');
  }
  const salt = decode(envelope.salt, 16);
  const iv = decode(envelope.iv, 12);
  const wrapped = decode(envelope.wrappedKey, 48);
  const key = await deriveWrappingKey(passphrase, salt);
  const raw = new Uint8Array(await cryptoApi().subtle.decrypt({ name: 'AES-GCM', iv, additionalData: aad(uid), tagLength: 128 }, key, wrapped));
  if (raw.length !== 32) { raw.fill(0); throw new Error('Longitud de clave invalida.'); }
  return raw;
}
export async function createKeyEnvelope(uid: string, passphrase: string): Promise<{ envelope: KeyEnvelopeV2; key: CryptoKey }> {
  const api = cryptoApi();
  const raw = api.getRandomValues(new Uint8Array(32));
  try {
    const envelope = await wrapRawKey(uid, passphrase, raw);
    const key = await api.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
    return { envelope, key };
  } finally { raw.fill(0); }
}
export async function unlockKeyEnvelope(uid: string, passphrase: string, envelope: KeyEnvelopeV2): Promise<CryptoKey> {
  const raw = await unwrapRawKey(uid, passphrase, envelope);
  try {
    return await cryptoApi().subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  } finally { raw.fill(0); }
}
/** Rewrap the same data key; no record re-encryption is required. */
export async function changeEnvelopePassphrase(uid: string, oldPassphrase: string, newPassphrase: string, envelope: KeyEnvelopeV2): Promise<KeyEnvelopeV2> {
  validatePassphrase(newPassphrase);
  const raw = await unwrapRawKey(uid, oldPassphrase, envelope);
  try { return await wrapRawKey(uid, newPassphrase, raw); }
  finally { raw.fill(0); }
}
