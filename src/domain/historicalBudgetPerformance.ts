import { isFinancialExpense } from './financialActivity';
import { isCategoryMatch } from './categoryPresentation';

export interface HistoricalBudgetMovement {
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
  date?: string | number | null;
  fecha?: string | number | null;
}

export interface HistoricalBudgetPerformance {
  monthName: string;
  spend: number;
  max: number;
  pct: number;
}

/** Return the current and previous two calendar months of category budget usage. */
export function calculateHistoricalBudgetPerformance(
  transactions: HistoricalBudgetMovement[],
  budgetCategory: string,
  maxAmount: number,
  now: Date = new Date()
): HistoricalBudgetPerformance[] {
  if (!transactions || transactions.length === 0) return [];

  const monthFullNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const results: HistoricalBudgetPerformance[] = [];

  for (let i = 2; i >= 0; i--) {
    const targetDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = targetDate.getFullYear();
    const month = targetDate.getMonth();

    const mStart = new Date(year, month, 1, 0, 0, 0);
    const mEnd = new Date(year, month + 1, 0, 23, 59, 59);

    const monthSpend = transactions
      .filter(tx => {
        if (!isFinancialExpense(tx)) return false;

        const txDateStr = tx.date || tx.fecha || '';
        const tDate = new Date(txDateStr);
        if (isNaN(tDate.getTime())) return false;
        if (tDate < mStart || tDate > mEnd) return false;

        return isCategoryMatch(tx.category || tx.categoria || '', budgetCategory);
      })
      .reduce((sum, tx) => sum + (tx.amount || tx.monto || 0), 0);

    const pct = maxAmount > 0 ? Math.round((monthSpend / maxAmount) * 100) : 0;
    results.push({
      monthName: monthFullNames[month],
      spend: monthSpend,
      max: maxAmount,
      pct
    });
  }

  return results;
}
