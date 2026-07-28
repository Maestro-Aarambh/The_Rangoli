import mongoose from 'mongoose';

/**
 * Unified catalog document from RangoliRAG.products (merged basins, faucets, showers, sanitarywares).
 * strict: false — RAG docs include embedding, advisor_context, etc.
 */
const productSchema = new mongoose.Schema(
  {},
  {
    strict: false,
    collection: 'products',
  }
);

productSchema.index({ sku: 1 });
productSchema.index({ finish_canonical: 1 });
productSchema.index({ category_canonical: 1 });
productSchema.index({ price: 1 });
productSchema.index({ category_canonical: 1, finish_canonical: 1, price: 1 });

const Product = mongoose.model('Product', productSchema);
export default Product;
