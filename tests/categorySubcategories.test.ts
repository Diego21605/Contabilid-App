import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SUBCATEGORIES, getSubcategoriesForCategory } from '../src/domain/categorySubcategories';

test('subcategory resolution prioritizes exact and normalized custom-map keys', () => {
  const custom = {
    '🍔 Alimentación': ['Custom icon'],
    Alimentación: ['Custom plain']
  };
  assert.deepEqual(getSubcategoriesForCategory('🍔 Alimentación', custom), ['Custom icon']);
  assert.deepEqual(getSubcategoriesForCategory('🍔 Alimentación', { Alimentación: ['Custom plain'] }), ['Custom plain']);
});

test('Firestore category subcategories take precedence over built-in defaults', () => {
  const categories = [{ name: 'Alimentación', subcategories: ['Firestore option'] }];
  assert.deepEqual(getSubcategoriesForCategory('🍔 Alimentación', {}, categories), ['Firestore option']);
});

test('built-in subcategories resolve by exact and icon-stripped names', () => {
  assert.deepEqual(getSubcategoriesForCategory('🍔 Alimentación'), DEFAULT_SUBCATEGORIES['🍔 Alimentación']);
  assert.deepEqual(getSubcategoriesForCategory('🍔 Supermercado'), DEFAULT_SUBCATEGORIES.Supermercado);
});

test('fallback handles food labels and unknown or empty categories', () => {
  assert.deepEqual(getSubcategoriesForCategory('Alimentación especial'), ['Restaurantes', 'Mercado / Supermercado', 'Café', 'Domicilios']);
  assert.deepEqual(getSubcategoriesForCategory('Categoría desconocida'), []);
  assert.deepEqual(getSubcategoriesForCategory(''), []);
});

test('empty Firestore subcategory lists do not override defaults', () => {
  assert.deepEqual(getSubcategoriesForCategory('Alimentación', {}, [{ name: 'Alimentación', subcategories: [] }]), DEFAULT_SUBCATEGORIES.Alimentación);
});
