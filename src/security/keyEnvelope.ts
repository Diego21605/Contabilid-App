/**
 * Versioned, passphrase-wrapped random data encryption keys.
 * Recovery secrets are returned once and must never be persisted by the app.
 * This module is not yet wired into the production login or migration flow.
 */
const ITERATIONS = 600_000;
const encoder = new TextEncoder();

export interface RecoveryEnvelopeV2 {
  version: 2;
  kdf: 'HKDF-SHA256';
  salt: string;
  iv: string;
  wrappedKey: string;
}

export interface KeyEnvelopeV2 {
  version: 2;
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  wrappedKey: string;
  /** Optional to retain compatibility with v2 envelopes created before recovery support. */
  recovery?: RecoveryEnvelopeV2;
}

function cryptoApi(): Crypto {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto no disponible.');
  return globalThis.crypto;
}

function base64(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes));
}

function decode(value: string, expectedLength: number): Uint8Array<ArrayBuffer> {
  if (typeof value !== 'string' || value.length > 256) throw new Error('Sobre de clave inválido.');
  const decoded = Uint8Array.from(atob(value), c => c.charCodeAt(0));
  if (decoded.length !== expectedLength || base64(decoded) !== value) throw new Error('Sobre de clave inválido.');
  return decoded;
}

function encodeRecoveryCode(bytes: Uint8Array): string {
  return base64(bytes).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function decodeRecoveryCode(code: string): Uint8Array<ArrayBuffer> {
  if (typeof code !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(code)) {
    throw new Error('Código de recuperación inválido.');
  }
  const base64Value = code.replace(/-/g, '+').replace(/_/g, '/') + '=';
  const decoded = decode(base64Value, 32);
  if (encodeRecoveryCode(decoded) !== code) {
    decoded.fill(0);
    throw new Error('Código de recuperación inválido.');
  }
  return decoded;
}

function aad(uid: string, purpose: 'passphrase' | 'recovery') {
  if (!uid) throw new Error('UID requerido.');
  return encoder.encode(JSON.stringify(['contabilid-app', 'key-envelope', 2, purpose, uid]));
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
  return api.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: ITERATIONS },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function deriveRecoveryWrappingKey(uid: string, code: string, salt: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  const rawCode = decodeRecoveryCode(code);
  try {
    const api = cryptoApi();
    const material = await api.subtle.importKey('raw', rawCode, 'HKDF', false, ['deriveKey']);
    return await api.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt, info: aad(uid, 'recovery') },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  } finally {
    rawCode.fill(0);
  }
}

async function wrapRawKey(uid: string, passphrase: string, raw: Uint8Array<ArrayBuffer>): Promise<KeyEnvelopeV2> {
  const api = cryptoApi();
  const salt = api.getRandomValues(new Uint8Array(16));
  const iv = api.getRandomValues(new Uint8Array(12));
  const key = await deriveWrappingKey(passphrase, salt);
  const wrapped = await api.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad(uid, 'passphrase'), tagLength: 128 },
    key,
    raw
  );
  return {
    version: 2,
    kdf: 'PBKDF2-SHA256',
    iterations: ITERATIONS,
    salt: base64(salt),
    iv: base64(iv),
    wrappedKey: base64(new Uint8Array(wrapped))
  };
}

async function wrapRawKeyWithRecoveryCode(
  uid: string,
  recoveryCode: string,
  raw: Uint8Array<ArrayBuffer>
): Promise<RecoveryEnvelopeV2> {
  const api = cryptoApi();
  const salt = api.getRandomValues(new Uint8Array(16));
  const iv = api.getRandomValues(new Uint8Array(12));
  const key = await deriveRecoveryWrappingKey(uid, recoveryCode, salt);
  const wrapped = await api.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: aad(uid, 'recovery'), tagLength: 128 },
    key,
    raw
  );
  return {
    version: 2,
    kdf: 'HKDF-SHA256',
    salt: base64(salt),
    iv: base64(iv),
    wrappedKey: base64(new Uint8Array(wrapped))
  };
}

async function unwrapRawKey(uid: string, passphrase: string, envelope: KeyEnvelopeV2): Promise<Uint8Array<ArrayBuffer>> {
  if (!envelope || envelope.version !== 2 || envelope.kdf !== 'PBKDF2-SHA256' || envelope.iterations !== ITERATIONS) {
    throw new Error('Versión o parámetros de cifrado no soportados.');
  }
  const salt = decode(envelope.salt, 16);
  const iv = decode(envelope.iv, 12);
  const wrapped = decode(envelope.wrappedKey, 48);
  const key = await deriveWrappingKey(passphrase, salt);
  const raw = new Uint8Array(await cryptoApi().subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: aad(uid, 'passphrase'), tagLength: 128 },
    key,
    wrapped
  ));
  if (raw.length !== 32) {
    raw.fill(0);
    throw new Error('Longitud de clave inválida.');
  }
  return raw;
}

