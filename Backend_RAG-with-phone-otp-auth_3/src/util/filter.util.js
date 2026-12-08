/**
 * Shared helpers for GET /:category/filters endpoints.
 * Only returns values that exist on at least one catalog document
 * (same $elemMatch logic used when filtering the product list).
 */

const FILTER_CACHE_MS = 5 * 60 * 1000;

const filterCacheRegistry = [];

/** In-memory filter cache factory (one instance per controller module). */
export function createFilterCache() {
  let cache = null;
  let cacheAt = 0;

  const api = {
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

  filterCacheRegistry.push(api);
  return api;
}

/** Call after catalogue mutations so filter option lists stay in sync. */
export function invalidateAllCatalogFilterCaches() {
  for (const cache of filterCacheRegistry) {
    cache.clear();
  }
}

export function sendFilterResponse(res, payload) {
  res.set('Cache-Control', 'no-store');
  return res.status(200).json(payload);
}

/** Collapse whitespace so "Stainless  Steel" and "Stainless Steel" merge in filters. */
function normalizeFilterValue(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

/** "Astral" beats "ASTRAL"/"astral"; mixed case beats all-lowercase. */
function spellingScore(text) {
  const hasLower = /[a-z]/.test(text);
  const hasUpper = /[A-Z]/.test(text);
  return (hasLower ? 2 : 0) + (hasLower && hasUpper ? 1 : 0);
}

/**
 * Merge values that differ only by letter case into ONE option.
 * Filter matching is case-insensitive, so the single option still finds every variant.
 */
export function mergeCaseVariants(values) {
  const groups = new Map();
  for (const value of values) {
    const text = normalizeFilterValue(value);
    if (!text) continue;
    const key = text.toLowerCase();
    const best = groups.get(key);
    if (!best || spellingScore(text) > spellingScore(best)) groups.set(key, text);
  }
  return [...groups.values()].sort((a, b) => String(a).localeCompare(String(b)));
}

/** Non-empty top-level field values (brand, finish, collection, …). */
export async function fieldDistinct(model, field, baseMatch = {}) {
  const values = await model.distinct(field, {
    ...baseMatch,
    [field]: { $exists: true, $nin: [null, ''] },
  });
  return mergeCaseVariants(values.filter(Boolean));
}

/**
 * Distinct attribute values for one {k,v} key.
 * Merges top-level document fields and attributes[] — admin create may use either.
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

  const fromAttrs = result.map((r) => r._id).filter(Boolean);
  const fromField = await fieldDistinct(model, key, baseMatch);

  return mergeCaseVariants([...fromField, ...fromAttrs]);
}

function whitespaceFlexibleRegex(value) {
  const normalized = normalizeFilterValue(value);
  if (!normalized) return null;
  const escaped = normalized.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped.replace(/\s+/g, '\\s+')}$`, 'i');
}

/** Match a top-level field (brand, finish, collection) ignoring letter case: "Astral" finds "ASTRAL". */
function fieldValueMatch(value) {
  const re = whitespaceFlexibleRegex(value);
  return re ? { $regex: re } : value;
}

function attrOrFieldMatchClause(key, values) {
  const list = [...new Set([].concat(values).map(normalizeFilterValue).filter(Boolean))];
  if (!list.length) return null;

  const orClauses = [];
  for (const val of list) {
    const re = whitespaceFlexibleRegex(val);
    if (!re) continue;
    orClauses.push({ [key]: { $regex: re } });
    orClauses.push({ attributes: { $elemMatch: { k: key, v: { $regex: re } } } });
  }
  if (!orClauses.length) return null;
  return orClauses.length === 1 ? orClauses[0] : { $or: orClauses };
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
      clauses.push({ [key]: fieldValueMatch(value) });
    }
  }

  for (const key of attrKeys) {
    if (!reqQuery[key]) continue;
    for (const raw of queryParamList(reqQuery[key])) {
      const values = expandAttrFilterValues(key, [raw]);
      const clause = attrOrFieldMatchClause(key, values);
      if (clause) clauses.push(clause);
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

/** AND across filter dimensions; OR within the same dimension (e.g. two brands). */
export function applyCatalogFilters(query, reqQuery, fieldKeys, attrKeys) {
  const andParts = [];

  for (const key of fieldKeys) {
    const values = queryParamList(reqQuery[key]);
    if (!values.length) continue;
    if (values.length === 1) {
      andParts.push({ [key]: fieldValueMatch(values[0]) });
    } else {
      andParts.push({ $or: values.map((v) => ({ [key]: fieldValueMatch(v) })) });
    }
  }

  for (const key of attrKeys) {
    if (!reqQuery[key]) continue;
    const orClauses = [];
    for (const raw of queryParamList(reqQuery[key])) {
      const values = expandAttrFilterValues(key, [raw]);
      const clause = attrOrFieldMatchClause(key, values);
      if (clause) orClauses.push(clause);
    }
    if (orClauses.length === 1) andParts.push(orClauses[0]);
    else if (orClauses.length > 1) andParts.push({ $or: orClauses });
  }

  if (reqQuery.tag) {
    const tags = queryParamList(reqQuery.tag);
    if (tags.length === 1) andParts.push({ tags: tags[0] });
    else if (tags.length > 1) andParts.push({ $or: tags.map((t) => ({ tags: t })) });
  }

  if (!andParts.length) return;
  if (andParts.length === 1) {
    Object.assign(query, andParts[0]);
    return;
  }
  query.$and = query.$and || [];
  query.$and.push(...andParts);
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
      $or: [
        { $in: [`$${entry.id}`, values] },
        {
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
        },
      ],
    };
  }
  return {
    $eq: [
      { $toLower: { $ifNull: [`$${entry.id}`, ''] } },
      String(entry.value ?? '').toLowerCase(),
    ],
  };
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
 * List catalog products with facet filters (AND across dimensions) and priority ranking.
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
  applyCatalogFilters(query, reqQuery, fieldKeys, attrKeys);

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
        { $project: projection },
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

    const clause = attrOrFieldMatchClause(key, values);
    if (!clause) continue;

    query.$and = query.$and || [];
    query.$and.push(clause);
  }
}