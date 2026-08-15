/**
 * Brand / brand+line discount rules.
 * Collection: RangoliRAG.pricing_rules
 */

import mongoose from 'mongoose';

const pricingRuleSchema = new mongoose.Schema(
  {
    scope: {
      type: String,
      enum: ['brand', 'brand_line'],
      required: true,
    },
    brand: {
      type: String,
      required: true,
      trim: true,
    },
    /** basins | faucets | sanitarywares | showers | pipes — only for brand_line */
    source_collection: {
      type: String,
      trim: true,
      lowercase: true,
    },
    /** PVC Pipe | CPVC Pipe — optional sub-line when source_collection is pipes */
    product_type: {
      type: String,
      trim: true,
      default: null,
    },
    discountPercent: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    active: {
      type: Boolean,
      default: true,
    },
    label: {
      type: String,
      trim: true,
      default: '',
    },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
  },
  { timestamps: true },
);

pricingRuleSchema.index(
  { scope: 1, brand: 1, source_collection: 1, product_type: 1 },
  { unique: true },
);

export default mongoose.model('PricingRule', pricingRuleSchema, 'pricing_rules');
