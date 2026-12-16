export type TransferFormScope = 'account' | 'movement';

export type TransferOperationStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function storageKey(uid: string, scope: TransferFormScope): string {
  if (!uid) throw new Error('Se requiere un usuario para guardar la operación de transferencia.');
  return `contabilidapp:pending-transfer:${encodeURIComponent(uid)}:${scope}`;
}

/** Keeps the idempotency key for a manual retry in the same tab without storing financial data. */
export function getPendingTransferOperationId(
  uid: string,
  scope: TransferFormScope,
  storage: TransferOperationStorage = globalThis.sessionStorage
): string {
  const key = storageKey(uid, scope);
  const existing = storage.getItem(key);
  if (existing) return existing;

  const operationId = globalThis.crypto.randomUUID();
  storage.setItem(key, operationId);
  return operationId;
}

export function clearPendingTransferOperationId(
  uid: string,
  scope: TransferFormScope,
  storage: TransferOperationStorage = globalThis.sessionStorage
): void {
  try {
    storage.removeItem(storageKey(uid, scope));
  } catch {
    // A stale key can only cause a safe idempotent replay; cleanup must not hide a committed transfer.
  }
}

const AMBIGUOUS_FIRESTORE_CODES = new Set([
  'aborted',
  'cancelled',
  'transfer-operation-conflict',
  'deadline-exceeded',
  'internal',
  'unknown',
  'unavailable',
]);

export function isAmbiguousTransferError(error: unknown): boolean {
  if (!error || typeof error !== 'object' || !('code' in error)) return false;
  return AMBIGUOUS_FIRESTORE_CODES.has(String(error.code).toLowerCase());
}
