import test from 'node:test';
import assert from 'node:assert/strict';
import { clearPendingTransferOperationId, getPendingTransferOperationId, isAmbiguousTransferError } from '../src/application/transferOperation';

class MemoryStorage {
  private values = new Map<string, string>();
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, value); }
  removeItem(key: string): void { this.values.delete(key); }
}

test('pending transfer id is reused per user and form until confirmed success clears it', () => {
  const storage = new MemoryStorage();
  const first = getPendingTransferOperationId('user-a', 'account', storage);
  assert.match(first, /^[\w-]+$/);
  assert.equal(getPendingTransferOperationId('user-a', 'account', storage), first);
  assert.notEqual(getPendingTransferOperationId('user-a', 'movement', storage), first);
  assert.notEqual(getPendingTransferOperationId('user-b', 'account', storage), first);

  clearPendingTransferOperationId('user-a', 'account', storage);
  assert.notEqual(getPendingTransferOperationId('user-a', 'account', storage), first);
});

test('ambiguous Firestore outcomes and id conflicts retain the retry key', () => {
  assert.equal(isAmbiguousTransferError({ code: 'unavailable' }), true);
  assert.equal(isAmbiguousTransferError({ code: 'transfer-operation-conflict' }), true);
  assert.equal(isAmbiguousTransferError(new Error('Saldo insuficiente.')), false);
});
