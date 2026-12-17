import { isCategoryMatch } from './categoryPresentation';
import { getFinancialDateKey, getMovementDateKey } from './financialDate';
import { isFinancialExpense } from './financialActivity';
import type { BudgetPeriodTransaction } from './budgetPeriodSpending';

/** Average category expenses over the active months in the trailing 12-month window. */
export function calculateAverage12MonthsSpendForCategory(
  transactions: readonly BudgetPeriodTransaction[] | null | undefined,
  budgetCategory: string,
  now: Date = new Date()
): number {
  if (!transactions || transactions.length === 0) return 0;
  const twelveMonthsAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());

  const matchingTxs = transactions.filter(tx => {
    if (!isFinancialExpense(tx)) return false;

    const txDateKey = getMovementDateKey(tx.fecha, tx.date);
    const lowerDateKey = getFinancialDateKey(twelveMonthsAgo);
    const todayDateKey = getFinancialDateKey(now);
    if (!txDateKey || txDateKey < lowerDateKey || txDateKey > todayDateKey) return false;

    return isCategoryMatch(tx.category || tx.categoria || '', budgetCategory);
  });

  const totalSpend = matchingTxs.reduce((sum, tx) => sum + (tx.amount || tx.monto || 0), 0);

  // Average over months with activity, preserving the existing empty-month fallback.
  const monthKeys = new Set(matchingTxs.map(tx => getMovementDateKey(tx.fecha, tx.date).slice(0, 7)));
  const monthsCount = Math.max(1, Math.min(12, monthKeys.size || 12));
  return Math.round(totalSpend / monthsCount);
}
