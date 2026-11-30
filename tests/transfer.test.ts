import test from 'node:test';
import assert from 'node:assert/strict';
import { planTransfer, type TransferAccount } from '../src/domain/transfer';
const asset = (id: string, saldo: number): TransferAccount => ({ id, saldo, tipo: 'credito' });
const card = (id: string, saldo: number): TransferAccount => ({ id, saldo, tipo: 'deuda', isCreditCard: true, creditLimit: 1000, debtId: 'debt-' + id });
test('transfer conserves assets', () => {
  const result = planTransfer(asset('a', 1000000), asset('b', 200000), 300000);
  assert.deepEqual(result, { source: { saldo: 700000 }, target: { saldo: 500000 } });
});
test('no silent overdraft; explicit confirmation preserves existing policy', () => {
  assert.throws(() => planTransfer(asset('a', 100), asset('b', 20), 110));
  assert.equal(planTransfer(asset('a', 100), asset('b', 20), 110, true).source.saldo, -10);
});
test('reject same account, invalid amount and fractional cents', () => {
  for (const n of [0, -1, NaN, Infinity, 0.001]) assert.throws(() => planTransfer(asset('a', 100), asset('b', 20), n));
  assert.throws(() => planTransfer(asset('a', 100), asset('a', 20), 10));
});
test('card payment conserves net worth and rejects overpayment', () => {
  assert.deepEqual(planTransfer(asset('a', 1000), card('b', 500), 300), { source: { saldo: 700 }, target: { saldo: 200 } });
  assert.throws(() => planTransfer(asset('a', 1000), card('b', 500), 600));
});
test('card withdrawal respects credit limit', () => {
  assert.throws(() => planTransfer(card('a', 900), asset('b', 50), 200));
  assert.equal(planTransfer(card('a', 900), asset('b', 50), 100).source.saldo, 1000);
});
test('loan payment updates accumulated capital', () => {
  const loan: TransferAccount = { id: 'b', tipo: 'deuda', saldo: 800, originalDebt: 1000, paidAmount: 200, debtId: 'loan' };
  assert.deepEqual(planTransfer(asset('a', 1000), loan, 300).target, { saldo: 500, originalDebtAmount: 1000, originalDebt: 1000, paidAmount: 500 });
});
test('decimal transfers preserve exact cents', () => {
  assert.deepEqual(planTransfer(asset('a', 0.3), asset('b', 0.1), 0.2), { source: { saldo: 0.1 }, target: { saldo: 0.3 } });
});
test('legacy negative debt and shared debt links fail safely', () => {
  assert.throws(() => planTransfer(asset('a', 100), card('b', -50), 10));
  assert.throws(() => planTransfer(card('a', 100), { ...card('b', 100), debtId: 'debt-a' }, 10));
});
