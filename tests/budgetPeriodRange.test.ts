import test from 'node:test';
import assert from 'node:assert/strict';
import { getBudgetPeriodBounds } from '../src/domain/budgetPeriodRange';

const timestamp = (date: Date) => date.getTime();

test('weekly budget period starts Monday and ends seven days later', () => {
  const bounds = getBudgetPeriodBounds(new Date(2026, 6, 15, 12, 0, 0), 'semanal');

  assert.equal(timestamp(bounds.periodStart), timestamp(new Date(2026, 6, 13, 0, 0, 0)));
  assert.equal(timestamp(bounds.periodEnd), timestamp(new Date(2026, 6, 20, 0, 0, 0)));
});

test('quincenal period boundaries cover the first and second half of the month', () => {
  const firstHalf = getBudgetPeriodBounds(new Date(2026, 6, 10, 12, 0, 0), 'quincenal');
  const secondHalf = getBudgetPeriodBounds(new Date(2026, 6, 20, 12, 0, 0), 'quincenal');

  assert.equal(timestamp(firstHalf.periodStart), timestamp(new Date(2026, 6, 1, 0, 0, 0)));
  assert.equal(timestamp(firstHalf.periodEnd), timestamp(new Date(2026, 6, 15, 23, 59, 59)));
  assert.equal(timestamp(secondHalf.periodStart), timestamp(new Date(2026, 6, 16, 0, 0, 0)));
  assert.equal(timestamp(secondHalf.periodEnd), timestamp(new Date(2026, 6, 31, 23, 59, 59)));
});

test('monthly range respects leap-year month length', () => {
  const bounds = getBudgetPeriodBounds(new Date(2028, 1, 12, 12, 0, 0), 'mensual');

  assert.equal(timestamp(bounds.periodStart), timestamp(new Date(2028, 1, 1, 0, 0, 0)));
  assert.equal(timestamp(bounds.periodEnd), timestamp(new Date(2028, 1, 29, 23, 59, 59)));
});

test('annual range starts on January 1 and ends on December 31', () => {
  const bounds = getBudgetPeriodBounds(new Date(2028, 5, 15, 12, 0, 0), 'anual');

  assert.equal(timestamp(bounds.periodStart), timestamp(new Date(2028, 0, 1, 0, 0, 0)));
  assert.equal(timestamp(bounds.periodEnd), timestamp(new Date(2028, 11, 31, 23, 59, 59)));
});
