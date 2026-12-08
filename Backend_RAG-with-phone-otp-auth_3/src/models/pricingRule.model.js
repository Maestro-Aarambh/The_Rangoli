/**
 * Brand / brand+line / brand+line+type discount rules.
 * Collection: RangoliRAG.pricing_rules
 *
 * Uniqueness is enforced on NORMALISED keys (lower-case, trimmed, single-spaced), so
 * "Astral" and "ASTRAL", or "CPVC Elbow" and "CPVC ELBOW", can never become two rules.
 * brand_key / product_type_key are filled automatically - never set them by hand.
 */

import mongoose from 'mongoose';
import { normKey } from '../util/ruleMatch.util.js';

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
    /** basins | faucets | sanitarywares | showers | pipes | accessories — only for brand_line */
    source_collection: {
      type: String,
      trim: true,
      lowercase: true,
    },
    /** Optional sub-line (pipes: "CPVC Pipe", "CPVC Elbow", ...) — only for brand_line */
    product_type: {
      type: String,
      trim: true,
      default: null,
    },
    /** normalised copies used ONLY for the unique index */
    brand_key: { type: String, index: false },
    product_type_key: { type: String, default: '' },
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

pricingRuleSchema.pre('validate', async function setRuleKeys() {
  this.brand_key = normKey(this.brand);
  this.product_type_key = normKey(this.product_type);
});

pricingRuleSchema.index(
  { scope: 1, brand_key: 1, source_collection: 1, product_type_key: 1 },
  { unique: true, name: 'uniq_rule_normalised' },
);

const PricingRule = mongoose.model('PricingRule', pricingRuleSchema, 'pricing_rules');

/**
 * Call once at server start (after the DB connects).
 *  1. fills brand_key / product_type_key on rules saved before this fix
 *  2. drops OLD unique indexes (e.g. the one that blocked a 2nd Astral pipes rule)
 *     and builds the new one
 * If two legacy rules are really the same rule, the index can't build: the log tells
 * you to run `node fix-pricing-rules.js --apply`, which merges them safely.
 */
export async function ensurePricingRuleIndexes() {
  try {
    const legacy = await PricingRule.collection
      .find({ $or: [{ brand_key: { $exists: false } }, { product_type_key: { $exists: false } }] })
      .toArray();
    for (const r of legacy) {
      await PricingRule.collection.updateOne(
        { _id: r._id },
        { $set: { brand_key: normKey(r.brand), product_type_key: normKey(r.product_type) } },
      );
    }
    await PricingRule.syncIndexes();
  } catch (err) {
    console.error(
      '[pricing] Could not rebuild pricing_rules indexes:',
      err.message,
      '\n[pricing] Run `node fix-pricing-rules.js` (dry run) then `--apply` in the backend folder.',
    );
  }
}

export default PricingRule;