/**
 * Per-SKU overrides: sale price, discount, visibility.
 * Collection: RangoliRAG.product_overrides
 */

import mongoose from 'mongoose';

const productOverrideSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    /** Fixed sale price — beats discountPercent */
    salePrice: {
      type: Number,
      min: 0,
      default: null,
    },
    /** SKU-specific % off list price — beats brand rules */
    discountPercent: {
      type: Number,
      min: 0,
      max: 100,
      default: null,
    },
    /** false = hidden from site and RAG */
    isVisible: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

export default mongoose.model('ProductOverride', productOverrideSchema, 'product_overrides');
