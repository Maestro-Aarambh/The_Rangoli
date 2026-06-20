import Product from '../models/product.model.js';
import { MODEL_REGISTRY } from '../config/modelRegistry.js';
import { toCatalogList } from '../util/catalog.util.js';
import {
  SEARCH_QUERY_MAX_LEN,
  SEARCH_MIN_QUERY_LEN,
  SEARCH_FETCH_CAP,
  buildSearchFilter,
  scoreSearchResult,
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
    const visible = { is_concealed_part: { $ne: true } };

    const results = await Promise.all(
      MODEL_REGISTRY.map(({ category, scope }) => {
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

    const data = toCatalogList(ranked.slice(skip, skip + limit));
    const total = results.reduce((sum, r) => sum + r.count, 0);
    const breakdown = results.map((r) => ({ category: r.category, total: r.count }));

    res.status(200).json({ data, total, breakdown });
  } catch (error) {
    next(error);
  }
};
