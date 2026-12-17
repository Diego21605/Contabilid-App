import test from 'node:test';
import assert from 'node:assert/strict';
import { applyImpact, canonicalizeDebtFields, canonicalizeMovement, moneyCents, nextStatus, planLifecycle, readMovement, readStatus, signedImpact } from '../src/domain/movementLifecycle.ts';

test('encrypted payload after decryption supports bilingual aliases and legacy default', () => {
  assert.deepEqual(readMovement({ monto: 10.25, amount: 10.25, tipo: 'egreso', type: 'expense', accountId: 'a', cuentaId: 'a' }),
    { amount: 1025, type: 'expense', accountId: 'a', status: 'conciliado' });
  assert.equal(readMovement({ amount: 10, type: 'income', cuentaId: 'a', estadoConciliacion: 'pendiente' }).status, 'pendiente');
});
test('canonical movement fields remove aliases and retain separate date semantics', () => {
  const record = canonicalizeMovement({
    monto: 10.25, amount: 10.25, tipo: 'egreso', type: 'expense',
    categoria: 'Hogar', category: 'Hogar', descripcion: 'Arriendo', description: 'Arriendo',
    accountId: 'a', cuentaId: 'a', fecha: '2026-12-01',
    date: '2026-12-01T14:00:00.000Z', fechaCreacion: '2026-12-02T08:00:00.000Z',
    reconciliationStatus: 'conciliado', estadoConciliacion: 'conciliado'
  });
  assert.equal(record.monto, 10.25);
  assert.equal(record.tipo, 'egreso');
  assert.equal(record.categoria, 'Hogar');
  assert.equal(record.descripcion, 'Arriendo');
  assert.equal(record.accountId, 'a');
  assert.equal(record.fecha, '2026-12-01');
  assert.equal(record.date, '2026-12-01T14:00:00.000Z');
  assert.equal(record.fechaCreacion, '2026-12-02T08:00:00.000Z');
  assert.equal(record.schemaVersion, 2);
  for (const alias of ['amount', 'type', 'category', 'description', 'cuentaId', 'estadoConciliacion']) {
    assert.equal(alias in record, false);
  }
  assert.throws(() => canonicalizeMovement({ monto: 1, amount: 2, tipo: 'egreso' }));
});

test('invalid/conflicting amount, type, account and status fail closed', () => {
  const valid = { accountId: 'a', monto: 10, tipo: 'ingreso' };
  for (const bad of [{ amount: 11 }, { type: 'expense' }, { cuentaId: 'b' }, { reconciliationStatus: 'invalid' }, { monto: Infinity }, { monto: 0 }, { accountId: 'a/b' }]) {
    assert.throws(() => readMovement({ ...valid, ...bad }));
  }
  assert.throws(() => readStatus({ reconciliationStatus: 'pendiente', estadoConciliacion: 'anulado' }));
  assert.throws(() => moneyCents(1.001, 'Monto'));
});
test('canonical debt fields merge principal aliases and retain opening payment', () => {
  const debt = canonicalizeDebtFields({ originalDebt: 120, originalDebtAmount: 120, initialPaid: 10, paidAmount: 30 });
  assert.equal(debt.originalDebt, 120);
  assert.equal('originalDebtAmount' in debt, false);
  assert.equal(debt.initialPaid, 10);
  assert.equal(debt.paidAmount, 30);
  assert.equal(debt.schemaVersion, 2);
  assert.throws(() => canonicalizeDebtFields({ originalDebt: 120, originalDebtAmount: 121 }));
});

test('state transitions preserve balance for reconciliation, reverse once and reactivate once', () => {
  assert.equal(nextStatus('pendiente'), 'conciliado');
  const reconcile = { kind: 'transition', expected: 'pendiente', target: 'conciliado' } as const;
  const annul = { kind: 'transition', expected: 'conciliado', target: 'anulado' } as const;
  const reactivate = { kind: 'transition', expected: 'anulado', target: 'pendiente' } as const;
  assert.equal(planLifecycle('pendiente', reconcile).factor, 0);
  assert.equal(planLifecycle('conciliado', annul).factor, -1);
  assert.equal(planLifecycle('anulado', annul).changed, false);
  assert.equal(planLifecycle('anulado', reactivate).factor, 1);
  assert.equal(planLifecycle('pendiente', reactivate).changed, false);
  assert.throws(() => planLifecycle('pendiente', annul));
  assert.throws(() => planLifecycle('conciliado', { kind: 'transition', expected: 'conciliado', target: 'pendiente' }));
});
test('deletion reverses active movement, never reverses an annulled movement', () => {
  const action = { kind: 'delete' } as const;
  assert.equal(planLifecycle('conciliado', action).factor, -1);
  assert.equal(planLifecycle('pendiente', action).factor, -1);
  assert.equal(planLifecycle('anulado', action).factor, 0);
});
test('asset income and expense reverse exactly in cents, including overdraft', () => {
  const income = signedImpact(1025, 'income', 'credito');
  const expense = signedImpact(1025, 'expense', 'credito');
  assert.equal(applyImpact(11025, null, income, -1).saldo, 100);
  assert.equal(applyImpact(8975, null, expense, -1).saldo, 100);
  assert.equal(applyImpact(100, null, expense, 1).saldo, -9.25);
});
test('loan charge and payment exactly restore principal and paid amount', () => {
  const charge = signedImpact(2000, 'expense', 'deuda', true);
  const payment = signedImpact(3000, 'income', 'deuda', true);
  assert.deepEqual(applyImpact(10000, 12000, charge, 1), { saldo: 120, originalDebt: 140, originalDebtAmount: 140, paidAmount: 20 });
  assert.deepEqual(applyImpact(12000, 14000, charge, -1), { saldo: 100, originalDebt: 120, originalDebtAmount: 120, paidAmount: 20 });
  assert.deepEqual(applyImpact(10000, 12000, payment, 1), { saldo: 70, originalDebt: 120, originalDebtAmount: 120, paidAmount: 50 });
  assert.deepEqual(applyImpact(7000, 12000, payment, -1), { saldo: 100, originalDebt: 120, originalDebtAmount: 120, paidAmount: 20 });
});
test('debt cannot become negative, exceed card limit or have negative paid amount', () => {
  assert.throws(() => applyImpact(100, null, signedImpact(200, 'income', 'deuda'), 1));
  assert.throws(() => applyImpact(900, null, signedImpact(200, 'expense', 'deuda'), 1, 1000));
  assert.throws(() => applyImpact(900, 1000, signedImpact(200, 'income', 'deuda', true), -1));
});
