import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateHistoricalBudgetPerformance } from '../src/domain/historicalBudgetPerformance';

const atLocalNoon = (year: number, month: number, day: number) =>
  new Date(year, month, day, 12, 0, 0).toISOString();

test('historical budget performance returns the latest three months in order', () => {
  const now = new Date(2026, 6, 15, 12, 0, 0);
  const results = calculateHistoricalBudgetPerformance([
    { type: 'expense', category: 'Comida', amount: 50, date: atLocalNoon(2026, 4, 10) },
    { type: 'expense', movementKind: 'opening', category: 'Comida', amount: 30, date: atLocalNoon(2026, 4, 11) },
    { tipo: 'egreso', categoria: '🍔 Alimentación', monto: 80, fecha: atLocalNoon(2026, 5, 12) },
    { type: 'expense', transferId: 'transfer-1', category: 'Comida', amount: 40, date: atLocalNoon(2026, 5, 13) },
    { type: 'expense', category: '🍔 Alimentación', amount: 70, date: atLocalNoon(2026, 6, 14) },
    { type: 'income', category: 'Comida', amount: 1000, date: atLocalNoon(2026, 6, 15) },
    { type: 'expense', category: 'Comida', amount: 99, date: atLocalNoon(2026, 3, 15) }
  ], 'Alimentación', 100, now);

  assert.deepEqual(results, [
    { monthName: 'Mayo', spend: 50, max: 100, pct: 50 },
    { monthName: 'Junio', spend: 80, max: 100, pct: 80 },
    { monthName: 'Julio', spend: 70, max: 100, pct: 70 }
  ]);
});

test('historical budget performance returns an empty list without transactions', () => {
  assert.deepEqual(calculateHistoricalBudgetPerformance([], 'Alimentación', 100, new Date(2026, 6, 15)), []);
});

test('historical budget performance keeps zero percentage when the maximum is not positive', () => {
  const results = calculateHistoricalBudgetPerformance([
    { type: 'expense', category: 'Comida', amount: 25, date: atLocalNoon(2026, 6, 14) }
  ], 'Alimentación', 0, new Date(2026, 6, 15, 12, 0, 0));

  assert.equal(results[2].spend, 25);
  assert.equal(results[2].pct, 0);
});
