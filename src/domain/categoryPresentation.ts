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


export const getCategoryDetails = (category: string) => {
  if (!category) return { emoji: '📦', name: 'Otros', color: 'from-slate-500 to-slate-600', textCol: 'text-slate-400', bgCol: 'bg-slate-500/10 border-slate-500/20' };
  
  const normalized = category.toLowerCase().trim();
  
  if (normalized.includes('aliment') || normalized.includes('alimento') || normalized.includes('comida') || normalized.includes('🍔')) {
    return { emoji: '🍔', name: 'Alimentación', color: 'from-amber-400 to-orange-500', textCol: 'text-amber-400', bgCol: 'bg-amber-500/10 border-amber-500/20' };
  }
  if (normalized.includes('transport') || normalized.includes('auto') || normalized.includes('carro') || normalized.includes('🚗')) {
    return { emoji: '🚗', name: 'Transporte', color: 'from-blue-400 to-indigo-500', textCol: 'text-blue-400', bgCol: 'bg-blue-500/10 border-blue-500/20' };
  }
  if (normalized.includes('hogar') || normalized.includes('alquiler') || normalized.includes('casa') || normalized.includes('renta') || normalized.includes('🏠')) {
    return { emoji: '🏠', name: 'Hogar', color: 'from-purple-400 to-violet-500', textCol: 'text-purple-400', bgCol: 'bg-purple-500/10 border-purple-500/20' };
  }
  if (normalized.includes('entretenimiento') || normalized.includes('ocio') || normalized.includes('diversión') || normalized.includes('cine') || normalized.includes('🎬')) {
    return { emoji: '🎬', name: 'Entretenimiento', color: 'from-pink-400 to-rose-500', textCol: 'text-pink-400', bgCol: 'bg-pink-500/10 border-pink-500/20' };
  }
  if (normalized.includes('compra') || normalized.includes('tienda') || normalized.includes('shopping') || normalized.includes('🛒')) {
    return { emoji: '🛒', name: 'Compras', color: 'from-emerald-400 to-teal-500', textCol: 'text-emerald-400', bgCol: 'bg-emerald-500/10 border-emerald-500/20' };
  }
  if (normalized.includes('salud') || normalized.includes('medicina') || normalized.includes('médico') || normalized.includes('🏥')) {
    return { emoji: '🏥', name: 'Salud', color: 'from-red-400 to-rose-600', textCol: 'text-red-400', bgCol: 'bg-red-500/10 border-red-500/20' };
  }
  if (normalized.includes('educa') || normalized.includes('colegio') || normalized.includes('estudio') || normalized.includes('🎓')) {
    return { emoji: '🎓', name: 'Educación', color: 'from-sky-400 to-blue-500', textCol: 'text-sky-400', bgCol: 'bg-sky-500/10 border-sky-500/20' };
  }
  if (normalized.includes('viaje') || normalized.includes('vuelo') || normalized.includes('✈️')) {
    return { emoji: '✈️', name: 'Viajes', color: 'from-cyan-400 to-blue-400', textCol: 'text-cyan-400', bgCol: 'bg-cyan-500/10 border-cyan-500/20' };
  }
  if (normalized.includes('mascota') || normalized.includes('perro') || normalized.includes('gato') || normalized.includes('🐶')) {
    return { emoji: '🐶', name: 'Mascotas', color: 'from-yellow-500 to-amber-600', textCol: 'text-yellow-400', bgCol: 'bg-yellow-500/10 border-yellow-500/20' };
  }
  if (normalized.includes('trabajo') || normalized.includes('oficina') || normalized.includes('empleo') || normalized.includes('💼')) {
    return { emoji: '💼', name: 'Trabajo', color: 'from-neutral-400 to-neutral-600', textCol: 'text-neutral-300', bgCol: 'bg-neutral-500/10 border-neutral-500/20' };
  }
  if (normalized.includes('tarjeta') || normalized.includes('crédito') || normalized.includes('💳')) {
    return { emoji: '💳', name: 'Tarjetas', color: 'from-orange-400 to-red-500', textCol: 'text-orange-400', bgCol: 'bg-orange-500/10 border-orange-500/20' };
  }
  if (normalized.includes('servicio') || normalized.includes('luz') || normalized.includes('agua') || normalized.includes('gas') || normalized.includes('💡')) {
    return { emoji: '💡', name: 'Servicios', color: 'from-yellow-300 to-yellow-500', textCol: 'text-yellow-300', bgCol: 'bg-yellow-500/10 border-yellow-500/20' };
  }
  if (normalized.includes('suscrip') || normalized.includes('netflix') || normalized.includes('spotify') || normalized.includes('📱')) {
    return { emoji: '📱', name: 'Suscripciones', color: 'from-rose-400 to-indigo-500', textCol: 'text-rose-400', bgCol: 'bg-rose-500/10 border-rose-500/20' };
  }
  if (normalized.includes('regalo') || normalized.includes('detalle') || normalized.includes('🎁')) {
    return { emoji: '🎁', name: 'Regalos', color: 'from-red-400 to-pink-500', textCol: 'text-red-400', bgCol: 'bg-red-500/10 border-red-500/20' };
  }
  if (normalized.includes('sueldo') || normalized.includes('salario') || normalized.includes('💰')) {
    return { emoji: '💰', name: 'Sueldo', color: 'from-emerald-400 to-green-500', textCol: 'text-emerald-400', bgCol: 'bg-emerald-500/10 border-emerald-500/20' };
  }
  if (normalized.includes('invers') || normalized.includes('ahorro') || normalized.includes('📈')) {
    return { emoji: '📈', name: 'Inversión', color: 'from-teal-400 to-emerald-500', textCol: 'text-teal-400', bgCol: 'bg-teal-500/10 border-teal-500/20' };
  }
  if (normalized.includes('venta') || normalized.includes('comercio') || normalized.includes('🛍️')) {
    return { emoji: '🛍️', name: 'Ventas', color: 'from-purple-400 to-fuchsia-500', textCol: 'text-purple-400', bgCol: 'bg-purple-500/10 border-purple-500/20' };
  }
  if (normalized.includes('freelance') || normalized.includes('💻')) {
    return { emoji: '💻', name: 'Freelance', color: 'from-cyan-500 to-blue-500', textCol: 'text-cyan-400', bgCol: 'bg-cyan-500/10 border-cyan-500/20' };
  }
  if (normalized.includes('otros') || normalized.includes('📦') || normalized.includes('💵')) {
    return { emoji: '📦', name: 'Otros', color: 'from-slate-400 to-slate-600', textCol: 'text-slate-400', bgCol: 'bg-slate-500/10 border-slate-500/20' };
  }

  // Si tiene un emoji general al principio, devuélvalo
  const emojiMatch = category.match(/^([\ud800-\udbff][\udc00-\udfff]|\p{Emoji})\s*(.*)$/u);
  if (emojiMatch) {
    return { emoji: emojiMatch[1], name: emojiMatch[2].trim(), color: 'from-indigo-400 to-blue-500', textCol: 'text-indigo-400', bgCol: 'bg-indigo-500/10 border-indigo-500/20' };
  }

  return { emoji: '📦', name: category, color: 'from-slate-400 to-slate-600', textCol: 'text-slate-400', bgCol: 'bg-slate-500/10 border-slate-500/20' };
};

/** Compare categories using the same canonical display name used by budget matching. */
export const isCategoryMatch = (txCategory: string, budgetCategory: string): boolean => {
  const txName = getCategoryDetails(txCategory).name.toLowerCase().trim();
  const budgetName = getCategoryDetails(budgetCategory).name.toLowerCase().trim();
  return txName === budgetName;
};
