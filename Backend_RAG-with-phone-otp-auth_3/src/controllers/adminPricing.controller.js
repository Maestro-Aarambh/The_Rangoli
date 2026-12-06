import Product from '../models/product.model.js';
import { mergeCaseVariants } from '../util/filter.util.js';
import PricingRule from '../models/pricingRule.model.js';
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

function lineLabelForRule(r) {
  if (r.product_type) {
    return PIPE_TYPE_LABELS[r.product_type] || r.product_type;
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
    const rules = await PricingRule.find({}).sort({ brand: 1, scope: 1, source_collection: 1 }).lean();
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
    if (scope === 'brand_line' && !SOURCE_LINES.includes(source_collection)) {
      return res.status(400).json({ message: 'source_collection required for brand_line scope.' });
    }
    const pipeType = product_type?.trim() || null;
    if (pipeType && source_collection !== 'pipes') {
      return res.status(400).json({ message: 'product_type is only valid for the pipes line.' });
    }
    if (pipeType && !PIPE_TYPE_LABELS[pipeType]) {
      // Any product type that really exists in the pipes line is allowed
      // (e.g. "CPVC FITTINGS", "CPVC ELBOW"), not only PVC Pipe / CPVC Pipe.
      const typeExists = await Product.exists({
        source_collection: 'pipes',
        type: pipeType,
        is_concealed_part: { $ne: true },
      });
      if (!typeExists) {
        return res.status(400).json({ message: `No pipes product has the type "${pipeType}".` });
      }
    }
    const pct = Number(discountPercent);
    if (Number.isNaN(pct) || pct < 0 || pct > 100) {
      return res.status(400).json({ message: 'discountPercent must be 0–100.' });
    }

    const doc = await PricingRule.create({
      scope,
      brand: brand.trim(),
      source_collection: scope === 'brand_line' ? source_collection : undefined,
      product_type: scope === 'brand_line' && pipeType ? pipeType : undefined,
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
      return res.status(409).json({ message: 'A rule for this brand/line already exists.' });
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

    const escaped = brand.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const rows = await Product.aggregate([
      {
        $match: {
          is_concealed_part: { $ne: true },
          brand: { $regex: new RegExp(`^${escaped}$`, 'i') },
          source_collection: { $exists: true, $nin: [null, ''] },
        },
      },
      {
        $group: {
          _id: {
            source_collection: '$source_collection',
            product_type: {
              $cond: [{ $eq: ['$source_collection', 'pipes'] }, '$type', null],
            },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.source_collection': 1, '_id.product_type': 1 } },
    ]);

    const lines = rows
      .filter((row) => {
        if (row._id.source_collection !== 'pipes') return true;
        return Boolean(row._id.product_type);
      })
      .map((row) => {
        const coll = row._id.source_collection;
        const pipeType = row._id.product_type || null;
        if (coll === 'pipes' && pipeType) {
          return {
            value: encodeLineOptionValue(coll, pipeType),
            source_collection: coll,
            product_type: pipeType,
            label: PIPE_TYPE_LABELS[pipeType] || pipeType,
            count: row.count,
          };
        }
        return {
          value: coll,
          source_collection: coll,
          product_type: null,
          label: LINE_LABELS[coll] || coll,
          count: row.count,
        };
      });

    return res.json({ brand, lines });
  } catch (err) {
    next(err);
  }
}