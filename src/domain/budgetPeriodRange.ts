import type { BudgetSpendingPeriod } from './budgetPeriodSpending';

export interface BudgetPeriodBounds {
  periodStart: Date;
  periodEnd: Date;
}

/** Get the local calendar boundaries used by budget pacing calculations. */
export function getBudgetPeriodBounds(now: Date, period: BudgetSpendingPeriod = 'mensual'): BudgetPeriodBounds {
  let periodStart: Date;
  let periodEnd: Date;

  if (period === 'semanal') {
    const day = now.getDay();
    const diffToMonday = (day === 0 ? -6 : 1) - day;
    periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday, 0, 0, 0);
    periodEnd = new Date(periodStart.getTime() + 7 * 24 * 3600 * 1000);
  } else if (period === 'quincenal') {
    if (now.getDate() <= 15) {
      periodStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      periodEnd = new Date(now.getFullYear(), now.getMonth(), 15, 23, 59, 59);
    } else {
      periodStart = new Date(now.getFullYear(), now.getMonth(), 16, 0, 0, 0);
      periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    }
  } else if (period === 'anual') {
    periodStart = new Date(now.getFullYear(), 0, 1, 0, 0, 0);
    periodEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
  } else {
    periodStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
    periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  }

  return { periodStart, periodEnd };
}
