export type RecurrenceFrequency = 'semanal' | 'quincenal' | 'mensual';

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  startDate: string;
  monthlyDay?: number;
}

function parseDateKey(value: unknown, label: string): string {
  if (typeof value !== 'string') throw new Error(label + ' no es una fecha válida.');
  const match = /^(\d{4}-\d{2}-\d{2})/.exec(value.trim());
  if (!match) throw new Error(label + ' no es una fecha válida.');
  const dateKey = match[1];
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new Error(label + ' no es una fecha válida.');
  }
  return dateKey;
}

function dateToUtc(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function utcToDateKey(date: Date): string {
  return [
    date.getUTCFullYear().toString().padStart(4, '0'),
    (date.getUTCMonth() + 1).toString().padStart(2, '0'),
    date.getUTCDate().toString().padStart(2, '0')
  ].join('-');
}

function daysInMonth(year: number, monthIndex: number): number {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

export function localDateKey(value: Date): string {
  return [
    value.getFullYear().toString().padStart(4, '0'),
    (value.getMonth() + 1).toString().padStart(2, '0'),
    value.getDate().toString().padStart(2, '0')
  ].join('-');
}

/**
 * Returns due occurrence dates after the original transaction and through the
 * inclusive local cutoff date. Weekly and biweekly schedules stay anchored to
 * the original date; monthly schedules use the configured day, clamped to the
 * last day of shorter months. Future dates are never returned.
 */
export function planRecurringDates(rule: RecurrenceRule, throughDate: string): string[] {
  const startKey = parseDateKey(rule.startDate, 'Fecha de inicio');
  const endKey = parseDateKey(throughDate, 'Fecha límite');
  if (endKey <= startKey) return [];

  if (rule.frequency === 'semanal' || rule.frequency === 'quincenal') {
    const step = rule.frequency === 'semanal' ? 7 : 14;
    const start = dateToUtc(startKey);
    const end = dateToUtc(endKey);
    const result: string[] = [];
    const current = new Date(start);
    current.setUTCDate(current.getUTCDate() + step);
    while (current <= end) {
      result.push(utcToDateKey(current));
      current.setUTCDate(current.getUTCDate() + step);
    }
    return result;
  }

  if (rule.frequency !== 'mensual') throw new Error('Frecuencia recurrente no soportada.');
  const [startYear, startMonth, startDay] = startKey.split('-').map(Number);
  const monthlyDay = rule.monthlyDay ?? startDay;
  if (!Number.isInteger(monthlyDay) || monthlyDay < 1 || monthlyDay > 31) {
    throw new Error('El día de recurrencia mensual debe estar entre 1 y 31.');
  }

  const [endYear, endMonth] = endKey.split('-').map(Number);
  const result: string[] = [];
  for (let year = startYear, month = startMonth; year < endYear || (year === endYear && month <= endMonth);) {
    const day = Math.min(monthlyDay, daysInMonth(year, month - 1));
    const occurrence = `${year.toString().padStart(4, '0')}-${month.toString().padStart(2, '0')}-${day.toString().padStart(2, '0')}`;
    if (occurrence > startKey && occurrence <= endKey) result.push(occurrence);
    if (month === 12) { year++; month = 1; } else month++;
  }
  return result;
}
