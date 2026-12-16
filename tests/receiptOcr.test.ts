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
