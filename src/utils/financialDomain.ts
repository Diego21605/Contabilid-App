/**
 * Domain Service for Financial Accounts (Credit Cards, Loans/Debts, Assets & Net Worth)
 * Contabilidapp Domain Business Rules & Calculations
 */

export interface AccountData {
  id?: string;
  nombre?: string;
  alias?: string;
  debtId?: string;
  tipo?: 'credito' | 'deuda' | string;
  subtipo?: 'disponible' | 'ahorros' | 'tarjeta_credito' | 'deudas' | string;
  saldo: number;
  creditLimit?: number;
  initialDebt?: number;
  originalDebtAmount?: number;
  originalDebt?: number;
  paidAmount?: number;
  initialPaid?: number;
  isCreditCard?: boolean;
  icono?: string;
}

/** Debt fields used by the financial summary, including historical aliases. */
export interface DebtData {
  id?: string;
  accountId?: string;
  balance?: number;
  remainingAmount?: number;
  saldoPendiente?: number;
}

export interface CreditCardMetrics {
  creditLimit: number;
  usedCredit: number; // current debt
  availableCredit: number;
  usedPercentage: number;
}

export interface LoanMetrics {
  originalDebt: number;
  paidAmount: number;
  outstandingBalance: number;
  paidPercentage: number;
}

/**
 * Determines whether an account is a Credit Card.
 */
export const isCreditCardAccount = (account: Partial<AccountData> | null | undefined): boolean => {
  if (!account) return false;
  return (
    account.isCreditCard === true ||
    account.subtipo === 'tarjeta_credito' ||
    (account.creditLimit !== undefined && Number(account.creditLimit) > 0) ||
    (account.tipo === 'deuda' && account.icono === 'credit-card') ||
    (account.tipo === 'deuda' && (account.nombre || '').toLowerCase().includes('tarjeta'))
  );
};

/**
 * Determines whether an account is a Loan or Debt account.
 */
export const isLoanAccount = (account: Partial<AccountData> | null | undefined): boolean => {
  if (!account) return false;
  if (isCreditCardAccount(account)) return false;
  return (
    account.tipo === 'deuda' ||
    account.subtipo === 'deudas' ||
    account.originalDebtAmount !== undefined ||
    account.originalDebt !== undefined
  );
};

/**
 * Calculates metrics for a Credit Card account:
 * - creditLimit (Cupo Total)
 * - usedCredit (Deuda Actual)
 * - availableCredit = creditLimit - usedCredit (Cupo Disponible)
 * - usedPercentage = (usedCredit / creditLimit) * 100
 */
export const getCreditCardMetrics = (account: Partial<AccountData> | null | undefined): CreditCardMetrics => {
  const creditLimit = Math.max(0, Number(account?.creditLimit || 0));
  const usedCredit = Math.max(0, Number(account?.saldo || 0));
  const availableCredit = Math.max(0, creditLimit - usedCredit);
  const usedPercentage = creditLimit > 0 ? Math.min(100, Math.round((usedCredit / creditLimit) * 100)) : 0;
  
  return {
    creditLimit,
    usedCredit,
    availableCredit,
    usedPercentage
  };
};

/**
 * Calculates metrics for a Loan / Debt account:
 * - originalDebt (Valor total original)
 * - paidAmount (Valor pagado acumulado)
 * - outstandingBalance = originalDebt - paidAmount (Saldo pendiente)
 * - paidPercentage = (paidAmount / originalDebt) * 100
 */
export const getLoanMetrics = (account: Partial<AccountData> | null | undefined): LoanMetrics => {
  const outstandingBalance = Math.max(0, Number(account?.saldo || 0));
  let originalDebt = Number(account?.originalDebtAmount || account?.originalDebt || 0);
  let paidAmount = Number(account?.paidAmount || account?.initialPaid || 0);

  if (originalDebt <= 0) {
    originalDebt = outstandingBalance + paidAmount;
  }
  if (originalDebt < outstandingBalance) {
    originalDebt = outstandingBalance;
  }
  if (paidAmount === 0 && originalDebt > outstandingBalance) {
    paidAmount = originalDebt - outstandingBalance;
  }

  const paidPercentage = originalDebt > 0 ? Math.min(100, Math.max(0, Math.round((paidAmount / originalDebt) * 100))) : 0;

  return {
    originalDebt,
    paidAmount,
    outstandingBalance,
    paidPercentage
  };
};

/**
 * Validates creation parameters for a Credit Card
 */
