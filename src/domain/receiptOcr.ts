export const MAX_RECEIPT_IMAGE_BYTES = 10 * 1024 * 1024;

const supportedReceiptImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

export interface ReceiptOcrProduct {
  name: string;
  qty: number;
  price: number;
}

export interface ReceiptOcrResult {
  place: string;
  date: string;
  value: number;
  products: ReceiptOcrProduct[];
  rawText: string;
}

export type ReceiptOcrParseResult =
  | { success: true; data: ReceiptOcrResult }
  | { success: false; error: string };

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

function normalizeForMatching(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function parseReceiptDate(value: string): string | null {
  const dmy = value.match(/\b(\d{1,2})[/. -](\d{1,2})[/. -](\d{2,4})\b/);
  const ymd = value.match(/\b(\d{4})-(\d{1,2})-(\d{1,2})\b/);

  let year: number;
  let month: number;
  let day: number;

  if (ymd) {
    year = Number(ymd[1]);
    month = Number(ymd[2]);
    day = Number(ymd[3]);
  } else if (dmy) {
    day = Number(dmy[1]);
    month = Number(dmy[2]);
    year = Number(dmy[3]);
    if (year < 100) year += 2000;
  } else {
    return null;
  }

  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}

function parseReceiptAmount(value: string): number | null {
  let amount = value.replace(/[^\d.,]/g, '');
  if (!amount || !/\d/.test(amount)) return null;

  const lastComma = amount.lastIndexOf(',');
  const lastDot = amount.lastIndexOf('.');
  const decimalSeparator = Math.max(lastComma, lastDot);
  const decimalDigits = decimalSeparator >= 0 ? amount.length - decimalSeparator - 1 : 0;
  const hasDecimalPart = decimalDigits > 0 && decimalDigits <= 2;

  if (hasDecimalPart) {
    const decimal = amount[decimalSeparator];
    const integer = amount.slice(0, decimalSeparator).replace(/[.,]/g, '');
    const fraction = amount.slice(decimalSeparator + 1).replace(/[.,]/g, '');
    amount = `${integer}.${fraction}`;
    if (!decimal) return null;
  } else {
    amount = amount.replace(/[.,]/g, '');
  }

  const parsed = Number(amount);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function extractDate(lines: string[]): string | null {
  const dateLines = [
    ...lines.filter((line) => /fecha|date|emision|emitid/.test(normalizeForMatching(line))),
    ...lines,
  ];

  for (const line of dateLines) {
    const match = line.match(/\b(?:\d{1,2}[/. -]\d{1,2}[/. -]\d{2,4}|\d{4}-\d{1,2}-\d{1,2})\b/);
    if (!match) continue;
    const date = parseReceiptDate(match[0]);
    if (date) return date;
  }
  return null;
}

function extractTotal(lines: string[]): number | null {
  const candidates: Array<{ value: number; score: number; index: number }> = [];
  const amountPattern = /\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?/g;

  lines.forEach((line, index) => {
    const normalized = normalizeForMatching(line);
    if (/sub\s*total|subtotal|total\s*(?:impuestos|iva|descuento)/.test(normalized)) return;

    let score = 0;
    if (/\btotal\s+a\s+pagar\b|\bvalor\s+a\s+pagar\b/.test(normalized)) score = 5;
    else if (/\bgran\s+total\b|\bimporte\s+total\b/.test(normalized)) score = 4;
    else if (/\btotal\s+(?:factura|compra|venta)\b/.test(normalized)) score = 4;
    else if (/\btotal\b/.test(normalized)) score = 3;
    if (!score) return;

    const amounts = [...line.matchAll(amountPattern)]
      .map((match) => parseReceiptAmount(match[0]))
      .filter((amount): amount is number => amount !== null);
    const value = amounts.at(-1);
    if (value !== undefined) candidates.push({ value, score, index });
  });

  candidates.sort((a, b) => b.score - a.score || b.index - a.index);
  return candidates[0]?.value ?? null;
}

function extractMerchant(lines: string[]): string | null {
  const ignoredLine = /^(?:factura|recibo|ticket|comprobante|nit\b|n\.i\.t\b|fecha\b|date\b|cliente\b|cajero\b|telefono\b|dirección\b|direccion\b|resolucion\b|regimen\b)/i;
  return lines.find((line) => {
    const normalized = normalizeForMatching(line);
    return (
      line.length >= 3 &&
      line.length <= 120 &&
      !ignoredLine.test(normalized) &&
      !/\b(?:total|subtotal|iva|impuesto|cambio|efectivo|tarjeta|credito|debito)\b/.test(normalized) &&
      !/^\d[\d\s.,/-]*$/.test(line)
    );
  })?.slice(0, 120) ?? null;
}

/**
 * Parse only values that have a visible receipt source. Missing or invalid fields
 * produce an error so the caller cannot register guessed financial data.
 */
export function parseReceiptText(text: string): ReceiptOcrParseResult {
  const normalizedText = text.replace(/\r/g, '').trim();
  if (!normalizedText) {
    return { success: false, error: 'No se reconoció texto en el recibo. Prueba con una foto más nítida.' };
  }

  const lines = normalizedText.split('\n').map((line) => line.trim().replace(/\s+/g, ' ')).filter(Boolean);
  const place = extractMerchant(lines);
  const date = extractDate(lines);
  const value = extractTotal(lines);

  const missing: string[] = [];
  if (!place) missing.push('comercio');
  if (!date) missing.push('fecha');
  if (value === null) missing.push('total');

  if (missing.length) {
    return {
      success: false,
      error: `No se pudo identificar con certeza ${missing.join(', ')}. No se generaron datos ni se registró el recibo.`,
    };
  }

  return {
    success: true,
    data: {
      place: place!,
      date: date!,
      value: value!,
      products: [],
      rawText: normalizedText.slice(0, 12000),
    },
  };
}

/**
 * The OCR engine and Spanish language data run in the browser. The receipt image
 * is passed only to the local worker; it is never uploaded to an OCR service.
 */
export async function extractReceipt(
  file: File,
  onProgress?: (progress: number) => void,
): Promise<ReceiptOcrParseResult> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('spa', 1, {
    logger: (message) => {
      if (message.status === 'recognizing text' && Number.isFinite(message.progress)) {
        onProgress?.(message.progress);
      }
    },
  });

  try {
    const { data } = await worker.recognize(file);
    return parseReceiptText(data.text);
  } finally {
    await worker.terminate();
  }
}
