export interface CategorySubcategorySource {
  name: string;
  subcategories?: string[];
}

export type CategorySubcategoryMap = Record<string, string[]>;

export const DEFAULT_SUBCATEGORIES: CategorySubcategoryMap = {
  '🍔 Alimentación': ['Restaurantes', 'Mercado / Supermercado', 'Café', 'Domicilios / Delivery', 'Snacks'],
  'Alimentación': ['Restaurantes', 'Mercado / Supermercado', 'Café', 'Domicilios / Delivery'],
  'Comida': ['Restaurantes', 'Mercado / Supermercado', 'Café', 'Domicilios / Delivery'],
  'Supermercado': ['Víveres', 'Aseo y Limpieza', 'Carnes y Verduras', 'Bebidas'],
  '🚗 Transporte': ['Gasolina', 'Mantenimiento', 'Taxis / Uber', 'Peajes y Parqueaderos', 'Transporte Público'],
  '🏠 Hogar': ['Servicios Públicos', 'Arriendo / Hipoteca', 'Aseo y Mercadería', 'Mantenimiento', 'Internet / TV'],
  '🎬 Entretenimiento': ['Cine y Eventos', 'Streaming', 'Videojuegos', 'Salidas', 'Hobbies'],
  '🛒 Compras': ['Ropa y Calzado', 'Tecnología', 'Regalos', 'Accesorios', 'Hogar'],
  '🏥 Salud': ['Medicamentos', 'Consultas Médicas', 'Gimnasio', 'Seguros', 'Cuidado Personal'],
  '🎓 Educación': ['Cursos y Capacitación', 'Libros y Útiles', 'Matrículas'],
  '✈️ Viajes': ['Tiquetes', 'Hospedaje', 'Alimentación', 'Tours'],
  '🐶 Mascotas': ['Alimento', 'Veterinaria', 'Juguetes', 'Peluquería'],
  '💼 Trabajo': ['Herramientas', 'Oficina', 'Capacitación'],
  '💳 Tarjetas': ['Cuota de Manejo', 'Intereses', 'Pago de Tarjeta'],
  '💡 Servicios': ['Luz', 'Agua', 'Gas', 'Teléfono'],
  '📱 Suscripciones': ['Música', 'Streaming', 'Cloud', 'Apps'],
  '🎁 Regalos': ['Cumpleaños', 'Aniversarios', 'Fiestas'],
  '📦 Otros': ['Varios', 'Imprevistos'],
  '💰 Sueldo': ['Nómina', 'Primas / Bonos', 'Horas Extra'],
  '📈 Inversión': ['Rendimientos', 'Dividendos', 'Cripto', 'Bienes Raíces'],
  '🛍️ Ventas': ['Productos', 'Servicios', 'Comisiones'],
  '💻 Freelance': ['Desarrollo', 'Diseño', 'Consultoría'],
  '💵 Otros': ['Reembolsos', 'Regalos', 'Intereses']
};

/** Resolve subcategories using the same precedence as the category UI. */
export function getSubcategoriesForCategory(
  catName: string,
  customSubcategoriesMap: CategorySubcategoryMap = {},
  categories: readonly CategorySubcategorySource[] = [],
  defaultSubcategories: CategorySubcategoryMap = DEFAULT_SUBCATEGORIES
): string[] {
  if (!catName) return [];
  const match = catName.match(/^([\u2000-\u32ff\ud83c-\udbff\udf00-\udfff\s]+)?(.+)$/);
  const cleanName = match ? match[2]?.trim() : catName;

  if (customSubcategoriesMap[catName]) return customSubcategoriesMap[catName];
  if (cleanName && customSubcategoriesMap[cleanName]) return customSubcategoriesMap[cleanName];

  const normalizedCleanName = cleanName?.toLowerCase().trim();
  const normalizedCategoryName = catName.toLowerCase().trim();
  const category = categories.find(item =>
    item.name.toLowerCase().trim() === normalizedCleanName ||
    item.name.toLowerCase().trim() === normalizedCategoryName
  );
  if (category?.subcategories && category.subcategories.length > 0) return category.subcategories;

  if (defaultSubcategories[catName]) return defaultSubcategories[catName];
  if (cleanName && defaultSubcategories[cleanName]) return defaultSubcategories[cleanName];

  const normalizedClean = cleanName?.toLowerCase() ?? '';
  if (normalizedClean.includes('comida') || normalizedClean.includes('alimentación')) {
    return ['Restaurantes', 'Mercado / Supermercado', 'Café', 'Domicilios'];
  }
  return [];
}
