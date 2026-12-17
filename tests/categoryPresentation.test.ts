import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestCategoryColorAndEmoji } from '../src/domain/categoryPresentation';

test('income category suggestions preserve keyword priority and defaults', () => {
  assert.deepEqual(suggestCategoryColorAndEmoji('  SALARIO  ', 'income'), { color: '#10b981', emoji: '💰' });
  assert.deepEqual(suggestCategoryColorAndEmoji('Bolsa', 'income'), { color: '#8b5cf6', emoji: '📈' });
  assert.deepEqual(suggestCategoryColorAndEmoji('Venta tienda', 'income'), { color: '#22c55e', emoji: '🛍️' });
  assert.deepEqual(suggestCategoryColorAndEmoji('Otro ingreso', 'income'), { color: '#10b981', emoji: '💵' });
});

test('expense category suggestions preserve existing color and icon pairs', () => {
  assert.deepEqual(suggestCategoryColorAndEmoji('Restaurante', 'expense'), { color: '#f97316', emoji: '🍔' });
  assert.deepEqual(suggestCategoryColorAndEmoji('Gasolina', 'expense'), { color: '#06b6d4', emoji: '🚗' });
  assert.deepEqual(suggestCategoryColorAndEmoji('regalo', 'expense'), { color: '#f43f5e', emoji: '🛒' });
  assert.deepEqual(suggestCategoryColorAndEmoji('Otro gasto', 'expense'), { color: '#f43f5e', emoji: '📦' });
});
