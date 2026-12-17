/** Format a value as a whole-number amount using the app's Colombian locale mask. */
export const formatNumberMask = (value: string | number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  const clean = String(value).replace(/\D/g, '');
  if (!clean) return '';
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(parseFloat(clean));
};

/** Parse the digits from a masked value, preserving the existing separator behavior. */
export const parseNumberMask = (value: string | number | undefined | null): number => {
  if (value === undefined || value === null) return 0;
  const clean = String(value).replace(/\D/g, '');
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
};
