import Product from '../models/product.model.js';
import { mergeCaseVariants } from '../util/filter.util.js';
import PricingRule from '../models/pricingRule.model.js';
import { canonicalizeBrand } from '../util/brand.util.js';
import { normKey } from '../util/ruleMatch.util.js';
import ProductOverride from '../models/productOverride.model.js';
import {
  getSourceCollectionsForAdmin,
  loadCatalogCategories,
} from '../services/catalogCategory.service.js';
import {
  SOURCE_LINES,
  invalidatePricingCache,
  syncProductVisibilityFlag,
  getPricingContext,
  enrichProductWithPricing,
  normalizeSku,
} from '../util/pricing.util.js';

const LINE_LABELS = {
  faucets: 'Faucets',
  basins: 'Basins',
  showers: 'Showers',
  sanitarywares: 'Sanitaryware',
  accessories: 'Accessories',
  pipes: 'Pipes',
};

const PIPE_TYPE_LABELS = {
  'PVC Pipe': 'PVC Pipes',
  'CPVC Pipe': 'CPVC Pipes',
};

const PIPE_TYPE_LABELS_BY_KEY = Object.fromEntries(
  Object.entries(PIPE_TYPE_LABELS).map(([type, label]) => [normKey(type), label]),
);

function pipeTypeLabel(type) {
  return PIPE_TYPE_LABELS_BY_KEY[normKey(type)] || type;
}

/** Best spelling among case variants: mixed case beats ALL CAPS beats lower-case. */
function spellingScore(text) {
  const hasLower = /[a-z]/.test(text);
  const hasUpper = /[A-Z]/.test(text);
  return (hasLower ? 2 : 0) + (hasLower && hasUpper ? 1 : 0);
}

