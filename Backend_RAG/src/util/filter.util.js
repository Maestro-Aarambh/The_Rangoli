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

export function presentationAttrOptions(key, values) {
  if (key !== 'mounting_type') return values;

  const set = new Set(values);
  if (set.has('Wall Mount') && set.has('Wall Mounted')) {
    set.delete('Wall Mount');
  }
  return [...set].sort((a, b) => String(a).localeCompare(String(b)));
}

/** Encode filter selection for URL: `type:Angle Valve` */
export function encodeFilterOrderToken(id, value) {
  return `${id}:${value}`;
}

export function parseFilterOrderToken(token) {
  const str = String(token ?? '');
  const i = str.indexOf(':');
  if (i <= 0) return null;
  const id = str.slice(0, i);
  const value = str.slice(i + 1);
  if (!id || !value) return null;
  return { id, value };
}

export function parseFilterOrderEntries(reqQuery) {
  return queryParamList(reqQuery.filterOrder)
    .map(parseFilterOrderToken)
    .filter(Boolean);
}

/** One Mongo clause per selected filter value (OR'd together when multiple). */
export function collectFilterClauses(reqQuery, fieldKeys, attrKeys) {
  const clauses = [];

  for (const key of fieldKeys) {
    if (!reqQuery[key]) continue;
    for (const value of queryParamList(reqQuery[key])) {
      clauses.push({ [key]: value });
    }
  }

  for (const key of attrKeys) {
    if (!reqQuery[key]) continue;
    for (const raw of queryParamList(reqQuery[key])) {
      const values = expandAttrFilterValues(key, [raw]);
      clauses.push({
        attributes: { $elemMatch: { k: key, v: { $in: values } } },
      });
    }
  }

  if (reqQuery.tag) {
    for (const tag of queryParamList(reqQuery.tag)) {
      clauses.push({ tags: tag });
    }
  }

  return clauses;
}

export function applyUnionCatalogFilters(query, clauses) {
  if (!clauses.length) return;
  if (clauses.length === 1) {
    Object.assign(query, clauses[0]);
    return;
  }
  query.$and = query.$and || [];
  query.$and.push({ $or: clauses });
}

export function applyPriceFilter(query, reqQuery) {
  if (!reqQuery.minPrice && !reqQuery.maxPrice) return;
  query.price = {};
  if (reqQuery.minPrice) query.price.$gte = parseFloat(reqQuery.minPrice);
  if (reqQuery.maxPrice) query.price.$lte = parseFloat(reqQuery.maxPrice);
}

function isValueStillActive(reqQuery, { id, value }) {
  if (id === 'tag') {
    return queryParamList(reqQuery.tag).includes(value);
  }
  if (!reqQuery[id]) return false;
  return queryParamList(reqQuery[id]).includes(value);
}

/** Selection order for ranking — most recently selected last = highest priority. */
export function resolveFilterOrder(reqQuery, fieldKeys, attrKeys) {
  const fromClient = parseFilterOrderEntries(reqQuery).filter((entry) =>
    isValueStillActive(reqQuery, entry)
  );

  const seen = new Set(fromClient.map((e) => encodeFilterOrderToken(e.id, e.value)));
  const fallback = [];

  for (const key of fieldKeys) {
    if (!reqQuery[key]) continue;
    for (const value of queryParamList(reqQuery[key])) {
      const token = encodeFilterOrderToken(key, value);
      if (!seen.has(token)) fallback.push({ id: key, value });
    }
  }
  for (const key of attrKeys) {
    if (!reqQuery[key]) continue;
    for (const value of queryParamList(reqQuery[key])) {
      const token = encodeFilterOrderToken(key, value);
      if (!seen.has(token)) fallback.push({ id: key, value });
    }
  }
  if (reqQuery.tag) {
    for (const value of queryParamList(reqQuery.tag)) {
      const token = encodeFilterOrderToken('tag', value);
      if (!seen.has(token)) fallback.push({ id: 'tag', value });
    }
  }

  return [...fromClient, ...fallback];
}

function productMatchesFilterEntry(entry, attrKeys) {
  if (entry.id === 'tag') {
    return { $in: [entry.value, { $ifNull: ['$tags', []] }] };
  }
  if (attrKeys.includes(entry.id)) {
    const values = expandAttrFilterValues(entry.id, [entry.value]);
    return {
      $gt: [
        {
          $size: {
            $filter: {
              input: { $ifNull: ['$attributes', []] },
              as: 'attr',
              cond: {
                $and: [
                  { $eq: ['$$attr.k', entry.id] },
                  { $in: ['$$attr.v', values] },
                ],
              },
            },
          },
        },
        0,
      ],
    };
  }
  return { $eq: [`$${entry.id}`, entry.value] };
}

