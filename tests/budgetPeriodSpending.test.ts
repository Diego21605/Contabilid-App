import test from 'node:test';
import assert from 'node:assert/strict';
import { calculatePeriodSpendForCategory } from '../src/domain/budgetPeriodSpending';

const currentPeriodTransactions = [
  { type: 'expense', category: 'Comida', amount: 10, fecha: '2026-03-01' },
  { tipo: 'egreso', categoria: '🍔 Alimentación', monto: 5, fecha: '2026-03-10' },
  { type: 'expense', category: 'Alimentación', amount: 20, date: '2026-03-16' },
  { type: 'expense', category: '🍔 Alimentación', amount: 30, fecha: '2026-03-18' },
  { type: 'expense', category: 'Comida', amount: 40, fecha: '2026-03-19' },
  { type: 'expense', category: 'Comida', amount: 50, fecha: '2026-02-28' },
  { type: 'income', category: 'Comida', amount: 100, fecha: '2026-03-18' },
  { type: 'expense', transferId: 'transfer-1', category: 'Comida', amount: 70, fecha: '2026-03-18' },
  { type: 'expense', movementKind: 'opening', category: 'Comida', amount: 60, fecha: '2026-03-18' },
  { type: 'expense', category: 'Transporte', amount: 200, fecha: '2026-03-18' },
  { type: 'expense', category: 'Comida', amount: 90, fecha: 'invalid-date' }
];

const now = new Date('2026-03-18T17:00:00.000Z');

test('period spending uses the current week, second half, month, and year windows', () => {
  assert.equal(calculatePeriodSpendForCategory(currentPeriodTransactions, 'Alimentación', 'semanal', now), 50);
  assert.equal(calculatePeriodSpendForCategory(currentPeriodTransactions, 'Alimentación', 'quincenal', now), 50);
  assert.equal(calculatePeriodSpendForCategory(currentPeriodTransactions, 'Alimentación', 'mensual', now), 65);
  assert.equal(calculatePeriodSpendForCategory(currentPeriodTransactions, 'Alimentación', 'anual', now), 115);
});

test('period spending includes the first half of a month through the reference date', () => {
  const firstHalfNow = new Date('2026-03-10T17:00:00.000Z');
  assert.equal(calculatePeriodSpendForCategory(currentPeriodTransactions, 'Alimentación', 'quincenal', firstHalfNow), 15);
});

test('period spending returns zero for an empty transaction list', () => {
  assert.equal(calculatePeriodSpendForCategory([], 'Alimentación', 'mensual', now), 0);
});
