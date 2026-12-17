import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFinancialSummary, getCreditCardMetrics, getLoanMetrics, isCreditCardAccount, isLoanAccount, validateCreditCardCreation, validateLoanCreation } from '../src/utils/financialDomain';

test('negative asset account balances reduce net worth', () => {
  const summary = calculateFinancialSummary([{ id: 'checking', tipo: 'credito', saldo: -200_000 }]);

  assert.equal(summary.totalActivos, 0);
  assert.equal(summary.totalPasivos, 200_000);
  assert.equal(summary.patrimonioNeto, -200_000);
  assert.equal(summary.totalAssets, 0);
  assert.equal(summary.totalLiabilities, 200_000);
  assert.equal(summary.netWorth, -200_000);
});

test('mixed account signs and linked debts are reflected once', () => {
  const summary = calculateFinancialSummary(
    [
      { id: 'savings', tipo: 'credito', saldo: 1_000_000 },
      { id: 'checking', tipo: 'credito', saldo: -200_000 },
      { id: 'card', isCreditCard: true, saldo: 300_000, debtId: 'card-debt' },
      { id: 'loan', tipo: 'deuda', saldo: 100_000 }
    ],
    [
      { id: 'card-debt', balance: 300_000 },
      { id: 'loan-debt', accountId: 'loan', balance: 100_000 },
      { id: 'external-debt', balance: 150_000 }
    ]
  );

  assert.equal(summary.totalActivos, 1_000_000);
  assert.equal(summary.totalPasivos, 750_000);
  assert.equal(summary.patrimonioNeto, 250_000);
});

test('creation rejects non-finite amounts in either position', () => {
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.equal(validateCreditCardCreation(value, 0).valid, false);
    assert.equal(validateCreditCardCreation(100, value).valid, false);
    assert.equal(validateLoanCreation(value, 0).valid, false);
    assert.equal(validateLoanCreation(100, value).valid, false);
  }
  assert.deepEqual(validateCreditCardCreation(100, 25), { valid: true, availableCredit: 75 });
  assert.deepEqual(validateLoanCreation(100, 25), { valid: true, outstandingBalance: 75 });
});

test('account classification and metrics retain legacy debt aliases', () => {
  const card = { tipo: 'deuda', subtipo: 'tarjeta_credito', saldo: 25, creditLimit: 100 };
  const loan = { tipo: 'deuda', saldo: 75, originalDebt: 100 };
  assert.equal(isCreditCardAccount(card), true);
  assert.equal(isLoanAccount(card), false);
  assert.equal(isLoanAccount(loan), true);
  assert.deepEqual(getCreditCardMetrics(card), { creditLimit: 100, usedCredit: 25, availableCredit: 75, usedPercentage: 25 });
  assert.deepEqual(getLoanMetrics(loan), { originalDebt: 100, paidAmount: 25, outstandingBalance: 75, paidPercentage: 25 });
  assert.equal(isCreditCardAccount(null), false);
});

test('unidentified debts are not treated as linked by missing IDs', () => {
  const summary = calculateFinancialSummary([{ saldo: 100 }], [{ balance: 25 }]);
  assert.equal(summary.totalActivos, 100);
  assert.equal(summary.totalPasivos, 25);
});
