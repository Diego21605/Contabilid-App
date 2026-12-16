type ActivityFields = {
  type?: unknown;
  tipo?: unknown;
  movementKind?: unknown;
  isOpening?: unknown;
  transferId?: unknown;
  paymentId?: unknown;
  category?: unknown;
  categoria?: unknown;
  description?: unknown;
  descripcion?: unknown;
  amount?: unknown;
  monto?: unknown;
  openingBalance?: unknown;
};

const normalizedType = (activity: ActivityFields) => activity.type ?? activity.tipo;

export function isOpeningMovement(activity: ActivityFields): boolean {
  if (activity.isOpening === true || activity.movementKind === 'opening' ||
      activity.type === 'opening' || activity.tipo === 'apertura') return true;
  return [activity.description, activity.descripcion].some(value =>
    typeof value === 'string' && /^Saldo (?:inicial|pendiente inicial)\b/i.test(value.trim()));
}

export function isInternalTransfer(activity: ActivityFields): boolean {
  if ((typeof activity.transferId === 'string' && activity.transferId.trim() !== '') ||
      activity.movementKind === 'transfer' || normalizedType(activity) === 'transfer') return true;
  return [activity.category, activity.categoria].some(value =>
    typeof value === 'string' && value.trim().toLowerCase() === 'transferencia');
}

function isDebtPayment(activity: ActivityFields): boolean {
  return (typeof activity.paymentId === 'string' && activity.paymentId.trim() !== '') || activity.movementKind === 'debt_payment';
}

function hasType(activity: ActivityFields, english: string, spanish: string): boolean {
  return normalizedType(activity) === english || normalizedType(activity) === spanish;
}

export function isFinancialIncome(activity: ActivityFields): boolean {
  return !isOpeningMovement(activity) && !isInternalTransfer(activity) && !isDebtPayment(activity) && hasType(activity, 'income', 'ingreso');
}

export function isFinancialExpense(activity: ActivityFields): boolean {
  return !isOpeningMovement(activity) && !isInternalTransfer(activity) && !isDebtPayment(activity) && hasType(activity, 'expense', 'egreso');
}

// Account-level cash flows keep transfer legs, but never count an opening as
// monthly income or spending.
export function isAccountIncome(activity: ActivityFields): boolean {
  return !isOpeningMovement(activity) && hasType(activity, 'income', 'ingreso');
}

export function isAccountExpense(activity: ActivityFields): boolean {
  return !isOpeningMovement(activity) && hasType(activity, 'expense', 'egreso');
}

export function activityAmount(activity: ActivityFields): number {
  const amount = typeof activity.amount === 'number' ? activity.amount : activity.monto;
  return typeof amount === 'number' && Number.isFinite(amount) ? amount : 0;
}

export function accountBalanceDelta(activity: ActivityFields, accountType: 'credito' | 'deuda'): number {
  if (isOpeningMovement(activity)) {
    return typeof activity.openingBalance === 'number' && Number.isFinite(activity.openingBalance)
      ? activity.openingBalance
      : activityAmount(activity);
  }
  if (hasType(activity, 'income', 'ingreso')) return accountType === 'credito' ? activityAmount(activity) : -activityAmount(activity);
  if (hasType(activity, 'expense', 'egreso')) return accountType === 'credito' ? -activityAmount(activity) : activityAmount(activity);
  return 0;
}

export function sumFinancialIncome(activities: ActivityFields[]): number {
  return activities.filter(isFinancialIncome).reduce((sum, activity) => sum + activityAmount(activity), 0);
}

export function sumFinancialExpense(activities: ActivityFields[]): number {
  return activities.filter(isFinancialExpense).reduce((sum, activity) => sum + activityAmount(activity), 0);
}
