/**
 * E2EE Cryptographic Security Module for Contabilid-App
 * Implements AES-256-GCM encryption and PBKDF2 key derivation using the native Web Crypto API.
 */
import { addDoc, setDoc, runTransaction } from 'firebase/firestore';

function requireCrypto(): Crypto {
  const api = globalThis.crypto;
  if (!api?.subtle || typeof api.getRandomValues !== 'function') {
    throw new Error('Web Crypto no disponible. Usa un contexto seguro (HTTPS).');
  }
  return api;
}

export function requireEncryptionKey(key: CryptoKey | null | undefined): CryptoKey {
  requireCrypto();
  if (!key || (key as CryptoKey & { isMock?: boolean }).isMock ||
      key.type !== 'secret' || key.algorithm?.name !== 'AES-GCM' ||
      (key.algorithm as AesKeyAlgorithm).length !== 256 ||
      !key.usages?.includes('encrypt') || !key.usages?.includes('decrypt')) {
    throw new Error('Se requiere una clave de cifrado AES-GCM válida.');
  }
  return key;
}

// Helper to convert ArrayBuffer to Base64
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return globalThis.btoa(binary);
}

// Helper to convert Base64 to ArrayBuffer
function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binaryString = globalThis.atob(base64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Derives a 256-bit AES-GCM key from a user password and their Firebase UID as salt.
 * Uses PBKDF2 with 100,000 iterations of SHA-256.
 */
export async function deriveKeyFromPassword(password: string, uid: string): Promise<CryptoKey> {
  requireCrypto();
  if (!password || !uid) throw new Error('Datos de derivación de clave incompletos.');

  const encoder = new TextEncoder();
  const passwordBuffer = encoder.encode(password);
  
  // Import the password as key material
  const keyMaterial = await requireCrypto().subtle.importKey(
    'raw',
    passwordBuffer,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  );
  
  // Use UID as salt for uniqueness per user
  const salt = encoder.encode(uid + '_contabilidapp_salt_v1');
  
  // Derive AES-GCM 256-bit key
  return await requireCrypto().subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    true, // extractable for sessionStorage transfer
    ['encrypt', 'decrypt']
  );
}

/**
 * Derives a secure AES-GCM key deterministically from Google UID using a fixed local salt.
 * Ensures transparent E2EE experience for Google 1-Click login users without manual password entry.
 */
export async function deriveKeyFromGoogleUid(uid: string): Promise<CryptoKey> {
  requireCrypto();
  if (!uid) throw new Error('UID requerido para derivar la clave legacy.');

  const encoder = new TextEncoder();
  const rawSecretMaterial = encoder.encode(uid);
  
  const keyMaterial = await requireCrypto().subtle.importKey(
    'raw',
    rawSecretMaterial,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey']
  );
  
  // Fixed salt for deterministic derivation for the specific user UID
  const salt = encoder.encode('google_e2ee_contabilidapp_salt_deterministic_v1_' + uid);
  
  return await requireCrypto().subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt,
      iterations: 100000,
      hash: 'SHA-256'
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    true, // extractable
    ['encrypt', 'decrypt']
  );
}

/**
 * Exports a CryptoKey object to a Base64 string.
 */
export async function exportKeyToBase64(key: CryptoKey): Promise<string> {
  requireEncryptionKey(key);
  const exported = await requireCrypto().subtle.exportKey('raw', key);
  return arrayBufferToBase64(exported);
}

/**
 * Imports a CryptoKey object from a Base64 string.
 */
export async function importKeyFromBase64(base64Key: string): Promise<CryptoKey> {
  const rawBuffer = base64ToArrayBuffer(base64Key);
  if (rawBuffer.byteLength !== 32) throw new Error('Longitud de clave inválida.');
  return await requireCrypto().subtle.importKey(
    'raw',
    rawBuffer,
    'AES-GCM',
    true,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts any Javascript value (object, string, number) using AES-256-GCM.
 * Returns an encrypted payload with a random 12-byte IV.
 */
export async function encryptData(data: any, key: CryptoKey): Promise<{ encryptedData: string; iv: string; isEncrypted: boolean }> {
  if (data === undefined || data === null) {
    throw new Error('Cannot encrypt null or undefined data');
  }

  requireEncryptionKey(key);
  const serialized = JSON.stringify(data);

  const encoder = new TextEncoder();
  const encodedData = encoder.encode(serialized);
  
  // Generate random 12-byte IV for AES-GCM
  const iv = requireCrypto().getRandomValues(new Uint8Array(12));
  
  const encryptedBuffer = await requireCrypto().subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv
    },
    key,
    encodedData
  );
  
  return {
    encryptedData: arrayBufferToBase64(encryptedBuffer),
    iv: arrayBufferToBase64(iv.buffer),
    isEncrypted: true
  };
}

