export type CategoryTransactionType = 'income' | 'expense';

export interface CategoryAppearance {
  color: string;
  emoji: string;
}

/** Suggest the existing color and icon pair for a category name and transaction type. */
export function suggestCategoryColorAndEmoji(name: string, type: CategoryTransactionType): CategoryAppearance {
  const clean = name.toLowerCase().trim();

  if (type === 'income') {
    if (clean.includes('sueldo') || clean.includes('nómina') || clean.includes('salario')) return { color: '#10b981', emoji: '💰' };
    if (clean.includes('invers') || clean.includes('cripto') || clean.includes('bolsa')) return { color: '#8b5cf6', emoji: '📈' };
    if (clean.includes('venta') || clean.includes('tienda') || clean.includes('comisión')) return { color: '#22c55e', emoji: '🛍️' };
    if (clean.includes('freelance') || clean.includes('desarrollo') || clean.includes('consult')) return { color: '#06b6d4', emoji: '💻' };
    return { color: '#10b981', emoji: '💵' };
  }

  if (clean.includes('comida') || clean.includes('aliment') || clean.includes('restaurante') || clean.includes('mercado') || clean.includes('café') || clean.includes('domicilio') || clean.includes('supermercado')) return { color: '#f97316', emoji: '🍔' };
  if (clean.includes('transporte') || clean.includes('gasolina') || clean.includes('carro') || clean.includes('auto') || clean.includes('taxi') || clean.includes('uber')) return { color: '#06b6d4', emoji: '🚗' };
  if (clean.includes('hogar') || clean.includes('arriendo') || clean.includes('casa') || clean.includes('servicio')) return { color: '#6366f1', emoji: '🏠' };
  if (clean.includes('entretenimiento') || clean.includes('cine') || clean.includes('juego') || clean.includes('fiesta') || clean.includes('streaming')) return { color: '#ec4899', emoji: '🎬' };
  if (clean.includes('compra') || clean.includes('ropa') || clean.includes('tecnología') || clean.includes('regalo')) return { color: '#f43f5e', emoji: '🛒' };
  if (clean.includes('salud') || clean.includes('farmacia') || clean.includes('médico') || clean.includes('gimnasio')) return { color: '#10b981', emoji: '🏥' };
  if (clean.includes('educa') || clean.includes('curso') || clean.includes('libro')) return { color: '#a855f7', emoji: '🎓' };
  if (clean.includes('viaje') || clean.includes('hotel') || clean.includes('vuelo')) return { color: '#3b82f6', emoji: '✈️' };
  if (clean.includes('mascota') || clean.includes('perro') || clean.includes('gato')) return { color: '#f59e0b', emoji: '🐶' };
  if (clean.includes('suscrip') || clean.includes('netflix') || clean.includes('spotify')) return { color: '#8b5cf6', emoji: '📱' };
  return { color: '#f43f5e', emoji: '📦' };
}
