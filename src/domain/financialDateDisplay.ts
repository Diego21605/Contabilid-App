import { differenceInFinancialDays, getFinancialDateKey } from './financialDate';

/** Return the number of financial-calendar days until a due date, or null for invalid input. */
export function calculateDaysLeft(dueDateStr: string, now: Date = new Date()): number | null {
  if (!dueDateStr) return null;
  try {
    const todayDateKey = getFinancialDateKey(now);
    const dueDateKey = getFinancialDateKey(dueDateStr);
    if (!todayDateKey || !dueDateKey) return null;
    return differenceInFinancialDays(todayDateKey, dueDateKey);
  } catch {
    return null;
  }
}

/** Format a date-only key as day and full Spanish month, matching the debt UI. */
export function formatDueDateSpanish(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const dateKey = getFinancialDateKey(dateStr);
    if (!dateKey) return dateStr;
    const parts = dateKey.split('-');
    if (parts.length === 3) {
      const day = Number.parseInt(parts[2], 10);
      const monthIndex = Number.parseInt(parts[1], 10) - 1;
      const monthNamesFull = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
      return `${day} ${monthNamesFull[monthIndex]}`;
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

/** Format a financial-calendar date as DD/MM/YYYY, preserving invalid input for display. */
export function formatDateDisplay(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const cleanDate = getFinancialDateKey(dateStr);
    if (!cleanDate) return dateStr;
    const parts = cleanDate.split('-');
    if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    return dateStr;
  } catch {
    return dateStr;
  }
}
