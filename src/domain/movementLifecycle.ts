export type MovementStatus = 'pendiente' | 'conciliado' | 'anulado';
export type MovementAction = { kind: 'delete' } | { kind: 'transition'; expected: MovementStatus; target: MovementStatus };
export type MovementRecord = Record<string, unknown>;
export type AccountImpact = { balance: number; original: number; accountType: 'credito' | 'deuda'; loan: boolean };

export function moneyCents(value: unknown, label: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(label + ': monto inválido.');
  const result = Math.round(value * 100);
  if (!Number.isSafeInteger(result) || Math.abs(value * 100 - result) > 0.0001) throw new Error(label + ': monto inválido.');
  return result;
}

export function statusOf(value: unknown): MovementStatus {
  if (value === undefined || value === null) return 'conciliado';
  if (value === 'pendiente' || value === 'conciliado' || value === 'anulado') return value;
  throw new Error('Estado de conciliación desconocido.');
}

export function readStatus(movement: MovementRecord): MovementStatus {
  const a = movement.reconciliationStatus;
  const b = movement.estadoConciliacion;
  if (a != null && b != null && a !== b) throw new Error('Estados de conciliación inconsistentes.');
  return statusOf(a ?? b);
}

export function nextStatus(status: MovementStatus): MovementStatus {
  return status === 'pendiente' ? 'conciliado' : status === 'conciliado' ? 'anulado' : 'pendiente';
}

// A repeated request for the same target is a no-op, never a new toggle.
export function planLifecycle(current: MovementStatus, action: MovementAction) {
  if (action.kind === 'delete') return { changed: true, factor: current === 'anulado' ? 0 : -1, target: null } as const;
  if (nextStatus(action.expected) !== action.target) throw new Error('Transición no permitida.');
  if (current === action.target) return { changed: false, factor: 0, target: current } as const;
  if (current !== action.expected) throw new Error('El movimiento cambió. Actualiza la vista e inténtalo de nuevo.');
  return { changed: true, factor: action.target === 'anulado' ? -1 : current === 'anulado' ? 1 : 0, target: action.target } as const;
}

export function validateId(value: unknown, label: string): string {
  if (typeof value !== 'string' || !value.trim() || value.includes('/') || value === '.' || value === '..') throw new Error(label + ' inválido.');
  return value;
}

export function readMovement(movement: MovementRecord) {
  const accountId = validateId(movement.accountId ?? movement.cuentaId, 'Cuenta asociada');
  if (movement.accountId != null && movement.cuentaId != null && movement.accountId !== movement.cuentaId) throw new Error('Cuentas asociadas inconsistentes.');
  const amount = moneyCents(movement.monto ?? movement.amount, 'Movimiento');
  if (amount <= 0 || (movement.monto != null && movement.amount != null && moneyCents(movement.amount, 'Movimiento') !== amount)) throw new Error('Monto del movimiento inconsistente.');
  const normalize = (type: unknown) => {
    if (type === 'ingreso' || type === 'income') return 'income' as const;
    if (type === 'egreso' || type === 'expense') return 'expense' as const;
    throw new Error('Tipo de movimiento no reversible automáticamente.');
  };
  const type = normalize(movement.tipo ?? movement.type);
  if (movement.tipo != null && movement.type != null && normalize(movement.type) !== type) throw new Error('Tipos de movimiento inconsistentes.');
  return { accountId, amount, type, status: readStatus(movement) };
}

/**
 * Stores one canonical set of movement fields while leaving legacy aliases
 * available to readMovement and the UI adapter on historical documents.
 * `fecha` (business date), `date` (event timestamp), and `fechaCreacion`
 * (record creation time) are intentionally kept separate.
 */
