import {
  collection,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  startAfter,
  type Firestore,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { decryptDoc, encryptDoc, requireEncryptionKey } from '../security';

export const LEGACY_DATA_COLLECTIONS = [
  'movimientos',
  'categorias',
  'presupuestos',
  'metas',
  'deudas',
  'cuentas',
  'suscripciones',
  'debitos_automaticos',
  'configuracion',
  'historial_movimientos',
] as const;

export type LegacyDataCollection = typeof LEGACY_DATA_COLLECTIONS[number];
export type LegacyDocumentKind = 'legacy-base64' | 'plaintext' | 'encrypted' | 'mixed-or-invalid';

export interface LegacyCollectionCounts {
  scanned: number;
  legacyBase64: number;
  plaintext: number;
  encrypted: number;
  mixedOrInvalid: number;
}

export interface LegacyScanReport {
  scanned: number;
  collections: Partial<Record<LegacyDataCollection, LegacyCollectionCounts>>;
}

export interface LegacyMigrationReport extends LegacyScanReport {
  migrated: number;
  failed: number;
  complete: boolean;
}

const PAGE_SIZE = 100;
const FALLBACK_IV = 'fallback_iv';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function decodeCanonicalBase64(data: unknown): Uint8Array | null {
  if (typeof data !== 'string') return null;
  try {
    const binary = globalThis.atob(data);
    if (globalThis.btoa(binary) !== data) return null;
    return Uint8Array.from(binary, char => char.charCodeAt(0));
  } catch {
    return null;
  }
}

function isValidLegacyJson(data: unknown): boolean {
  const bytes = decodeCanonicalBase64(data);
  if (!bytes) return false;
  try {
    JSON.parse(new TextDecoder().decode(bytes));
    return true;
  } catch {
    // Historical fallback records could have been produced with Latin-1 btoa.
    try {
      let latin1 = '';
      for (let offset = 0; offset < bytes.length; offset += 0x8000) {
        latin1 += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
      }
      JSON.parse(latin1);
      return true;
    } catch {
      return false;
    }
  }
}

function isValidAesEnvelope(data: Record<string, unknown>): boolean {
  const cipherBytes = decodeCanonicalBase64(data.encryptedData);
  const ivBytes = decodeCanonicalBase64(data.iv);
  return Boolean(cipherBytes && cipherBytes.length >= 16 && ivBytes && ivBytes.length === 12);
}

/** Classifies by envelope shape only; it never returns or logs document contents. */
export function classifyLegacyDocument(data: unknown): LegacyDocumentKind {
  if (!isRecord(data)) return 'mixed-or-invalid';

  if (data.iv === FALLBACK_IV) {
    return data.isEncrypted === true && isValidLegacyJson(data.encryptedData)
      ? 'legacy-base64'
      : 'mixed-or-invalid';
  }

  if (data.isEncrypted === true) {
    return isValidAesEnvelope(data)
      ? 'encrypted'
      : 'mixed-or-invalid';
  }

  if ('encryptedData' in data || 'iv' in data) return 'mixed-or-invalid';
  return 'plaintext';
}

function emptyCounts(): LegacyCollectionCounts {
  return { scanned: 0, legacyBase64: 0, plaintext: 0, encrypted: 0, mixedOrInvalid: 0 };
}

function recordKind(counts: LegacyCollectionCounts, kind: LegacyDocumentKind): void {
  counts.scanned += 1;
  if (kind === 'legacy-base64') counts.legacyBase64 += 1;
  else if (kind === 'plaintext') counts.plaintext += 1;
  else if (kind === 'encrypted') counts.encrypted += 1;
  else counts.mixedOrInvalid += 1;
}

async function readPage(
  db: Firestore,
  uid: string,
  collectionName: LegacyDataCollection,
  after?: QueryDocumentSnapshot
): Promise<QueryDocumentSnapshot[]> {
  const ref = collection(db, 'usuarios', uid, collectionName);
  const pageQuery = after
    ? query(ref, orderBy(documentId()), startAfter(after), limit(PAGE_SIZE))
    : query(ref, orderBy(documentId()), limit(PAGE_SIZE));
  const snapshot = await getDocs(pageQuery);
  return snapshot.docs;
}

/** Dry-run inventory. Reports only counts and collection names, never IDs or values. */
export async function scanLegacyDocuments(
  db: Firestore,
  uid: string,
  collections: readonly LegacyDataCollection[] = LEGACY_DATA_COLLECTIONS
): Promise<LegacyScanReport> {
  if (!uid) throw new Error('Se requiere un usuario para inspeccionar documentos legacy.');
  const report: LegacyScanReport = { scanned: 0, collections: {} };

  for (const collectionName of collections) {
    const counts = emptyCounts();
    let cursor: QueryDocumentSnapshot | undefined;
    while (true) {
      const page = await readPage(db, uid, collectionName, cursor);
      if (page.length === 0) break;
      for (const snapshot of page) recordKind(counts, classifyLegacyDocument(snapshot.data()));
      report.scanned += page.length;
      cursor = page[page.length - 1];
      if (page.length < PAGE_SIZE) break;
    }
    report.collections[collectionName] = counts;
  }

  if (report.failed > 0) report.complete = false;
  return report;
}

function canonicalJson(value: unknown): string {
  const normalized = JSON.parse(JSON.stringify(value)) as unknown;
  const sort = (current: unknown): unknown => {
    if (Array.isArray(current)) return current.map(sort);
    if (!isRecord(current)) return current;
    return Object.fromEntries(Object.keys(current).sort().map(key => [key, sort(current[key])]));
  };
  return JSON.stringify(sort(normalized));
}

export interface LegacyMigrationOptions {
  collections?: readonly LegacyDataCollection[];
  /** Caps migrated candidates per run. Later runs safely resume by rescanning and skipping AES-GCM records. */
  maxDocuments?: number;
}

/**
 * Migrates legacy Base64 and plaintext documents one transaction at a time.
 * Each write is verified before commit; interrupted runs can be repeated safely.
 */
export async function migrateLegacyDocuments(
  db: Firestore,
  uid: string,
  key: CryptoKey | null,
  options: LegacyMigrationOptions = {}
): Promise<LegacyMigrationReport> {
  if (!uid) throw new Error('Se requiere un usuario para migrar documentos legacy.');
  const validKey = requireEncryptionKey(key);
  const collections = options.collections ?? LEGACY_DATA_COLLECTIONS;
  const maxDocuments = options.maxDocuments ?? Number.POSITIVE_INFINITY;
  if (!Number.isInteger(maxDocuments) && maxDocuments !== Number.POSITIVE_INFINITY) {
    throw new Error('El límite de documentos debe ser un entero positivo.');
  }
  if (maxDocuments < 1) throw new Error('El límite de documentos debe ser un entero positivo.');

  const report: LegacyMigrationReport = {
    scanned: 0,
    collections: {},
    migrated: 0,
    failed: 0,
    complete: true,
  };
  let migrationCandidates = 0;

  for (const collectionName of collections) {
    const counts = emptyCounts();
    let cursor: QueryDocumentSnapshot | undefined;
    let hasMore = true;
    while (hasMore) {
      const page = await readPage(db, uid, collectionName, cursor);
      if (page.length === 0) break;

      for (const snapshot of page) {
        const kind = classifyLegacyDocument(snapshot.data());
        recordKind(counts, kind);
        report.scanned += 1;
        if (kind !== 'legacy-base64' && kind !== 'plaintext') continue;
        if (migrationCandidates >= maxDocuments) {
          report.complete = false;
          hasMore = false;
          break;
        }
        migrationCandidates += 1;

        try {
          const migrated = await runTransaction(db, async transaction => {
            const current = await transaction.get(snapshot.ref);
            if (!current.exists()) return false;
            const currentData = current.data();
            const currentKind = classifyLegacyDocument(currentData);
            if (currentKind === 'encrypted') return false;
            if (currentKind !== 'legacy-base64' && currentKind !== 'plaintext') {
              throw new Error('El documento cambió a un formato no migrable.');
            }

            const plainData = currentKind === 'legacy-base64'
              ? await decryptDoc(currentData, validKey)
              : currentData;
            const encrypted = await encryptDoc(plainData, validKey);
            const verified = await decryptDoc(encrypted, validKey);
            if (classifyLegacyDocument(encrypted) !== 'encrypted' || canonicalJson(verified) !== canonicalJson(plainData)) {
              throw new Error('La verificación criptográfica del documento falló.');
            }
            transaction.set(snapshot.ref, encrypted);
            return true;
          });
          if (migrated) report.migrated += 1;
          else counts.encrypted += 1;
        } catch {
          // Keep failures aggregate-only so sensitive document IDs and values do not enter logs.
          report.failed += 1;
        }
      }

      cursor = page[page.length - 1];
      if (page.length < PAGE_SIZE) break;
    }
    report.collections[collectionName] = counts;
    if (!report.complete) break;
  }

  if (report.failed > 0) report.complete = false;
  return report;
}
