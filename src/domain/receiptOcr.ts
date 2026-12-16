export const MAX_RECEIPT_IMAGE_BYTES = 10 * 1024 * 1024;

const supportedReceiptImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

export function validateReceiptImage(type: string, size: number): string | null {
  if (!supportedReceiptImageTypes.has(type.toLowerCase())) {
    return 'Selecciona una imagen JPG, PNG o WebP.';
  }
  if (!Number.isFinite(size) || size <= 0) {
    return 'El archivo de imagen está vacío o no es válido.';
  }
  if (size > MAX_RECEIPT_IMAGE_BYTES) {
    return 'La imagen debe pesar 10 MB o menos.';
  }
  return null;
}
