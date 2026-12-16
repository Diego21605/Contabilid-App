import test from 'node:test';
import assert from 'node:assert/strict';
import {
  accountBalanceDelta,
  isAccountExpense,
  isAccountIncome,
  isFinancialExpense,
  isFinancialIncome,
  sumFinancialExpense,
  sumFinancialIncome
} from '../src/domain/financialActivity.ts';

test('opening balances and linked internal operations do not affect global income or expense', () => {
  const activities = [
    { type: 'opening', tipo: 'apertura', isOpening: true, amount: 10000000 },
    { type: 'expense', tipo: 'egreso', transferId: 'transfer-1', movementKind: 'transfer', amount: 2000000 },
    { type: 'income', tipo: 'ingreso', transferId: 'transfer-1', movementKind: 'transfer', amount: 2000000 },
    { type: 'expense', tipo: 'egreso', paymentId: 'payment-1', amount: 150000 },
    { type: 'income', tipo: 'ingreso', amount: 5000000 },
    { type: 'expense', tipo: 'egreso', amount: 1250000 }
  ];

  assert.equal(sumFinancialIncome(activities), 5000000);
  assert.equal(sumFinancialExpense(activities), 1250000);
  assert.equal(isFinancialIncome(activities[0]), false);
  assert.equal(isFinancialExpense(activities[1]), false);
  assert.equal(isFinancialIncome(activities[2]), false);
  assert.equal(isFinancialExpense(activities[3]), false);
});

test('account summaries retain transfer legs but omit opening from monthly flow', () => {
  const opening = { type: 'opening', openingBalance: 10000000, amount: 10000000, isOpening: true };
  const transferIn = { type: 'income', transferId: 'transfer-2', amount: 2000000 };
  const transferOut = { type: 'expense', transferId: 'transfer-3', amount: 750000 };

  assert.equal(isAccountIncome(opening), false);
  assert.equal(isAccountExpense(opening), false);
  assert.equal(isAccountIncome(transferIn), true);
  assert.equal(isAccountExpense(transferOut), true);
  assert.equal(accountBalanceDelta(opening, 'credito'), 10000000);
  assert.equal(accountBalanceDelta(transferIn, 'credito'), 2000000);
  assert.equal(accountBalanceDelta(transferOut, 'credito'), -750000);
  assert.equal(accountBalanceDelta(transferIn, 'deuda'), -2000000);
  assert.equal(accountBalanceDelta(transferOut, 'deuda'), 750000);
});

test('legacy openings and transfers identified by category remain excluded', () => {
  assert.equal(isFinancialIncome({ type: 'income', description: 'Saldo inicial - Efectivo', amount: 300000 }), false);
  assert.equal(isFinancialExpense({ type: 'expense', category: 'Transferencia', amount: 300000 }), false);
});
