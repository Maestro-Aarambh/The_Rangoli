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

const Product = mongoose.model('Product', productSchema);
export default Product;
