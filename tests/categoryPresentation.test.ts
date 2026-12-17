import test from 'node:test';
import assert from 'node:assert/strict';
import { getCategoryDetails, isCategoryMatch, suggestCategoryColorAndEmoji } from '../src/domain/categoryPresentation';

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


test('category details preserve known-category styles and case-insensitive matching', () => {
  assert.deepEqual(getCategoryDetails('  TRANSPORTE  '), {
    emoji: '🚗',
    name: 'Transporte',
    color: 'from-blue-400 to-indigo-500',
    textCol: 'text-blue-400',
    bgCol: 'bg-blue-500/10 border-blue-500/20'
  });
});

test('category details preserve empty and unknown category fallbacks', () => {
  assert.deepEqual(getCategoryDetails(''), {
    emoji: '📦',
    name: 'Otros',
    color: 'from-slate-500 to-slate-600',
    textCol: 'text-slate-400',
    bgCol: 'bg-slate-500/10 border-slate-500/20'
  });
  assert.deepEqual(getCategoryDetails('Etiqueta nueva'), {
    emoji: '📦',
    name: 'Etiqueta nueva',
    color: 'from-slate-400 to-slate-600',
    textCol: 'text-slate-400',
    bgCol: 'bg-slate-500/10 border-slate-500/20'
  });
});

test('category details preserve generic emoji category names', () => {
  assert.deepEqual(getCategoryDetails('🎯 Meta'), {
    emoji: '🎯',
    name: 'Meta',
    color: 'from-indigo-400 to-blue-500',
    textCol: 'text-indigo-400',
    bgCol: 'bg-indigo-500/10 border-indigo-500/20'
  });
});

test('category matching treats equivalent aliases as the same budget category', () => {
  assert.equal(isCategoryMatch('Comida', '🍔 Alimentación'), true);
  assert.equal(isCategoryMatch('Transporte', 'Casa'), false);
});

test('category matching preserves case, whitespace, and fallback normalization', () => {
  assert.equal(isCategoryMatch(' etiqueta nueva ', 'ETIQUETA NUEVA'), true);
  assert.equal(isCategoryMatch('', 'Otros'), true);
});
