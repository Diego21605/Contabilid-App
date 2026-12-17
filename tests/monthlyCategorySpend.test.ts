import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMonthlySpendForCategory } from '../src/domain/monthlyCategorySpend';

const now = new Date('2026-03-18T17:00:00.000Z');

test('monthly category spend includes current-month category expenses and excludes other flows', () => {
  const spend = calculateMonthlySpendForCategory([
    { type: 'expense', category: 'Comida', amount: 10, fecha: '2026-03-01' },
    { type: 'expense', category: '🍔 Alimentación', amount: 20, date: '2026-03-19' },
    { type: 'expense', category: 'Comida', amount: 50, fecha: '2026-02-28' },
    { type: 'income', category: 'Comida', amount: 100, fecha: '2026-03-18' },
    { type: 'expense', transferId: 'transfer-1', category: 'Comida', amount: 70, fecha: '2026-03-18' },
    { type: 'expense', category: 'Transporte', amount: 200, fecha: '2026-03-18' }
  ], 'Alimentación', now);

  assert.equal(spend, 30);
});

test('monthly category spend returns zero without matching expenses', () => {
  assert.equal(calculateMonthlySpendForCategory([], 'Alimentación', now), 0);
});