/**
 * Decrypts a previously encrypted block back into its original Javascript format.
 */
export async function decryptData(encryptedBlock: { encryptedData: string; iv: string }, key: CryptoKey): Promise<any> {
  const { encryptedData, iv } = encryptedBlock;
  
  requireEncryptionKey(key);
  // Read-only compatibility: legacy Base64 was not encryption. Any later write
  // uses AES-GCM. Existing records require a separate audited migration.
  if (iv === 'fallback_iv') {
    const rawBuffer = base64ToArrayBuffer(encryptedData);
    const decoder = new TextDecoder();
    const decryptedString = decoder.decode(rawBuffer);
    return JSON.parse(decryptedString);
  }

  const cipherBuffer = base64ToArrayBuffer(encryptedData);
  const ivBuffer = base64ToArrayBuffer(iv);
  
  const decryptedBuffer = await requireCrypto().subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: new Uint8Array(ivBuffer)
    },
    key,
    cipherBuffer
  );
  
  const decoder = new TextDecoder();
  const decryptedString = decoder.decode(decryptedBuffer);
  
  return JSON.parse(decryptedString);
}

/**
 * Encrypts a full document payload, separating non-sensitive structural fields from sensitive ones.
 * Keeps fields like date/timestamps and relationship IDs in plain text to preserve indexing and querying in Firestore.
 */
export async function encryptDoc(
  data: any,
  key: CryptoKey,
  plainTextKeys: string[] = ['fechaCreacion', 'fechaActualizacion', 'fecha', 'date', 'accountId', 'cuentaId', 'debtId', 'isEncrypted', 'ownerId', 'uid']
): Promise<any> {
  requireEncryptionKey(key);
  const plainTextPart: any = {};
  const sensitivePart: any = {};
  
  for (const k of Object.keys(data)) {
    if (plainTextKeys.includes(k)) {
      plainTextPart[k] = data[k];
    } else {
      sensitivePart[k] = data[k];
    }
  }
  
  const encrypted = await encryptData(sensitivePart, key);
  return {
    ...plainTextPart,
    ...encrypted
  };
}

/**
 * Decrypts a document payload if it is encrypted, merging the decrypted fields with the unencrypted metadata.
 * Returns the original unencrypted document format.
 */
export async function decryptDoc(docData: any, key: CryptoKey): Promise<any> {
  requireEncryptionKey(key);
  if (!docData || !docData.isEncrypted) {
    return docData; // Return as is for legacy/unencrypted data compatibility
  }
  
  try {
    const decryptedSensitive = await decryptData({
      encryptedData: docData.encryptedData,
      iv: docData.iv
    }, key);
    
    const result = { ...docData };
    delete result.encryptedData;
    delete result.iv;
    delete result.isEncrypted;
    
    return {
      ...result,
      ...decryptedSensitive
    };
  } catch (err) {
    console.error('Error decrypting document payload:', err);
    throw err;
  }
}

/** Secure writes fail closed: no plaintext fallback. */
export async function secureAddDoc(colRef: any, data: any, key: CryptoKey | null): Promise<any> {
  const validKey = requireEncryptionKey(key);
  return addDoc(colRef, await encryptDoc(data, validKey));
}

/** A merge must merge decrypted fields, never replace only the ciphertext. */
export async function secureSetDoc(docRef: any, data: any, key: CryptoKey | null, options?: any): Promise<any> {
  const validKey = requireEncryptionKey(key);
  if (options?.mergeFields !== undefined) throw new Error('mergeFields no soportado para documentos cifrados.');
  if (options?.merge === true) {
    return runTransaction(docRef.firestore, async tx => {
      const snapshot = await tx.get(docRef);
      const previous = snapshot.exists() ? await decryptDoc(snapshot.data(), validKey) : {};
      const merged = { ...previous, ...data };
      delete merged.id;
      tx.set(docRef, await encryptDoc(merged, validKey));
    });
  }
  return setDoc(docRef, await encryptDoc(data, validKey));
}

/** Read current committed state and re-encrypt the entire document atomically. */
export async function secureUpdateDoc(docRef: any, _currentData: any, updatedFields: any, key: CryptoKey | null): Promise<any> {
  const validKey = requireEncryptionKey(key);
  return runTransaction(docRef.firestore, async tx => {
    const snapshot = await tx.get(docRef);
    if (!snapshot.exists()) throw new Error('Documento no encontrado.');
    const previous = await decryptDoc(snapshot.data(), validKey);
    const merged = { ...previous, ...updatedFields };
    delete merged.id;
    // Full replacement removes sensitive plaintext fields left by old fallbacks.
    tx.set(docRef, await encryptDoc(merged, validKey));
  });
}
