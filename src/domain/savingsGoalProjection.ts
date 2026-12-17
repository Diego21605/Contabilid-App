export interface SavingsGoalProjectionInput {
  targetAmount?: unknown;
  currentSaved?: unknown;
  autoContributionAmount?: unknown;
  autoContributionFrequency?: string;
  autoContributionEnabled?: boolean;
}

export interface SavingsGoalProjectionDetails {
  isCompleted: boolean;
  projectedDateStr: string;
  monthsLeft: number;
  monthlyRate: number;
  baseMonthlyRate: number;
  freqLabel: string;
}

/** Calculate an estimated savings-goal completion date without app or database state. */
export function getGoalProjectionDetails(
  goal: SavingsGoalProjectionInput,
  extraMonthlyAmount: number = 0,
  now: Date = new Date()
): SavingsGoalProjectionDetails {
  const target = Number(goal.targetAmount || 0);
  const current = Number(goal.currentSaved || 0);
  const remaining = Math.max(0, target - current);
  const freq = goal.autoContributionFrequency || 'quincenal';
  const freqLabel = freq === 'semanal' ? 'semanal' : freq === 'quincenal' ? 'quincenal' : 'mensual';

  if (remaining <= 0) {
    return {
      isCompleted: true,
      projectedDateStr: '¡Meta Alcanzada!',
      monthsLeft: 0,
      monthlyRate: 0,
      baseMonthlyRate: 0,
      freqLabel
    };
  }

  let baseMonthlyRate = 0;
  const autoAmount = Number(goal.autoContributionAmount || 0);
  if (goal.autoContributionEnabled !== false && autoAmount > 0) {
    if (freq === 'semanal') baseMonthlyRate = autoAmount * (52 / 12);
    else if (freq === 'quincenal') baseMonthlyRate = autoAmount * 2;
    else baseMonthlyRate = autoAmount;
  } else {
    baseMonthlyRate = 100000;
  }

  const totalMonthlyRate = baseMonthlyRate + extraMonthlyAmount;
  if (totalMonthlyRate <= 0) {
    return {
      isCompleted: false,
      projectedDateStr: 'Indefinida (sin aportes)',
      monthsLeft: 999,
      monthlyRate: 0,
      baseMonthlyRate,
      freqLabel
    };
  }

  const monthsLeft = remaining / totalMonthlyRate;
  const targetDate = new Date(now.getTime() + monthsLeft * 30.4375 * 24 * 60 * 60 * 1000);
  const projectedDateStr = targetDate.toLocaleDateString('es-CO', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'America/Bogota'
  });

  return {
    isCompleted: false,
    projectedDateStr,
    monthsLeft: Math.ceil(monthsLeft),
    monthlyRate: totalMonthlyRate,
    baseMonthlyRate,
    freqLabel
  };
}
