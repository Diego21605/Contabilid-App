import test from 'node:test';
import assert from 'node:assert/strict';
import { getGoalProjectionDetails } from '../src/domain/savingsGoalProjection';

const fixedDate = new Date('2026-12-17T12:00:00.000Z');

test('completed goals return zero remaining months and contribution rate', () => {
  const result = getGoalProjectionDetails({
    targetAmount: 500000,
    currentSaved: 500000,
    autoContributionAmount: 25000,
    autoContributionFrequency: 'semanal'
  }, 0, fixedDate);

  assert.deepEqual(result, {
    isCompleted: true,
    projectedDateStr: '¡Meta Alcanzada!',
    monthsLeft: 0,
    monthlyRate: 0,
    baseMonthlyRate: 0,
    freqLabel: 'semanal'
  });
});

test('weekly contributions are converted to a monthly projection and extra amount is included', () => {
  const result = getGoalProjectionDetails({
    targetAmount: 1000000,
    currentSaved: 100000,
    autoContributionAmount: 25000,
    autoContributionFrequency: 'semanal',
    autoContributionEnabled: true
  }, 10000, fixedDate);

  assert.equal(result.isCompleted, false);
  assert.equal(result.baseMonthlyRate, 25000 * (52 / 12));
  assert.equal(result.monthlyRate, 25000 * (52 / 12) + 10000);
  assert.equal(result.monthsLeft, Math.ceil(900000 / result.monthlyRate));
  assert.ok(result.projectedDateStr.length > 0);
});

test('disabled automatic contributions retain the existing fallback rate', () => {
  const result = getGoalProjectionDetails({
    targetAmount: 300000,
    currentSaved: 100000,
    autoContributionAmount: 50000,
    autoContributionFrequency: 'mensual',
    autoContributionEnabled: false
  }, 0, fixedDate);

  assert.equal(result.baseMonthlyRate, 100000);
  assert.equal(result.monthlyRate, 100000);
  assert.equal(result.monthsLeft, 2);
});

test('a zero net contribution rate reports no projected completion date', () => {
  const result = getGoalProjectionDetails({
    targetAmount: 300000,
    currentSaved: 100000,
    autoContributionAmount: 100000,
    autoContributionFrequency: 'mensual',
    autoContributionEnabled: true
  }, -100000, fixedDate);

  assert.equal(result.isCompleted, false);
  assert.equal(result.projectedDateStr, 'Indefinida (sin aportes)');
  assert.equal(result.monthsLeft, 999);
  assert.equal(result.monthlyRate, 0);
});
