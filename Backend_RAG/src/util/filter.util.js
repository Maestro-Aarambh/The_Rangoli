/**
 * Shared helpers for GET /:category/filters endpoints.
 * Only returns values that exist on at least one catalog document
 * (same $elemMatch logic used when filtering the product list).
 */

const FILTER_CACHE_MS = 5 * 60 * 1000;

/** In-memory filter cache factory (one instance per controller module). */
export function createFilterCache() {
  let cache = null;
  let cacheAt = 0;

  return {
    get() {
      if (cache && Date.now() - cacheAt < FILTER_CACHE_MS) return cache;
      return null;
    },
    set(data) {
      cache = data;
      cacheAt = Date.now();
    },
    clear() {
      cache = null;
      cacheAt = 0;
    },
  };
}

export function sendFilterResponse(res, payload) {
  res.set('Cache-Control', 'public, max-age=300');
  return res.status(200).json(payload);
}

/** Non-empty top-level field values (brand, finish, collection, …). */
export async function fieldDistinct(model, field, baseMatch = {}) {
  const values = await model.distinct(field, {
    ...baseMatch,
    [field]: { $exists: true, $nin: [null, ''] },
  });
  return values.filter(Boolean).sort((a, b) => String(a).localeCompare(String(b)));
}

/**
 * Distinct attribute values for one {k,v} key.
 * Only includes values present on documents that would match a list filter.
 */
export async function attrDistinct(model, key, baseMatch = {}) {
  const result = await model.aggregate([
    {
      $match: {
        ...baseMatch,
        attributes: {
          $elemMatch: {
            k: key,
            v: { $exists: true, $nin: [null, ''] },
          },
        },
      },
    },
    { $unwind: '$attributes' },
    {
      $match: {
        'attributes.k': key,
        'attributes.v': { $exists: true, $nin: [null, ''] },
      },
    },
    {
      $group: {
        _id: { $trim: { input: { $toString: '$attributes.v' } } },
        count: { $sum: 1 },
      },
    },
    { $match: { count: { $gt: 0 }, _id: { $ne: '' } } },
    { $sort: { _id: 1 } },
  ]);

  return result.map((r) => r._id).filter(Boolean);
}

export async function priceRange(model, baseMatch = {}) {
  const [row] = await model.aggregate([
    { $match: { ...baseMatch, price: { $gt: 0 } } },
    { $group: { _id: null, min: { $min: '$price' }, max: { $max: '$price' } } },
  ]);
  return { min: row?.min ?? 0, max: row?.max ?? 0 };
}

export function queryParamList(value) {
  if (value == null || value === '') return [];
  const flatten = (entry) =>
    String(entry)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  if (Array.isArray(value)) return value.flatMap(flatten);
  if (typeof value === 'object') return Object.values(value).flatMap(flatten);
  return flatten(value);
}

export function applyAttributeFilters(query, reqQuery, attrKeys) {
  for (const key of attrKeys) {
    if (!reqQuery[key]) continue;

    const values = expandAttrFilterValues(key, queryParamList(reqQuery[key]));
    if (!values.length) continue;

    query.$and = query.$and || [];
    query.$and.push({
      attributes: { $elemMatch: { k: key, v: { $in: values } } },
    });
  }
}

/** Known spelling variants — expand filter query so one option matches all aliases. */
const ATTR_VALUE_ALIASES = {
  mounting_type: {
    'Wall Mount': ['Wall Mount', 'Wall Mounted'],
    'Wall Mounted': ['Wall Mount', 'Wall Mounted'],
  },
};

export function expandAttrFilterValues(key, values) {
  const list = [].concat(values).filter(Boolean);
  const aliases = ATTR_VALUE_ALIASES[key];
  if (!aliases) return list;

  const expanded = new Set(list);
  for (const value of list) {
    (aliases[value] || []).forEach((v) => expanded.add(v));
  }
  return [...expanded];
}

/** Hide redundant labels when aliases point at the same products. */
export function presentationAttrOptions(key, values) {
  if (key !== 'mounting_type') return values;

  const set = new Set(values);
  if (set.has('Wall Mount') && set.has('Wall Mounted')) {
    set.delete('Wall Mount');
  }
  return [...set].sort((a, b) => String(a).localeCompare(String(b)));
}
