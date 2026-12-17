import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateDaysLeft, formatDateDisplay, formatDueDateSpanish } from '../src/domain/financialDateDisplay';

const fixedToday = new Date('2026-12-17T17:00:00.000Z');

test('calculateDaysLeft uses the financial timezone calendar and an injectable reference date', () => {
  assert.equal(calculateDaysLeft('2026-12-20', fixedToday), 3);
  assert.equal(calculateDaysLeft('2026-12-16', fixedToday), -1);
});

test('calculateDaysLeft preserves null behavior for empty or invalid dates', () => {
  assert.equal(calculateDaysLeft('', fixedToday), null);
  assert.equal(calculateDaysLeft('2026-02-30', fixedToday), null);
  assert.equal(calculateDaysLeft('not-a-date', fixedToday), null);
});

test('formatDueDateSpanish preserves date-only output and invalid input fallback', () => {
  assert.equal(formatDueDateSpanish('2026-12-07'), '7 Diciembre');
  assert.equal(formatDueDateSpanish(''), '');
  assert.equal(formatDueDateSpanish('not-a-date'), 'not-a-date');
});

test('formatDateDisplay preserves DD/MM/YYYY output and invalid input fallback', () => {
  assert.equal(formatDateDisplay('2026-01-09'), '09/01/2026');
  assert.equal(formatDateDisplay(''), '');
  assert.equal(formatDateDisplay('not-a-date'), 'not-a-date');
});
