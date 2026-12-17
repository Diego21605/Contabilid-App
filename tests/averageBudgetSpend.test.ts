import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateAverage12MonthsSpendForCategory } from '../src/domain/averageBudgetSpend';

const now = new Date('2026-03-18T17:00:00.000Z');

test('trailing average uses only active months and eligible category expenses', () => {
  const average = calculateAverage12MonthsSpendForCategory([
    { type: 'expense', category: 'Comida', amount: 30, fecha: '2025-03-20' },
    { tipo: 'egreso', categoria: '🍔 Alimentación', monto: 100, fecha: '2026-01-10' },
    { type: 'expense', category: 'Alimentación', amount: 200, date: '2026-03-10' },
    { type: 'expense', category: 'Comida', amount: 999, fecha: '2025-03-10' },
    { type: 'expense', category: 'Comida', amount: 999, fecha: '2026-03-19' },
    { type: 'income', category: 'Comida', amount: 999, fecha: '2026-03-10' },
    { type: 'expense', transferId: 'transfer-1', category: 'Comida', amount: 999, fecha: '2026-03-10' },
    { type: 'expense', category: 'Transporte', amount: 999, fecha: '2026-03-10' }
  ], 'Alimentación', now);

  assert.equal(average, 110);
});

test('trailing average returns zero without transactions', () => {
  assert.equal(calculateAverage12MonthsSpendForCategory([], 'Alimentación', now), 0);
});