export function canonicalizeMovement(movement: MovementRecord): MovementRecord {
  const canonical: MovementRecord = { ...movement };
  const amount = movement.monto ?? movement.amount;
  if (movement.monto != null && movement.amount != null &&
      moneyCents(movement.monto, 'Movimiento') !== moneyCents(movement.amount, 'Movimiento')) {
    throw new Error('Monto del movimiento inconsistente.');
  }
  if (amount != null) canonical.monto = moneyCents(amount, 'Movimiento') / 100;

  const normalizeType = (value: unknown): 'ingreso' | 'egreso' | 'apertura' => {
    if (value === 'ingreso' || value === 'income') return 'ingreso';
    if (value === 'egreso' || value === 'expense') return 'egreso';
    if (value === 'apertura' || value === 'opening') return 'apertura';
    throw new Error('Tipo de movimiento no reversible automáticamente.');
  };
  const rawType = movement.tipo ?? movement.type;
  if (movement.tipo != null && movement.type != null &&
      normalizeType(movement.tipo) !== normalizeType(movement.type)) {
    throw new Error('Tipos de movimiento inconsistentes.');
  }
  if (rawType != null) canonical.tipo = normalizeType(rawType);

  const copyAlias = (canonicalKey: string, legacyKey: string, label: string) => {
    const preferred = movement[canonicalKey];
    const legacy = movement[legacyKey];
    if (preferred != null && legacy != null && preferred !== legacy) {
      throw new Error(label + ' inconsistente.');
    }
    const value = preferred ?? legacy;
    if (value != null) canonical[canonicalKey] = value;
    delete canonical[legacyKey];
  };
  copyAlias('categoria', 'category', 'Categoría');
  copyAlias('descripcion', 'description', 'Descripción');
  copyAlias('accountId', 'cuentaId', 'Cuenta asociada');

  if (movement.reconciliationStatus != null && movement.estadoConciliacion != null &&
      movement.reconciliationStatus !== movement.estadoConciliacion) {
    throw new Error('Estados de conciliación inconsistentes.');
  }
  const status = movement.reconciliationStatus ?? movement.estadoConciliacion;
  if (status != null) canonical.reconciliationStatus = statusOf(status);
  delete canonical.amount;
  delete canonical.type;
  delete canonical.estadoConciliacion;
  canonical.schemaVersion = 2;
  return canonical;
}

/**
 * Normalizes the duplicated original-principal property used by account and
 * debt documents. initialPaid is intentionally retained because it records
 * the opening value while paidAmount changes as payments are applied.
 */
export function canonicalizeDebtFields(fields: Record<string, unknown>): Record<string, unknown> {
  const canonical = { ...fields };
  const principal = fields.originalDebt ?? fields.originalDebtAmount;
  if (fields.originalDebt != null && fields.originalDebtAmount != null &&
      moneyCents(fields.originalDebt, 'Deuda original') !== moneyCents(fields.originalDebtAmount, 'Deuda original')) {
    throw new Error('Deuda original inconsistente.');
  }
  if (principal != null) canonical.originalDebt = moneyCents(principal, 'Deuda original') / 100;
  delete canonical.originalDebtAmount;
  canonical.schemaVersion = 2;
  return canonical;
}

export function signedImpact(amount: number, type: 'income' | 'expense', accountType: 'credito' | 'deuda', loan = false): AccountImpact {
  const sign = type === 'income' ? 1 : -1;
  return { balance: accountType === 'credito' ? sign * amount : -sign * amount, original: loan && type === 'expense' ? amount : 0, accountType, loan };
}

export function applyImpact(balance: number, original: number | null, impact: AccountImpact, factor: number, creditLimit?: number) {
  const next = balance + impact.balance * factor;
  if (!Number.isSafeInteger(next) || (impact.accountType === 'deuda' && next < 0) ||
    (creditLimit !== undefined && next > creditLimit)) throw new Error('La operación dejaría un saldo inválido; requiere conciliación.');
  if (!impact.loan) return { saldo: next / 100 };
  if (original === null || original < balance) throw new Error('Deuda original inconsistente.');
  const nextOriginal = original + impact.original * factor;
  if (!Number.isSafeInteger(nextOriginal) || nextOriginal < next) throw new Error('La operación dejaría una deuda inconsistente.');
  return { saldo: next / 100, originalDebt: nextOriginal / 100, originalDebtAmount: nextOriginal / 100, paidAmount: (nextOriginal - next) / 100 };
}
