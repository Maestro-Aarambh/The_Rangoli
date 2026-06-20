import mongoose from 'mongoose';

/**
 * Flexible key-value attribute pair.
 * Keeps the schema open-ended since attribute keys vary
 * by product type (e.g. neck_type, flow_type, inlet_type, model, etc.)
 */
const attributeSchema = new mongoose.Schema(
  {
    k: { type: String, required: true, trim: true }, // attribute key
    v: { type: String, required: true, trim: true }, // attribute value
  },
  { _id: false }
);

const faucetSchema = new mongoose.Schema(
  {
    // ─── Core identity ────────────────────────────────────────────────────────

    name: {
      type:     String,
      required: true,
      trim:     true,
    },

    /**
     * Primary SKU. Some products share a single listing but ship under
     * multiple SKUs (e.g. "T2306A1, T2334A1, T2343A1").  Store the
     * canonical/primary SKU here and put the rest in `altSkus`.
     */
    sku: {
      type:      String,
      required:  true,
      unique:    true,
      uppercase: true,
      trim:      true,
    },

    /**
     * Additional SKUs for the same product (size / colour variants that
     * share one catalogue entry).  Indexed so lookups by any SKU are fast.
     */
    altSkus: {
      type:    [String],
      default: [],
    },

    brand: {
      type:  String,
      trim:  true,
    },

    description: {
      type:  String,
      trim:  true,
    },

    // ─── Catalogue organisation ───────────────────────────────────────────────

    /**
     * Top-level product family, always lowercase to match incoming JSON.
     * e.g. "faucets", "showers", "accessories"
     */
    category: {
      type:    String,
      default: 'faucets',
      trim:    true,
      lowercase: true,
    },

    /**
     * Product collection / line name.  Renamed from `collectionname` to
     * match the JSON field name.
     */
    collection: {
      type:  String,
      trim:  true,
    },

    // ─── Presentation ─────────────────────────────────────────────────────────

    /**
     * Surface finish.  Promoted to a top-level field because it drives
     * filtering and display; no longer buried inside `attributes`.
     */
    finish: {
      type:  String,
      trim:  true,
    },

    price: {
      type:     Number,
      required: true,
      min:      0,
    },

    images: {
      type:    [String],
      default: [],
    },

    // ─── Flexible attributes ──────────────────────────────────────────────────

    /**
     * Open-ended [{k, v}] pairs.  The `type` key is always expected and
     * drives the product-type label (e.g. "Basin Mixer", "Diverter").
     * Other keys vary freely: neck_type, body_type, configuration, model,
     * mounting_type, installation_type, flow_type, inlet_type, etc.
     *
     * This replaces the rigid fixed-field sub-document from the old schema
     * so new attribute types never require a migration.
     */
    attributes: {
      type:    [attributeSchema],
      default: [],
    },

    // ─── Discovery & search ───────────────────────────────────────────────────

    /**
     * Free-form tags used for search, filtering, and faceted navigation.
     * Convention from the data:
     *   - use-case bucket : "basin" | "bath" | "kitchen" | "utility"
     *   - product type    : "faucet", "diverter", "spout", …
     *   - finish          : "chrome", "gold", …
     *   - feature flags   : "wall-mount", "tall-body", "high-flow", …
     */
    tags: {
      type:    [String],
      default: [],
      index:   true,
    },
  },
  {
    timestamps: true, // createdAt + updatedAt
  }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────

// Fast lookup by any SKU in the altSkus list
faucetSchema.index({ altSkus: 1 });

// Common catalogue queries
faucetSchema.index({ category: 1, collection: 1 });
faucetSchema.index({ finish: 1 });
faucetSchema.index({ price: 1, _id: 1 });
faucetSchema.index({ name: 1, _id: 1 });

// Full-text search across name, description, and tags
faucetSchema.index(
  { name: 'text', description: 'text', tags: 'text' },
  { name: 'faucet_text_search' }
);

// ─── Virtual: resolved product type ──────────────────────────────────────────

/**
 * Convenience virtual that pulls the `type` attribute value so callers
 * don't have to iterate the attributes array themselves.
 *
 * e.g.  faucet.productType  →  "Basin Mixer"
 */
faucetSchema.virtual('productType').get(function () {
  const attr = this.attributes.find((a) => a.k === 'type');
  return attr ? attr.v : null;
});

const Faucet = mongoose.model('Faucet', faucetSchema);
export default Faucet;