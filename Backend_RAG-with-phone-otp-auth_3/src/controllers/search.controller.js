import Product from '../models/product.model.js';
import { buildModelRegistry } from '../config/modelRegistry.js';
import { SOURCE_BY_API, API_BY_SOURCE } from '../util/catalog.util.js';
import { catalogListResponse } from '../util/catalogPricing.util.js';
import {
  SEARCH_QUERY_MAX_LEN,
  SEARCH_MIN_QUERY_LEN,
  SEARCH_FETCH_CAP,
  buildSearchFilter,
  scoreSearchResult,
  escapeRegex,
} from '../util/search.util.js';

export const searchProducts = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 12));
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const skip = (page - 1) * limit;

    if (!q) return res.status(200).json({ data: [], total: 0, breakdown: [] });

    if (q.length < SEARCH_MIN_QUERY_LEN) {
      return res.status(200).json({ data: [], total: 0, breakdown: [] });
    }

    if (q.length > SEARCH_QUERY_MAX_LEN) {
      return res.status(400).json({
        message: `Search query must be at most ${SEARCH_QUERY_MAX_LEN} characters`,
      });
    }

    const textFilter = buildSearchFilter(q);
    const visible = { is_concealed_part: { $ne: true }, is_visible: { $ne: false } };

    const results = await Promise.all(
      buildModelRegistry().map(({ category, scope }) => {
        const filter = { $and: [scope, textFilter] };
        return Promise.all([
          Product.find(filter)
            .select('name price images brand finish finish_display collection category source_collection')
            .limit(SEARCH_FETCH_CAP)
            .lean(),
          Product.countDocuments(filter),
        ]).then(([docs, count]) => ({
          category,
          docs,
          count,
        }));
      })
    );

    const ranked = results
      .flatMap((r) => r.docs)
      .map((doc) => ({
        doc,
        score: scoreSearchResult(doc, q, doc.source_collection || doc.category),
      }))
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        return (a.doc.name || '').localeCompare(b.doc.name || '');
      })
      .map(({ doc }) => doc);

    const data = await catalogListResponse(ranked.slice(skip, skip + limit));
    const total = results.reduce((sum, r) => sum + r.count, 0);
    const breakdown = results.map((r) => ({ category: r.category, total: r.count }));

    res.status(200).json({ data, total, breakdown });
  } catch (error) {
    next(error);
  }
};

/** Resolve a catalog product id from SKU (and optional category) for order line-item links. */
export const lookupProductBySku = async (req, res, next) => {
  try {
    const sku = String(req.query.sku || '').trim().toUpperCase();
    const category = String(req.query.category || '').trim().toLowerCase();
    if (!sku) return res.status(400).json({ message: 'sku is required' });

    const visible = { is_concealed_part: { $ne: true }, is_visible: { $ne: false } };
    const exactSku = { sku: { $regex: new RegExp(`^${escapeRegex(sku)}$`, 'i') } };
    const tokenSku = { sku: { $regex: new RegExp(`\\b${escapeRegex(sku)}\\b`, 'i') } };

    const findInScope = async (scope) => {
      const filter = { ...visible, ...scope };
      let doc = await Product.findOne({ ...filter, ...exactSku })
        .select('_id source_collection')
        .lean();
      if (!doc) {
        doc = await Product.findOne({ ...filter, ...tokenSku })
          .select('_id source_collection')
          .lean();
      }
      return doc;
    };

    let doc = null;
    if (category && SOURCE_BY_API[category]) {
      doc = await findInScope({ source_collection: SOURCE_BY_API[category] });
    }
    if (!doc) {
      doc = await findInScope({});
    }

    if (!doc) return res.status(404).json({ message: 'Product not found' });

    const apiCategory = API_BY_SOURCE[doc.source_collection] || category;
    res.status(200).json({
      data: { id: String(doc._id), category: apiCategory },
    });
  } catch (error) {
    next(error);
  }
};
