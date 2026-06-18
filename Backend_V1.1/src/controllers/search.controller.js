import { MODEL_REGISTRY } from '../config/modelRegistry.js';
import {
  SEARCH_QUERY_MAX_LEN,
  buildSearchRegex,
} from '../util/search.util.js';

export const searchProducts = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 12));
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const skip = (page - 1) * limit;

    if (!q) return res.status(200).json({ data: [], total: 0, breakdown: [] });

    if (q.length > SEARCH_QUERY_MAX_LEN) {
      return res.status(400).json({
        message: `Search query must be at most ${SEARCH_QUERY_MAX_LEN} characters`,
      });
    }

    const regex = buildSearchRegex(q);

    // Search across top-level fields and the {k, v} attributes array.
    // For attributes, match any attribute whose value matches the query.
    const filter = {
      $or: [
        { name:        regex },
        { brand:       regex },
        { description: regex },
        { category:    regex },
        { collection:  regex },  // was incorrectly 'collectionname'
        { finish:      regex },  // top-level field
        { tags:        regex },
        // attributes is [{k, v}] — search the value side
        { 'attributes.v': regex },
      ],
    };

    const select = 'name price images brand finish collection category';

    const results = await Promise.all(
      MODEL_REGISTRY.map(({ category, model }) =>
        Promise.all([
          model.find(filter).select(select).skip(skip).limit(limit).lean(),
          model.countDocuments(filter),
        ]).then(([docs, count]) => ({
          category,
          docs: docs.map(d => ({ ...d, category })),
          count,
        }))
      )
    );

    const data      = results.flatMap(r => r.docs);
    const total     = results.reduce((sum, r) => sum + r.count, 0);
    const breakdown = results.map(r => ({ category: r.category, total: r.count }));

    res.status(200).json({ data, total, breakdown });
  } catch (error) {
    next(error);
  }
};