function bestSpelling(spellings) {
  const counts = new Map();
  for (const s of spellings) {
    const t = String(s ?? '').trim().replace(/\s+/g, ' ');
    if (t) counts.set(t, (counts.get(t) || 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => spellingScore(b[0]) - spellingScore(a[0]) || b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || '';
}

/** The catalogue's own spelling of a pipes product type (any casing in, one spelling out), or null. */
async function canonicalPipeType(raw) {
  const key = normKey(raw);
  if (!key) return null;
  const rows = await Product.aggregate([
    { $match: { source_collection: 'pipes', is_concealed_part: { $ne: true }, type: { $type: 'string' } } },
    { $addFields: { _typeKey: { $toLower: { $trim: { input: '$type' } } } } },
    { $match: { _typeKey: key } },
    { $group: { _id: '$type', count: { $sum: 1 } } },
  ]);
  const spelled = bestSpelling(rows.flatMap((r) => Array(r.count).fill(r._id)));
  if (spelled) return spelled;
  // fall back to the two well-known types even if the catalogue has none right now
  const known = Object.keys(PIPE_TYPE_LABELS).find((t) => normKey(t) === key);
  return known || null;
}

function lineLabelForRule(r) {
  if (r.product_type) {
    return pipeTypeLabel(r.product_type);
  }
  return r.source_collection ? LINE_LABELS[r.source_collection] || r.source_collection : null;
}

function encodeLineOptionValue(sourceCollection, productType) {
  return productType ? `${sourceCollection}|${productType}` : sourceCollection;
}

function serializeRule(doc) {
  const r = doc.toObject ? doc.toObject() : doc;
  return {
    id: String(r._id),
    scope: r.scope,
    brand: r.brand,
    source_collection: r.source_collection || null,
    product_type: r.product_type || null,
    lineLabel: lineLabelForRule(r),
    discountPercent: r.discountPercent,
    active: r.active,
    label: r.label || '',
    startsAt: r.startsAt || null,
    endsAt: r.endsAt || null,
    updatedAt: r.updatedAt,
  };
}

export async function listPricingRules(req, res, next) {
  try {
    const rules = await PricingRule.find({})
      .collation({ locale: 'en', strength: 2 })
      .sort({ brand: 1, scope: 1, source_collection: 1, product_type: 1 })
      .lean();
    return res.json({ rules: rules.map(serializeRule) });
  } catch (err) {
    next(err);
  }
}

export async function createPricingRule(req, res, next) {
  try {
    const { scope, brand, source_collection, product_type, discountPercent, active, label, startsAt, endsAt } = req.body;

    if (!['brand', 'brand_line'].includes(scope)) {
      return res.status(400).json({ message: 'scope must be brand or brand_line.' });
    }
    if (!brand?.trim()) {
      return res.status(400).json({ message: 'brand is required.' });
    }
    const coll = String(source_collection || '').trim().toLowerCase();
    if (scope === 'brand_line' && !SOURCE_LINES.includes(coll)) {
      return res.status(400).json({ message: 'source_collection required for brand_line scope.' });
    }
    const wantsType = String(product_type || '').trim();
    if (wantsType && coll !== 'pipes') {
      return res.status(400).json({ message: 'product_type is only valid for the pipes line.' });
    }
    let pipeType = null;
    if (scope === 'brand_line' && wantsType) {
      pipeType = await canonicalPipeType(wantsType);
      if (!pipeType) {
        return res.status(400).json({ message: `No pipes product has the type "${wantsType}".` });
      }
    }
    const pct = Number(discountPercent);
    if (Number.isNaN(pct) || pct < 0 || pct > 100) {
      return res.status(400).json({ message: 'discountPercent must be 0–100.' });
    }

    // One spelling per brand: "ASTRAL" typed or stored anywhere -> the catalogue's "Astral".
    const brandName = await canonicalizeBrand(brand);

    // Friendly duplicate check on the normalised key (the unique index is the safety net).
    const dup = await PricingRule.findOne({
      scope,
      brand_key: normKey(brandName),
      source_collection: scope === 'brand_line' ? coll : { $in: [null, ''] },
      product_type_key: normKey(pipeType),
    }).lean();
    if (dup) {
      const where = scope === 'brand' ? 'all lines' : (pipeType ? pipeTypeLabel(pipeType) : (LINE_LABELS[coll] || coll));
      return res.status(409).json({
        message: `A rule for ${dup.brand} · ${where} already exists (currently ${dup.discountPercent}%). Change its discount in the table below instead.`,
      });
    }

    const doc = await PricingRule.create({
      scope,
      brand: brandName,
      source_collection: scope === 'brand_line' ? coll : undefined,
      product_type: pipeType || undefined,
      discountPercent: pct,
      active: active !== false,
      label: label?.trim() || '',
      startsAt: startsAt ? new Date(startsAt) : null,
      endsAt: endsAt ? new Date(endsAt) : null,
    });

    invalidatePricingCache();
    return res.status(201).json({ rule: serializeRule(doc) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'A rule for this brand/line already exists. Change its discount in the table below instead.' });
    }
    next(err);
  }
}

export async function updatePricingRule(req, res, next) {
  try {
    const updates = {};
    const { discountPercent, active, label, startsAt, endsAt } = req.body;

    if (discountPercent !== undefined) {
      const pct = Number(discountPercent);
      if (Number.isNaN(pct) || pct < 0 || pct > 100) {
        return res.status(400).json({ message: 'discountPercent must be 0–100.' });
      }
      updates.discountPercent = pct;
    }
    if (active !== undefined) updates.active = Boolean(active);
    if (label !== undefined) updates.label = String(label).trim();
    if (startsAt !== undefined) updates.startsAt = startsAt ? new Date(startsAt) : null;
    if (endsAt !== undefined) updates.endsAt = endsAt ? new Date(endsAt) : null;

    const doc = await PricingRule.findByIdAndUpdate(req.params.id, updates, {
      returnDocument: 'after',
      runValidators: true,
    });
    if (!doc) return res.status(404).json({ message: 'Rule not found.' });

    invalidatePricingCache();
    return res.json({ rule: serializeRule(doc) });
  } catch (err) {
    next(err);
  }
}

export async function deletePricingRule(req, res, next) {
  try {
    const doc = await PricingRule.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Rule not found.' });
    invalidatePricingCache();
    return res.json({ message: 'Rule deleted.' });
  } catch (err) {
    next(err);
  }
}

export async function searchCatalogProducts(req, res, next) {
  try {
    const search = req.query.search?.trim() || '';
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { is_concealed_part: { $ne: true } };
    if (search.length >= 2) {
      const re = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ name: re }, { sku: re }, { brand: re }, { collection: re }];
    }

    const [docs, total] = await Promise.all([
      Product.find(filter)
        .select('name sku brand price source_collection collection finish finish_display images is_visible')
        .sort({ name: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);

    const ctx = await getPricingContext();
    const products = docs.map((d) => {
      const enriched = enrichProductWithPricing(d, ctx);
      const override = ctx.overrideBySku.get(normalizeSku(d.sku));
      return {
        id: String(d._id),
        sku: d.sku,
        name: d.name,
        brand: d.brand || '',
        source_collection: d.source_collection,
        collection: d.collection,
        images: Array.isArray(d.images) ? d.images.filter(Boolean) : [],
        listPrice: enriched.listPrice,
        effectivePrice: enriched.effectivePrice,
        discountPercent: enriched.discountPercent,
        hasDiscount: enriched.hasDiscount,
        isVisible: enriched.isVisible,
        override: override ? {
          salePrice: override.salePrice,
          discountPercent: override.discountPercent,
          isVisible: override.isVisible,
        } : null,
      };
    });

    return res.json({
      products,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProductOverride(req, res, next) {
  try {
    const sku = normalizeSku(req.params.sku);
    if (!sku) return res.status(400).json({ message: 'Invalid SKU.' });

    const product = await Product.findOne({
      sku: { $regex: new RegExp(`^${sku.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    }).lean();
    if (!product) return res.status(404).json({ message: 'Product not found.' });

    const { salePrice, discountPercent, isVisible, clearOverride } = req.body;

    if (clearOverride) {
      await ProductOverride.deleteOne({ sku });
      await syncProductVisibilityFlag(sku, true);
      invalidatePricingCache();
      return res.json({ message: 'Override cleared.', sku });
    }

    const patch = { sku };

    if (salePrice !== undefined) {
      if (salePrice === null || salePrice === '') {
        patch.salePrice = null;
      } else {
        const n = Number(salePrice);
        if (Number.isNaN(n) || n < 0) {
          return res.status(400).json({ message: 'salePrice must be a non-negative number.' });
        }
        patch.salePrice = Math.round(n);
        patch.discountPercent = null;
      }
    }

    if (discountPercent !== undefined && patch.salePrice === undefined) {
      if (discountPercent === null || discountPercent === '') {
        patch.discountPercent = null;
      } else {
        const pct = Number(discountPercent);
        if (Number.isNaN(pct) || pct < 0 || pct > 100) {
          return res.status(400).json({ message: 'discountPercent must be 0–100.' });
        }
        patch.discountPercent = pct;
      }
    }

    if (isVisible !== undefined) {
      patch.isVisible = Boolean(isVisible);
      await syncProductVisibilityFlag(sku, patch.isVisible);
    }

    const doc = await ProductOverride.findOneAndUpdate(
      { sku },
      { $set: patch },
      { upsert: true, returnDocument: 'after', runValidators: true },
    );

    invalidatePricingCache();

    const ctx = await getPricingContext();
    const enriched = enrichProductWithPricing(product, ctx);

    return res.json({
      override: {
        sku: doc.sku,
        salePrice: doc.salePrice,
        discountPercent: doc.discountPercent,
        isVisible: doc.isVisible,
      },
      pricing: {
        listPrice: enriched.listPrice,
        effectivePrice: enriched.effectivePrice,
        discountPercent: enriched.discountPercent,
        hasDiscount: enriched.hasDiscount,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getPricingMeta(req, res, next) {
  try {
    await loadCatalogCategories();
    const collections = getSourceCollectionsForAdmin();
    return res.json({
      lines: collections.map(({ value, label }) => ({ value, label })),
    });
  } catch (err) {
    next(err);
  }
}

/** Distinct catalogue brands — optional ?q= filter (case-insensitive). */
export async function searchPricingBrands(req, res, next) {
  try {
    const q = (req.query.q || '').trim();
    const brandFilter = { $exists: true, $nin: [null, ''] };

    if (q.length >= 1) {
      brandFilter.$regex = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      brandFilter.$options = 'i';
    }

    const brands = await Product.distinct('brand', {
      is_concealed_part: { $ne: true },
      brand: brandFilter,
    });

    // "Astral" and "ASTRAL" are one brand -> one entry in the picker
    const sorted = mergeCaseVariants(brands);

    return res.json({ brands: sorted });
  } catch (err) {
    next(err);
  }
}

/** Product lines (source_collection aisles) that exist for a brand in the catalogue. */
export async function getBrandProductLines(req, res, next) {
  try {
    const brand = (req.query.brand || '').trim();
    if (!brand) {
      return res.status(400).json({ message: 'brand query parameter is required.' });
    }

    // Brand + product type are grouped case/space-insensitively, so "CPVC ELBOW" (5) and
    // "CPVC Elbow" (1) become ONE option "CPVC Elbow (6)" - for every brand and every type.
    const rows = await Product.aggregate([
      {
        $match: {
          is_concealed_part: { $ne: true },
          brand: { $type: 'string' },
          source_collection: { $exists: true, $nin: [null, ''] },
        },
      },
      { $addFields: { _brandKey: { $toLower: { $trim: { input: '$brand' } } } } },
      { $match: { _brandKey: normKey(brand) } },
      {
        $addFields: {
          _typeRaw: {
            $cond: [
              { $and: [{ $eq: ['$source_collection', 'pipes'] }, { $eq: [{ $type: '$type' }, 'string'] }] },
              { $trim: { input: '$type' } },
              null,
            ],
          },
        },
      },
      {
        $group: {
          _id: {
            source_collection: '$source_collection',
            typeKey: { $toLower: { $ifNull: ['$_typeRaw', ''] } },
          },
          spellings: { $push: '$_typeRaw' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.source_collection': 1, '_id.typeKey': 1 } },
    ]);

    const lines = [];
    for (const row of rows) {
      const coll = row._id.source_collection;
      if (coll === 'pipes') {
        const pipeType = bestSpelling(row.spellings.filter(Boolean));
        if (!pipeType) continue; // pipes with no type can't be targeted
        lines.push({
          value: encodeLineOptionValue(coll, pipeType),
          source_collection: coll,
          product_type: pipeType,
          label: pipeTypeLabel(pipeType),
          count: row.count,
        });
      } else {
        lines.push({
          value: coll,
          source_collection: coll,
          product_type: null,
          label: LINE_LABELS[coll] || coll,
          count: row.count,
        });
      }
    }

    return res.json({ brand, lines });
  } catch (err) {
    next(err);
  }
}