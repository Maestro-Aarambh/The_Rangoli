/** API route segment → RangoliRAG.products source_collection */
export const SOURCE_BY_API = {
  faucets: 'faucets',
  basins: 'basins',
  showers: 'showers',
  sanitaryware: 'sanitarywares',
  accessories: 'accessories',
  pipes: 'pipes',
};

/** source_collection → frontend/API category slug */
export const API_BY_SOURCE = {
  faucets: 'faucets',
  basins: 'basins',
  showers: 'showers',
  sanitarywares: 'sanitaryware',
  accessories: 'accessories',
  pipes: 'pipes',
};

export function baseScope(sourceCollection) {
  return {
    source_collection: sourceCollection,
    is_concealed_part: { $ne: true },
    is_visible: { $ne: false },
  };
}

/** Normalize RAG product fields for ecommerce frontend contract. */
export function toCatalogProduct(doc) {
  if (!doc) return doc;

  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  const apiCategory =
    API_BY_SOURCE[plain.source_collection] || plain.category || plain.source_collection;

  const listPrice = plain.listPrice ?? plain.price;
  const effectivePrice = plain.effectivePrice ?? plain.price;

  return {
    ...plain,
    category: apiCategory,
    finish: plain.finish ?? plain.finish_display ?? plain.finish_canonical ?? plain.finish,
    listPrice,
    effectivePrice,
    price: effectivePrice,
    hasDiscount: Boolean(plain.hasDiscount ?? (effectivePrice < listPrice)),
  };
}

export function toCatalogList(docs) {
  return (docs || []).map(toCatalogProduct);
}

// Fields to exclude from all product detail responses — RAG-internal fields
// that are meaningless to the frontend and add ~8KB per document.
export const DETAIL_EXCLUDE = {
  embedding: 0,
  embedding_text: 0,
  advisor_context: 0,
  embedding_model: 0,
};
