import test from 'node:test';
import assert from 'node:assert/strict';
import { localDateKey, planRecurringDates } from '../src/domain/recurrence';

test('weekly schedules generate every seven days and stop at the cutoff', () => {
  assert.deepEqual(
    planRecurringDates({ frequency: 'semanal', startDate: '2026-12-16' }, '2026-12-31'),
    ['2026-12-23', '2026-12-30']
  );
});

test('biweekly schedules generate every fourteen days and catch up missed dates', () => {
  assert.deepEqual(
    planRecurringDates({ frequency: 'quincenal', startDate: '2026-12-01' }, '2026-12-31'),
    ['2026-12-15', '2026-12-29']
  );
});

test('monthly schedules keep the anchor day and clamp to month end', () => {
  assert.deepEqual(
    planRecurringDates({ frequency: 'mensual', startDate: '2024-01-31', monthlyDay: 31 }, '2024-04-30'),
    ['2024-02-29', '2024-03-31', '2024-04-30']
  );
});

test('monthly schedules do not create an occurrence before a template starts or after the cutoff', () => {
  assert.deepEqual(
    planRecurringDates({ frequency: 'mensual', startDate: '2026-12-16', monthlyDay: 1 }, '2027-02-01'),
    ['2027-01-01', '2027-02-01']
  );
});

test('future occurrences are excluded and local cutoff uses the local calendar date', () => {
  assert.deepEqual(planRecurringDates({ frequency: 'semanal', startDate: '2026-12-16' }, '2026-12-22'), []);
  assert.equal(localDateKey(new Date(2026, 11, 16, 23, 59)), '2026-12-16');
});

test('invalid dates and unsupported monthly days fail explicitly', () => {
  assert.throws(() => planRecurringDates({ frequency: 'semanal', startDate: '2026-02-30' }, '2026-03-31'));
  assert.throws(() => planRecurringDates({ frequency: 'mensual', startDate: '2026-01-01', monthlyDay: 32 }, '2026-02-28'));
});
