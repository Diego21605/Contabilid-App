import test from 'node:test';
import assert from 'node:assert/strict';
import { formatNumberMask, parseNumberMask } from '../src/domain/numberMask';

const formatAmount = (value: number) =>
  new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(value);

test('number mask formats digits with the Colombian locale and removes other characters', () => {
  assert.equal(formatNumberMask('12,34.56'), formatAmount(123456));
  assert.equal(formatNumberMask(0), formatAmount(0));
  assert.equal(formatNumberMask('abc'), '');
});

test('number mask keeps empty values and parsing fallbacks', () => {
  assert.equal(formatNumberMask(null), '');
  assert.equal(formatNumberMask(undefined), '');
  assert.equal(formatNumberMask(''), '');
  assert.equal(parseNumberMask(null), 0);
  assert.equal(parseNumberMask(undefined), 0);
  assert.equal(parseNumberMask('abc'), 0);
});

test('number mask parser keeps digits and ignores separators and signs', () => {
  assert.equal(parseNumberMask('$ 1.234,50'), 123450);
  assert.equal(parseNumberMask('-42'), 42);
  assert.equal(parseNumberMask('0'), 0);
});