async function unwrapRawKeyWithRecoveryCode(
  uid: string,
  recoveryCode: string,
  envelope: RecoveryEnvelopeV2 | undefined
): Promise<Uint8Array<ArrayBuffer>> {
  if (!envelope || envelope.version !== 2 || envelope.kdf !== 'HKDF-SHA256') {
    throw new Error('El sobre no tiene recuperación compatible.');
  }
  const salt = decode(envelope.salt, 16);
  const iv = decode(envelope.iv, 12);
  const wrapped = decode(envelope.wrappedKey, 48);
  const key = await deriveRecoveryWrappingKey(uid, recoveryCode, salt);
  const raw = new Uint8Array(await cryptoApi().subtle.decrypt(
    { name: 'AES-GCM', iv, additionalData: aad(uid, 'recovery'), tagLength: 128 },
    key,
    wrapped
  ));
  if (raw.length !== 32) {
    raw.fill(0);
    throw new Error('Longitud de clave inválida.');
  }
  return raw;
}

function importDataKey(raw: Uint8Array<ArrayBuffer>): Promise<CryptoKey> {
  return cryptoApi().subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}

export async function createKeyEnvelope(
  uid: string,
  passphrase: string
): Promise<{ envelope: KeyEnvelopeV2; key: CryptoKey; recoveryCode: string }> {
  validatePassphrase(passphrase);
  const api = cryptoApi();
  const raw = api.getRandomValues(new Uint8Array(32));
  const recoveryBytes = api.getRandomValues(new Uint8Array(32));
  const recoveryCode = encodeRecoveryCode(recoveryBytes);
  try {
    const [passphraseEnvelope, recovery] = await Promise.all([
      wrapRawKey(uid, passphrase, raw),
      wrapRawKeyWithRecoveryCode(uid, recoveryCode, raw)
    ]);
    const key = await importDataKey(raw);
    return { envelope: { ...passphraseEnvelope, recovery }, key, recoveryCode };
  } finally {
    raw.fill(0);
    recoveryBytes.fill(0);
  }
}

export async function unlockKeyEnvelope(uid: string, passphrase: string, envelope: KeyEnvelopeV2): Promise<CryptoKey> {
  const raw = await unwrapRawKey(uid, passphrase, envelope);
  try {
    return await importDataKey(raw);
  } finally {
    raw.fill(0);
  }
}

export async function unlockKeyEnvelopeWithRecoveryCode(
  uid: string,
  recoveryCode: string,
  envelope: KeyEnvelopeV2
): Promise<CryptoKey> {
  const raw = await unwrapRawKeyWithRecoveryCode(uid, recoveryCode, envelope.recovery);
  try {
    return await importDataKey(raw);
  } finally {
    raw.fill(0);
  }
}

/** Rewrap the same data key; no record re-encryption is required. */
export async function changeEnvelopePassphrase(
  uid: string,
  oldPassphrase: string,
  newPassphrase: string,
  envelope: KeyEnvelopeV2
): Promise<KeyEnvelopeV2> {
  validatePassphrase(newPassphrase);
  const raw = await unwrapRawKey(uid, oldPassphrase, envelope);
  try {
    const replacement = await wrapRawKey(uid, newPassphrase, raw);
    return envelope.recovery ? { ...replacement, recovery: envelope.recovery } : replacement;
  } finally {
    raw.fill(0);
  }
}

/** Replaces the recovery wrapper while preserving the same data key and passphrase wrapper. */
export async function changeRecoveryCode(
  uid: string,
  passphrase: string,
  envelope: KeyEnvelopeV2
): Promise<{ envelope: KeyEnvelopeV2; recoveryCode: string }> {
  const raw = await unwrapRawKey(uid, passphrase, envelope);
  const recoveryBytes = cryptoApi().getRandomValues(new Uint8Array(32));
  const recoveryCode = encodeRecoveryCode(recoveryBytes);
  try {
    const recovery = await wrapRawKeyWithRecoveryCode(uid, recoveryCode, raw);
    return { envelope: { ...envelope, recovery }, recoveryCode };
  } finally {
    raw.fill(0);
    recoveryBytes.fill(0);
  }
}
