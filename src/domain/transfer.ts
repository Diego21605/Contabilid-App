import { isCreditCardAccount, isLoanAccount, type AccountData } from '../utils/financialDomain';

export type TransferAccount = AccountData & { debtId?: string };
export type AccountPatch = { saldo: number; paidAmount?: number; originalDebtAmount?: number; originalDebt?: number };

function cents(value: number, label: string): number {
  const rounded = Math.round(value * 100);
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isSafeInteger(rounded) ||
      Math.abs(value * 100 - rounded) > 0.0001) {
    throw new Error(label + ': valor monetario invalido.');
  }
  return rounded;
}

function apply(account: TransferAccount, amount: number, outgoing: boolean, allowOverdraft: boolean): AccountPatch {
  const balance = cents(account.saldo, 'Saldo');
  if (account.tipo !== 'deuda') {
    if (account.tipo !== 'credito') throw new Error('Tipo de cuenta no reconocido.');
    const next = balance + (outgoing ? -amount : amount);
    if (!Number.isSafeInteger(next)) throw new Error('Saldo fuera de rango.');
    if (outgoing && next < 0 && !allowOverdraft) throw new Error('Saldo insuficiente. Confirma el sobregiro antes de continuar.');
    return { saldo: next / 100 };
  }
  if (balance < 0) throw new Error('La deuda tiene un saldo legacy negativo; requiere conciliacion.');
  const next = balance + (outgoing ? amount : -amount);
  if (!Number.isSafeInteger(next) || next < 0) throw new Error('El abono supera la deuda pendiente o el saldo es invalido.');
  if (isCreditCardAccount(account)) {
    if (outgoing && next > cents(account.creditLimit ?? 0, 'Cupo')) throw new Error('La transferencia excede el cupo de la tarjeta.');
    return { saldo: next / 100 };
  }
  if (isLoanAccount(account)) {
    const original = cents(account.originalDebtAmount ?? account.originalDebt ?? (account.saldo + (account.paidAmount ?? account.initialPaid ?? 0)), 'Deuda original');
    if (original < balance) throw new Error('Deuda original inconsistente; requiere conciliacion.');
    const newOriginal = original + (outgoing ? amount : 0);
    if (!Number.isSafeInteger(newOriginal)) throw new Error('Deuda fuera de rango.');
    return { saldo: next / 100, originalDebtAmount: newOriginal / 100, originalDebt: newOriginal / 100, paidAmount: (newOriginal - next) / 100 };
  }
  throw new Error('Tipo de deuda no reconocido.');
}

export function planTransfer(source: TransferAccount, target: TransferAccount, amount: number, allowOverdraft = false) {
  if (!source.id || !target.id || source.id === target.id) throw new Error('Selecciona dos cuentas diferentes.');
  const value = cents(amount, 'Monto');
  if (value <= 0) throw new Error('El monto debe ser positivo.');
  if (source.debtId && source.debtId === target.debtId) throw new Error('Las cuentas comparten una deuda; requiere conciliacion.');
  return {
    source: apply(source, value, true, allowOverdraft),
    target: apply(target, value, false, false),
  };
}
