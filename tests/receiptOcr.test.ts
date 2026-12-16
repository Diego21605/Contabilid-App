import test from 'node:test';
import assert from 'node:assert/strict';
import { MAX_RECEIPT_IMAGE_BYTES, validateReceiptImage } from '../src/domain/receiptOcr';

test('receipt OCR accepts supported image formats within the size limit', () => {
  assert.equal(validateReceiptImage('image/jpeg', 1024), null);
  assert.equal(validateReceiptImage('image/png', MAX_RECEIPT_IMAGE_BYTES), null);
  assert.equal(validateReceiptImage('image/webp', 1024), null);
});

test('receipt OCR rejects unsupported, empty, and oversized files', () => {
  assert.match(validateReceiptImage('application/pdf', 1024) || '', /JPG, PNG o WebP/);
  assert.match(validateReceiptImage('image/png', 0) || '', /vacío/);
  assert.match(validateReceiptImage('image/jpeg', MAX_RECEIPT_IMAGE_BYTES + 1) || '', /10 MB/);
});

test('receipt OCR extracts only merchant, date, and total present in recognized text', async () => {
  const { parseReceiptText } = await import('../src/domain/receiptOcr');
  const parsed = parseReceiptText([
    'Tienda La 14',
    'NIT 900123456',
    'Fecha de emisión: 16/12/2026',
    'Subtotal $ 10.000',
    'IVA $ 1.900',
    'TOTAL A PAGAR $ 11.900',
  ].join('\\n'));

  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.place, 'Tienda La 14');
    assert.equal(parsed.data.date, '2026-12-16');
    assert.equal(parsed.data.value, 11900);
    assert.deepEqual(parsed.data.products, []);
    assert.match(parsed.data.rawText, /TOTAL A PAGAR/);
  }
});

test('receipt OCR rejects incomplete text instead of inventing missing financial fields', async () => {
  const { parseReceiptText } = await import('../src/domain/receiptOcr');
  const parsed = parseReceiptText('Tienda La 14\\nFecha: 16/12/2026\\nCompra de alimentos');

  assert.equal(parsed.success, false);
  if (!parsed.success) assert.match(parsed.error, /total/);
});

test('receipt OCR rejects invalid calendar dates and blank image text', async () => {
  const { parseReceiptText } = await import('../src/domain/receiptOcr');
  const invalidDate = parseReceiptText('Tienda La 14\\nFecha: 31/02/2026\\nTOTAL $ 10.000');
  const blankText = parseReceiptText('   ');

  assert.equal(invalidDate.success, false);
  if (!invalidDate.success) assert.match(invalidDate.error, /fecha/);
  assert.equal(blankText.success, false);
  if (!blankText.success) assert.match(blankText.error, /No se reconoció texto/);
});
