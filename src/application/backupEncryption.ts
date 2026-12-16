const FORMAT = 'contabilidapp.encrypted-backup';
const VERSION = 1;
const ALGORITHM = 'AES-256-GCM';
const KDF = 'PBKDF2-SHA-256';
const ITERATIONS = 310_000;
const MIN_PASSWORD_LENGTH = 12;
const MAX_DOCUMENTS = 50_000;

export const BACKUP_COLLECTIONS = [
  'movimientos',
  'categorias',
  'presupuestos',
  'metas',
  'deudas',
  'cuentas',
  'suscripciones',
  'debitos_automaticos'
] as const;

export type BackupCollection = typeof BACKUP_COLLECTIONS[number];

export interface BackupRecord {
  id: string;
  data: Record<string, unknown>;
}

export interface UserBackupPayload {
  schemaVersion: 1;
  uid: string;
  exportedAt: string;
  collections: Record<BackupCollection, BackupRecord[]>;
  preferences: BackupRecord | null;
}

interface BackupEnvelope {
  format: typeof FORMAT;
  version: typeof VERSION;
  encryption: {
    algorithm: typeof ALGORITHM;
    kdf: typeof KDF;
    iterations: typeof ITERATIONS;
    salt: string;
    iv: string;
  };
  ciphertext: string;
}

function cryptoApi(): Crypto {
  const api = globalThis.crypto;
  if (!api?.subtle || typeof api.getRandomValues !== 'function') {
    throw new Error('El cifrado requiere un navegador con Web Crypto y HTTPS.');
  }
  return api;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return globalThis.btoa(binary);
}

function fromBase64(value: unknown, field: string): Uint8Array {
  if (typeof value !== 'string' || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(value)) {
    throw new Error(`El campo ${field} del respaldo no es válido.`);
  }

  try {
    const binary = globalThis.atob(value);
    return Uint8Array.from(binary, character => character.charCodeAt(0));
  } catch {
    throw new Error(`El campo ${field} del respaldo no es válido.`);
  }
}

function associatedData(encryption: BackupEnvelope['encryption']): Uint8Array {
  return new TextEncoder().encode([
    FORMAT,
    VERSION,
    encryption.algorithm,
    encryption.kdf,
    encryption.iterations,
    encryption.salt
  ].join('|'));
}

async function deriveBackupKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
  const material = await cryptoApi().subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return cryptoApi().subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
    material,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptBackup(payload: UserBackupPayload, password: string): Promise<BackupEnvelope> {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`La contraseña del respaldo debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  if (!validateUserBackupPayload(payload)) {
    throw new Error('Los datos no tienen un formato de respaldo válido.');
  }

  const crypto = cryptoApi();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encryption: BackupEnvelope['encryption'] = {
    algorithm: ALGORITHM,
    kdf: KDF,
    iterations: ITERATIONS,
    salt: toBase64(salt),
    iv: toBase64(iv)
  };
  const header = { format: FORMAT, version: VERSION, encryption } as const;
  const key = await deriveBackupKey(password, salt);
  const ciphertext = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv, additionalData: associatedData(encryption) },
    key,
    new TextEncoder().encode(JSON.stringify(payload))
  );

  return { ...header, ciphertext: toBase64(new Uint8Array(ciphertext)) };
}

export async function decryptBackup(value: unknown, password: string): Promise<UserBackupPayload> {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres.`);
  }
  if (!value || typeof value !== 'object') throw new Error('El archivo no es un respaldo cifrado compatible.');

  const envelope = value as Partial<BackupEnvelope>;
  const encryption = envelope.encryption;
  if (
    envelope.format !== FORMAT ||
    envelope.version !== VERSION ||
    !encryption ||
    encryption.algorithm !== ALGORITHM ||
    encryption.kdf !== KDF ||
    encryption.iterations !== ITERATIONS ||
    typeof envelope.ciphertext !== 'string'
  ) {
    throw new Error('El archivo no es un respaldo cifrado compatible o su versión no está soportada.');
  }

  const salt = fromBase64(encryption.salt, 'salt');
  const iv = fromBase64(encryption.iv, 'iv');
  const ciphertext = fromBase64(envelope.ciphertext, 'ciphertext');
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) {
    throw new Error('El archivo de respaldo está incompleto o dañado.');
  }

  const crypto = cryptoApi();
  const key = await deriveBackupKey(password, salt);
  let plaintext: ArrayBuffer;
  try {
    plaintext = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, additionalData: associatedData(encryption as BackupEnvelope['encryption']) },
      key,
      ciphertext
    );
  } catch {
    throw new Error('No se pudo descifrar el respaldo. Revisa la contraseña o la integridad del archivo.');
  }

  let payload: unknown;
  try {
    payload = JSON.parse(new TextDecoder().decode(plaintext));
  } catch {
    throw new Error('El contenido del respaldo descifrado no es JSON válido.');
  }
  if (!validateUserBackupPayload(payload)) {
    throw new Error('El contenido del respaldo no cumple el formato requerido.');
  }
  return payload;
}

export function validateUserBackupPayload(value: unknown): value is UserBackupPayload {
  if (!value || typeof value !== 'object') return false;
  const payload = value as Partial<UserBackupPayload>;
  if (
    payload.schemaVersion !== 1 ||
    typeof payload.uid !== 'string' ||
    !payload.uid ||
    typeof payload.exportedAt !== 'string' ||
    !payload.collections ||
    typeof payload.collections !== 'object'
  ) return false;

  let documentCount = 0;
  for (const collectionName of BACKUP_COLLECTIONS) {
    const records = payload.collections[collectionName];
    if (!Array.isArray(records)) return false;
    documentCount += records.length;
    if (documentCount > MAX_DOCUMENTS) return false;
    for (const record of records) {
      if (
        !record ||
        typeof record !== 'object' ||
        typeof record.id !== 'string' ||
        !record.id ||
        record.id.includes('/') ||
        record.id.length > 1500 ||
        !record.data ||
        typeof record.data !== 'object' ||
        Array.isArray(record.data)
      ) return false;
    }
  }

  if (payload.preferences !== null) {
    const preferences = payload.preferences;
    if (
      !preferences ||
      typeof preferences !== 'object' ||
      preferences.id !== 'preferencias' ||
      !preferences.data ||
      typeof preferences.data !== 'object' ||
      Array.isArray(preferences.data)
    ) return false;
  }
  return true;
}