function buildFilterPriorityExpr(filterOrder, attrKeys) {
  if (filterOrder.length <= 1) return null;

  return {
    $max: filterOrder.map((entry, index) => ({
      $cond: [productMatchesFilterEntry(entry, attrKeys), index, -1],
    })),
  };
}

export const CATALOG_SORT_MAP = {
  price_asc:  { price: 1,  _id: 1 },
  price_desc: { price: -1, _id: 1 },
  name_asc:   { name: 1,   _id: 1 },
};

function isRandomSort(sortKey) {
  return !sortKey || sortKey === 'random';
}

/** Deterministic shuffle — stable across pages for the same seed. */
function seededShuffle(items, seed) {
  const arr = items.slice();
  let state = (Math.abs(Number(seed)) || 1) % 2147483646;
  if (state === 0) state = 1;

  const next = () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };

  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildRandomOrderFields(seed) {
  const seedNum = Math.abs(Number(seed)) || 0;
  return {
    _rand: {
      $mod: [
        {
          $add: [
            {
              $convert: {
                input: { $substrCP: [{ $toString: '$_id' }, 14, 8] },
                to: 'long',
                onError: 0,
                onNull: 0,
              },
            },
            seedNum,
          ],
        },
        2147483647,
      ],
    },
  };
}

function selectToProjection(select) {
  return Object.fromEntries(
    String(select)
      .split(/\s+/)
      .filter(Boolean)
      .map((f) => [f, 1])
  );
}

/**
 * List catalog products with union (OR) filters and priority ranking.
 * Most recently selected filter matches appear first when multiple filters are active.
 */
export async function listCatalogProducts(model, {
  scope,
  reqQuery,
  fieldKeys,
  attrKeys,
  select,
  sortKey,
  page: pageRaw,
  limit: limitRaw,
}) {
  const query = { ...scope };
  applyPriceFilter(query, reqQuery);

  const clauses = collectFilterClauses(reqQuery, fieldKeys, attrKeys);
  applyUnionCatalogFilters(query, clauses);

  const filterOrder = resolveFilterOrder(reqQuery, fieldKeys, attrKeys);
  const useRandom = isRandomSort(sortKey);
  const catalogSort = CATALOG_SORT_MAP[sortKey] || (useRandom ? null : CATALOG_SORT_MAP.price_asc);
  const page = Math.max(1, parseInt(pageRaw, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(limitRaw, 10) || 16));
  const skip = (page - 1) * limit;
  const seed = Math.abs(parseInt(reqQuery?.seed, 10) || 0) % 2147483647;

  const priorityExpr = buildFilterPriorityExpr(filterOrder, attrKeys);
  const projection = selectToProjection(select);

  if (useRandom && !priorityExpr) {
    const idDocs = await model.find(query).select('_id').lean();
    const shuffled = seededShuffle(idDocs.map((d) => d._id), seed);
    const pageIds = shuffled.slice(skip, skip + limit);
    const total = shuffled.length;

    let data = [];
    if (pageIds.length) {
      const docs = await model.find({ _id: { $in: pageIds } }).select(select).lean();
      const order = new Map(pageIds.map((id, idx) => [String(id), idx]));
      data = docs.sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));
    }

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
  }

  if (!useRandom && !priorityExpr) {
    const [data, total] = await Promise.all([
      model.find(query).select(select).sort(catalogSort).skip(skip).limit(limit).lean(),
      model.countDocuments(query),
    ]);
    return { data, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
  }

  const pipeline = [{ $match: query }];
  const addFields = {};
  if (priorityExpr) addFields._filterPriority = priorityExpr;
  if (useRandom) Object.assign(addFields, buildRandomOrderFields(seed));
  if (Object.keys(addFields).length) pipeline.push({ $addFields: addFields });

  const sortStage = {};
  if (priorityExpr) sortStage._filterPriority = -1;
  if (useRandom) sortStage._rand = 1;
  else Object.assign(sortStage, catalogSort);
  pipeline.push({ $sort: sortStage });

  pipeline.push({
    $facet: {
      data: [
        { $skip: skip },
        { $limit: limit },
        { $project: { ...projection, _filterPriority: 0, _rand: 0 } },
      ],
      total: [{ $count: 'count' }],
    },
  });

  const [result] = await model.aggregate(pipeline);
  const data = result?.data ?? [];
  const total = result?.total?.[0]?.count ?? 0;
  return { data, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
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
