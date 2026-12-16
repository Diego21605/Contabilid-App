export const FINANCIAL_TIME_ZONE = 'America/Bogota';

function validDateKey(value: unknown): string | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
    ? value
    : null;
}

function zonedDateKey(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

/** Current or supplied calendar date in the app's financial timezone. */
export function getFinancialDateKey(value: unknown = new Date(), timeZone = FINANCIAL_TIME_ZONE): string {
  if (typeof value === 'string' && value.length === 10 && value[4] === '-' && value[7] === '-') {
    return validDateKey(value) || '';
  }
  const date = value instanceof Date ? value : typeof value === 'string' || typeof value === 'number' ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return zonedDateKey(date, timeZone);
}

/** Prefer a stored date-only accounting value; use the instant only for legacy records. */
export function getMovementDateKey(accountingDate: unknown, timestamp: unknown, timeZone = FINANCIAL_TIME_ZONE): string {
  const dateKey = validDateKey(accountingDate) || validDateKey(timestamp);
  return dateKey || getFinancialDateKey(timestamp, timeZone);
}

export function getFinancialMonthKey(value: unknown = new Date(), timeZone = FINANCIAL_TIME_ZONE): string {
  return getFinancialDateKey(value, timeZone).slice(0, 7);
}

export function addFinancialDays(dateKey: string, days: number): string {
  const valid = validDateKey(dateKey);
  if (!valid || !Number.isInteger(days)) throw new Error('Fecha o cantidad de días inválida.');
  const [year, month, day] = valid.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()]
    .map((part, index) => String(part).padStart(index === 0 ? 4 : 2, '0'))
    .join('-');
}

/** Encode a date-only value as a valid UTC instant without host-timezone drift. */
export function dateOnlyToUtcIso(dateKey: string): string {
  const valid = validDateKey(dateKey);
  if (!valid) throw new Error('Fecha contable inválida.');
  return new Date(valid + 'T00:00:00.000Z').toISOString();
}

/** Keep valid timestamps in UTC; interpret date-only input as a calendar date. */
export function normalizeUtcTimestamp(value: string): string {
  if (value.length === 10 && value[4] === '-' && value[7] === '-') {
    const dateKey = validDateKey(value);
    if (!dateKey) throw new Error('Fecha contable inválida.');
    return dateOnlyToUtcIso(dateKey);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error('Fecha y hora inválidas.');
  return date.toISOString();
}

export function getFinancialMonthKeyAtOffset(value: unknown, monthOffset: number): string {
  if (!Number.isInteger(monthOffset)) throw new Error('Desplazamiento mensual inválido.');
  const current = getFinancialMonthKey(value);
  if (current.length !== 7 || current[4] !== '-') return '';
  const [year, month] = current.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1 + monthOffset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getFinancialWeekStartKey(value: unknown = new Date()): string {
  const dateKey = getFinancialDateKey(value);
  if (!dateKey) return '';
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const mondayOffset = (date.getUTCDay() + 6) % 7;
  return addFinancialDays(dateKey, -mondayOffset);
}

export function differenceInFinancialDays(fromDateKey: string, toDateKey: string): number {
  const from = validDateKey(fromDateKey);
  const to = validDateKey(toDateKey);
  if (!from || !to) throw new Error('Fecha contable inválida.');
  const [fromYear, fromMonth, fromDay] = from.split('-').map(Number);
  const [toYear, toMonth, toDay] = to.split('-').map(Number);
  const fromUtc = Date.UTC(fromYear, fromMonth - 1, fromDay);
  const toUtc = Date.UTC(toYear, toMonth - 1, toDay);
  return Math.round((toUtc - fromUtc) / 86400000);
}
