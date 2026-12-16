import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateFinancialSummary } from '../src/utils/financialDomain';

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