export const validateCreditCardCreation = (
  creditLimit: number,
  initialDebt: number = 0
): { valid: boolean; error?: string; availableCredit?: number } => {
  if (!Number.isFinite(creditLimit) || !Number.isFinite(initialDebt)) {
    return { valid: false, error: 'El cupo y la deuda deben ser números finitos.' };
  }
  if (creditLimit <= 0) {
    return { valid: false, error: 'El cupo total debe ser mayor que cero.' };
  }
  if (initialDebt < 0) {
    return { valid: false, error: 'La deuda actual no puede ser negativa.' };
  }
  if (initialDebt > creditLimit) {
    return { valid: false, error: 'La deuda actual no puede superar el cupo total.' };
  }
  const availableCredit = creditLimit - initialDebt;
  return { valid: true, availableCredit };
};

/**
 * Validates creation parameters for a Loan / Debt
 */
export const validateLoanCreation = (
  originalDebtAmount: number,
  paidAmount: number = 0
): { valid: boolean; error?: string; outstandingBalance?: number } => {
  if (!Number.isFinite(originalDebtAmount) || !Number.isFinite(paidAmount)) {
    return { valid: false, error: 'El valor de la deuda y el pago deben ser números finitos.' };
  }
  if (originalDebtAmount <= 0) {
    return { valid: false, error: 'El valor total de la deuda debe ser mayor que cero.' };
  }
  if (paidAmount < 0) {
    return { valid: false, error: 'El valor pagado no puede ser negativo.' };
  }
  if (paidAmount > originalDebtAmount) {
    return { valid: false, error: 'El valor pagado no puede superar el valor total de la deuda.' };
  }
  const outstandingBalance = originalDebtAmount - paidAmount;
  return { valid: true, outstandingBalance };
};

/**
 * Calculates updated balance for a Credit Card movement
 */
export const calculateCreditCardMovement = (
  currentDebt: number,
  creditLimit: number,
  amount: number,
  movementType: 'expense' | 'income' | 'egreso' | 'ingreso'
): { valid: boolean; newDebt: number; newAvailable: number; error?: string } => {
  const isExpense = movementType === 'expense' || movementType === 'egreso';

  if (isExpense) {
    const newDebt = currentDebt + amount;
    if (newDebt > creditLimit) {
      return {
        valid: false,
        newDebt: currentDebt,
        newAvailable: creditLimit - currentDebt,
        error: `La compra excede el cupo disponible ($${(creditLimit - currentDebt).toLocaleString('es-CO')} disponible).`
      };
    }
    return {
      valid: true,
      newDebt,
      newAvailable: creditLimit - newDebt
    };
  } else {
    if (amount > currentDebt) {
      return {
        valid: false,
        newDebt: currentDebt,
        newAvailable: creditLimit - currentDebt,
        error: `El pago ($${amount.toLocaleString('es-CO')}) excede la deuda actual ($${currentDebt.toLocaleString('es-CO')}).`
      };
    }
    const newDebt = Math.max(0, currentDebt - amount);
    return {
      valid: true,
      newDebt,
      newAvailable: creditLimit - newDebt
    };
  }
};

/**
 * Calculates updated balance for a Loan / Debt movement
 */
export const calculateLoanMovement = (
  originalDebt: number,
  paidAmount: number,
  outstandingBalance: number,
  amount: number,
  movementType: 'payment' | 'charge' | 'income' | 'expense' | 'ingreso' | 'egreso'
): { valid: boolean; newPaidAmount: number; newOutstandingBalance: number; newOriginalDebt: number; error?: string } => {
  const isPayment = movementType === 'payment' || movementType === 'income' || movementType === 'ingreso';

  if (isPayment) {
    if (amount > outstandingBalance) {
      return {
        valid: false,
        newPaidAmount: paidAmount,
        newOutstandingBalance: outstandingBalance,
        newOriginalDebt: originalDebt,
        error: `El abono ($${amount.toLocaleString('es-CO')}) no puede superar el saldo pendiente ($${outstandingBalance.toLocaleString('es-CO')}).`
      };
    }
    const newPaidAmount = paidAmount + amount;
    const newOutstandingBalance = Math.max(0, outstandingBalance - amount);
    return {
      valid: true,
      newPaidAmount,
      newOutstandingBalance,
      newOriginalDebt: originalDebt
    };
  } else {
    // Cargo, Interés, Mora o Ajuste
    const newOutstandingBalance = outstandingBalance + amount;
    const newOriginalDebt = originalDebt + amount;
    return {
      valid: true,
      newPaidAmount: paidAmount,
      newOutstandingBalance,
      newOriginalDebt
    };
  }
};

/**
 * Calculates Consolidated Financial Summary & Net Worth (Patrimonio Neto)
 * Activos: Cash, Savings, Checking, Investments (positive liquid balances)
 * Pasivos: Credit Card current debts + Loan outstanding balances
 * Patrimonio Neto = Activos - Pasivos
 */
