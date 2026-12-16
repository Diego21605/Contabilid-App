import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addFinancialDays, dateOnlyToUtcIso, differenceInFinancialDays, getFinancialDateKey, getFinancialMonthKey,
  getMovementDateKey, getFinancialMonthKeyAtOffset, getFinancialWeekStartKey, normalizeUtcTimestamp
} from '../src/domain/financialDate';

test('financial dates use the Colombia calendar around midnight UTC', () => {
  assert.equal(getFinancialDateKey('2026-06-01T04:59:59.999Z'), '2026-05-31');
  assert.equal(getFinancialDateKey('2026-06-01T05:00:00.000Z'), '2026-06-01');
  assert.equal(getFinancialDateKey('2026-02-30'), '');
});

test('date-only accounting fields take precedence over UTC instants', () => {
  assert.equal(getMovementDateKey('2026-06-01', '2026-06-01T00:30:00.000Z'), '2026-06-01');
  assert.equal(getMovementDateKey(undefined, '2026-06-01T00:30:00.000Z'), '2026-05-31');
});

test('financial month and day arithmetic cross month and year boundaries', () => {
  assert.equal(getFinancialMonthKey('2026-01-01T04:59:59.999Z'), '2025-12');
  assert.equal(addFinancialDays('2025-12-31', 1), '2026-01-01');
  assert.equal(addFinancialDays('2026-01-01', -1), '2025-12-31');
});

test('date-only values become valid UTC timestamps without changing their day', () => {
  assert.equal(dateOnlyToUtcIso('2024-12-31'), '2024-12-31T00:00:00.000Z');
  assert.equal(normalizeUtcTimestamp('2024-12-31'), '2024-12-31T00:00:00.000Z');
  assert.equal(normalizeUtcTimestamp('2024-12-31T23:30:00-05:00'), '2025-01-01T04:30:00.000Z');
  assert.throws(() => dateOnlyToUtcIso('2026-02-30'));
  assert.throws(() => normalizeUtcTimestamp('fecha inválida'));
  assert.throws(() => normalizeUtcTimestamp('2026-02-30'));
});

test('calendar offsets remain in Colombia time across year and week boundaries', () => {
  assert.equal(getFinancialMonthKeyAtOffset('2026-01-01T04:59:59.999Z', 0), '2025-12');
  assert.equal(getFinancialMonthKeyAtOffset('2025-12-15T12:00:00.000Z', 1), '2026-01');
  assert.equal(getFinancialWeekStartKey('2026-06-01T04:59:59.999Z'), '2026-05-25');
  assert.equal(getFinancialWeekStartKey('2026-06-01T05:00:00.000Z'), '2026-06-01');
});

test('financial day distance remains stable across month and year changes', () => {
  assert.equal(differenceInFinancialDays('2025-12-31', '2026-01-01'), 1);
  assert.equal(differenceInFinancialDays('2026-06-01', '2026-05-31'), -1);
});
