import { isCategoryMatch } from './categoryPresentation';
import { getFinancialDateKey, getFinancialWeekStartKey, getMovementDateKey } from './financialDate';
import { isFinancialExpense } from './financialActivity';

export type BudgetSpendingPeriod = 'semanal' | 'quincenal' | 'mensual' | 'anual';

export interface BudgetPeriodTransaction {
  type?: unknown;
  tipo?: unknown;
  movementKind?: unknown;
  isOpening?: unknown;
  transferId?: unknown;
  paymentId?: unknown;
  category?: string | null;
  categoria?: string | null;
  description?: unknown;
  descripcion?: unknown;
  amount?: number | null;
  monto?: number | null;
  fecha?: unknown;
  date?: unknown;
}

/** Sum eligible expense transactions for a category within the current budget period. */
export function calculatePeriodSpendForCategory(
  transactions: readonly BudgetPeriodTransaction[] | null | undefined,
  budgetCategory: string,
  period: BudgetSpendingPeriod = 'mensual',
  now: Date = new Date()
): number {
  if (!transactions || transactions.length === 0) return 0;

  const nowDateKey = getFinancialDateKey(now);
  const [year, month, day] = nowDateKey.split('-').map(Number);
  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  let startDateKey: string;

  if (period === 'semanal') {
    startDateKey = getFinancialWeekStartKey(nowDateKey);
  } else if (period === 'quincenal') {
    startDateKey = `${monthKey}-${day <= 15 ? '01' : '16'}`;
  } else if (period === 'anual') {
    startDateKey = `${year}-01-01`;
  } else {
    startDateKey = `${monthKey}-01`;
  }

  return transactions
    .filter(tx => {
      if (!isFinancialExpense(tx)) return false;

      const txDateKey = getMovementDateKey(tx.fecha, tx.date);
      if (!txDateKey || txDateKey < startDateKey || txDateKey > nowDateKey) return false;

      return isCategoryMatch(tx.category || tx.categoria || '', budgetCategory);
    })
    .reduce((sum, tx) => sum + (tx.amount || tx.monto || 0), 0);
}
