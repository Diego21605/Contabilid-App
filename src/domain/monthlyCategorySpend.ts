import { isCategoryMatch } from './categoryPresentation';
import { getFinancialMonthKey, getMovementDateKey } from './financialDate';
import { isFinancialExpense } from './financialActivity';
import type { BudgetPeriodTransaction } from './budgetPeriodSpending';

/** Sum eligible expenses for a category whose accounting date belongs to the current month. */
export function calculateMonthlySpendForCategory(
  transactions: readonly BudgetPeriodTransaction[],
  budgetCategory: string,
  now: Date = new Date()
): number {
  const yearMonthPrefix = getFinancialMonthKey(now);

  return transactions
    .filter(tx => {
      if (!isFinancialExpense(tx)) return false;

      const txDateStr = getMovementDateKey(tx.fecha, tx.date);
      if (!txDateStr.startsWith(yearMonthPrefix)) return false;

      return isCategoryMatch(tx.category || tx.categoria || '', budgetCategory);
    })
    .reduce((sum, tx) => sum + (tx.amount || tx.monto || 0), 0);
}