export const calculateFinancialSummary = (accounts: AccountData[], debts?: DebtData[]) => {
  let totalActivos = 0;
  let totalPasivos = 0;

  (accounts || []).forEach(acc => {
    if (isCreditCardAccount(acc)) {
      totalPasivos += Math.max(0, Number(acc.saldo || 0));
    } else if (isLoanAccount(acc)) {
      totalPasivos += Math.max(0, Number(acc.saldo || 0));
    } else {
      // Negative balances on asset accounts are overdrafts, so count them as liabilities.
      const balance = Number(acc.saldo || 0);
      if (balance < 0) {
        totalPasivos += Math.abs(balance);
      } else {
        totalActivos += balance;
      }
    }
  });

  // If separate debts array is provided and account not already counted
  if (debts && debts.length > 0) {
    debts.forEach(d => {
      const alreadyInAccounts = (accounts || []).some(a =>
        (Boolean(d.id) && a.debtId === d.id) || (Boolean(d.accountId) && a.id === d.accountId));
      if (!alreadyInAccounts) {
        totalPasivos += Math.max(0, Number(d.balance || d.remainingAmount || d.saldoPendiente || 0));
      }
    });
  }

  const patrimonioNeto = totalActivos - totalPasivos;

  return {
    totalActivos,
    totalPasivos,
    patrimonioNeto,
    totalAssets: totalActivos,
    totalLiabilities: totalPasivos,
    netWorth: patrimonioNeto
  };
};

/**
 * Self-Test suite verifying all mathematical calculation rules & constraints
 */
export const runFinancialDomainTests = (): { passed: boolean; results: string[] } => {
  const results: string[] = [];
  let passed = true;

  const assert = (condition: boolean, testName: string) => {
    if (condition) {
      results.push(`✅ PASS: ${testName}`);
    } else {
      results.push(`❌ FAIL: ${testName}`);
      passed = false;
    }
  };

  // Test 1: Credit card initial metrics
  const ccVal = validateCreditCardCreation(7000000, 5000000);
  assert(ccVal.valid && ccVal.availableCredit === 2000000, 'Credit Card Creation: $7M limit, $5M debt => $2M available');

  // Test 2: Credit card expense ($500.000)
  const ccMove1 = calculateCreditCardMovement(5000000, 7000000, 500000, 'expense');
  assert(ccMove1.valid && ccMove1.newDebt === 5500000 && ccMove1.newAvailable === 1500000, 'Credit Card Purchase $500k => $5.5M debt, $1.5M available');

  // Test 3: Credit card payment ($1.000.000)
  const ccMove2 = calculateCreditCardMovement(5500000, 7000000, 1000000, 'income');
  assert(ccMove2.valid && ccMove2.newDebt === 4500000 && ccMove2.newAvailable === 2500000, 'Credit Card Payment $1M => $4.5M debt, $2.5M available');

  // Test 4: Credit card overdraft validation
  const ccOverdraft = calculateCreditCardMovement(6800000, 7000000, 500000, 'expense');
  assert(!ccOverdraft.valid, 'Credit Card Overdraft prevented');

  // Test 5: Debt creation
  const debtVal = validateLoanCreation(10000000, 3000000);
  assert(debtVal.valid && debtVal.outstandingBalance === 7000000, 'Loan Creation: $10M total, $3M paid => $7M pending');

  // Test 6: Debt payment ($1.000.000)
  const loanMove1 = calculateLoanMovement(10000000, 3000000, 7000000, 1000000, 'payment');
  assert(loanMove1.valid && loanMove1.newPaidAmount === 4000000 && loanMove1.newOutstandingBalance === 6000000, 'Loan Payment $1M => $4M paid, $6M pending');

  // Test 7: Debt interest ($200.000)
  const loanMove2 = calculateLoanMovement(10000000, 4000000, 6000000, 200000, 'charge');
  assert(loanMove2.valid && loanMove2.newOutstandingBalance === 6200000, 'Loan Interest $200k => $6.2M pending');

  // Test 8: Excess payment validation
  const loanExcess = calculateLoanMovement(10000000, 4000000, 6000000, 7000000, 'payment');
  assert(!loanExcess.valid, 'Loan Excess payment prevented');

  // Test 9: Negative asset-account balances reduce net worth.
  const negativeBalanceSummary = calculateFinancialSummary([{ tipo: 'credito', saldo: -200000 }]);
  assert(
    negativeBalanceSummary.totalActivos === 0 &&
    negativeBalanceSummary.totalPasivos === 200000 &&
    negativeBalanceSummary.patrimonioNeto === -200000,
    'Negative account balance is counted as a liability'
  );

  return { passed, results };
};
