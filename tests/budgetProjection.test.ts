import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateBudgetBurnRateAndExhaustionDate } from '../src/domain/budgetProjection';

const now = new Date(2026, 7, 10, 12, 0, 0);
const periodStart = new Date(2026, 7, 1, 0, 0, 0);
const periodEnd = new Date(2026, 7, 31, 23, 59, 59);

test('budget projection reports a budget that is already exceeded', () => {
  const result = calculateBudgetBurnRateAndExhaustionDate(1200, 1000, now, periodStart, periodEnd);

  assert.equal(result.willExceed, true);
  assert.equal(result.alreadyExceeded, true);
  assert.equal(result.exhaustionDateStr, 'Hoy (Superado)');
  assert.equal(result.message, '🔴 Ya has alcanzado o superado el presupuesto asignado.');
});

test('budget projection estimates when the current pace will exceed the budget', () => {
  const result = calculateBudgetBurnRateAndExhaustionDate(500, 1000, now, periodStart, periodEnd);

  assert.equal(result.willExceed, true);
  assert.equal(result.alreadyExceeded, false);
  assert.equal(result.exhaustionDateStr, '20 de agosto');
  assert.equal(result.message, 'Con este ritmo de gasto actual, superarás el presupuesto el 20 de agosto.');
  assert.ok(result.projectedTotalSpend > 1000);
});

test('budget projection reports a healthy pace and remaining savings', () => {
  const result = calculateBudgetBurnRateAndExhaustionDate(100, 1000, now, periodStart, periodEnd);

  assert.equal(result.willExceed, false);
  assert.equal(result.alreadyExceeded, false);
  assert.equal(result.exhaustionDateStr, null);
  assert.ok(result.projectedTotalSpend < 1000);
  assert.match(result.message, /^Ritmo de gasto saludable\./);
});
