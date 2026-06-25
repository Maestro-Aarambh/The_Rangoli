/** Max characters accepted for catalog search queries. */
export const SEARCH_QUERY_MAX_LEN = 100;

/** Ignore single-character queries — avoids a DB hit on every first keystroke. */
export const SEARCH_MIN_QUERY_LEN = 2;

/** Wait for typing to pause before running search (per IP, server-side coalesce). */
export const SEARCH_DEBOUNCE_MS = 400;

/** Escape user input before building a RegExp (prevents ReDoS via metacharacters). */
export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Normalize plural tokens (mixers → mixer, basins → basin). */
export function stemToken(token) {
  const t = String(token || '').toLowerCase();
  if (t.length >= 4 && t.endsWith('s') && !t.endsWith('ss') && !t.endsWith('us')) {
    return t.slice(0, -1);
  }
  return t;
}

/** Match singular or plural form of one token. */
export function tokenToFlexibleRegex(token) {
  const stem = escapeRegex(stemToken(token));
  return new RegExp(`\\b${stem}s?\\b`, 'i');
}

export function buildSearchRegex(query) {
  return new RegExp(escapeRegex(query), 'i');
}

const SEARCH_FIELDS = [
  'name',
  'brand',
  'description',
  'category',
  'collection',
  'source_collection',
  'category_canonical',
  'finish_display',
  'attributes.v',
];

/**
 * Mongo filter: every query token must match at least one searchable field.
 * Tokens match singular or plural (basin/basins, mixer/mixers).
 */
export function buildSearchFilter(query) {
  const tokens = query.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return { _id: { $exists: false } };
  }

  const tokenConditions = tokens.map((token) => ({
    $or: SEARCH_FIELDS.map((field) => ({
      [field]: tokenToFlexibleRegex(token),
    })),
  }));

  return tokenConditions.length === 1 ? tokenConditions[0] : { $and: tokenConditions };
}

function queryHasAccessoryTerm(query) {
  return query
    .toLowerCase()
    .split(/\s+/)
    .some((token) => ACCESSORY_WORD.test(token));
}

/** True when the query names a product type (basin → basins, shower → showers). */
export function queryMatchesCategory(query, category) {
  const cat = String(category || '').toLowerCase();
  const catStem = cat.endsWith('s') ? cat.slice(0, -1) : cat;
  const tokens = query.toLowerCase().trim().split(/\s+/).filter(Boolean);

  return tokens.some((token) => {
    const tStem = stemToken(token);
    return catStem === tStem || cat.startsWith(tStem) || tStem.startsWith(catStem);
  });
}

const ACCESSORY_WORD =
  /\b(mixer|mixers|tap|taps|faucet|faucets|spout|shower|column|panel|jet|jets|head|heads|arm|kits?)\b/i;

/** Higher score = rank earlier in merged results. */
export function scoreSearchResult(product, query, category) {
  const q = query.toLowerCase().trim();
  const tokens = q.split(/\s+/).filter(Boolean);
  const name = (product.name || '').toLowerCase();
  const cat = (category || product.category || '').toLowerCase();
  const accessorySearch = queryHasAccessoryTerm(q);

  let score = 0;

  if (accessorySearch) {
    if (cat === 'faucets') score += 900;
    if (tokens.every((token) => tokenToFlexibleRegex(token).test(name))) {
      score += 250;
    }
  } else if (tokens.length === 1 && queryMatchesCategory(tokens[0], cat)) {
    score += 1000;
  }

  const phrasePattern = tokens.map((token) => tokenToFlexibleRegex(token).source).join('.*?');
  if (new RegExp(phrasePattern, 'i').test(name)) score += 150;

  if (name === q) score += 400;
  else if (name.startsWith(q)) score += 200;
  else if (tokens.length === 1 && tokenToFlexibleRegex(tokens[0]).test(name)) score += 120;
  else if (tokens.some((token) => tokenToFlexibleRegex(token).test(name))) score += 40;

  if (
    !accessorySearch &&
    !queryMatchesCategory(q, cat) &&
    tokens.some((token) => tokenToFlexibleRegex(token).test(name)) &&
    ACCESSORY_WORD.test(name)
  ) {
    score += 60;
  }

  return score;
}

/** Max docs pulled per category before global rank + pagination. */
export const SEARCH_FETCH_CAP = 250;
