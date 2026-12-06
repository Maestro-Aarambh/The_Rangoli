/**
 * src/util/brand.util.js
 *
 * One spelling per brand ("Astral" and "ASTRAL" must be the same brand).
 *
 *  - tidyBrand()            trims + collapses whitespace
 *  - canonicalizeBrand()    used when a product is saved: returns the spelling
 *                           the catalogue already uses for that brand
 *  - planBrandUnification() pure helper used by normalize-brands.js (existing data)
 *
 * PREFERRED_BRANDS must match _BRAND_ALIASES in aqua-service/rag_lc/filter_extractor.py,
 * because the chatbot filters products with an exact brand match.
 */

export const PREFERRED_BRANDS = {
  azaro: 'Azaro',
  parryware: 'Parryware',
  cera: 'CERA',
  supreme: 'Supreme',
  astral: 'Astral',
};

export function tidyBrand(raw) {
  return String(raw ?? '').trim().replace(/\s+/g, ' ');
}

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Canonical spelling for a brand typed by an admin.
 * 1. a known brand -> its preferred spelling
 * 2. a brand already in the catalogue (any casing) -> its most-used spelling
 * 3. a new brand -> the tidied text as typed
 * @param {string} raw
 * @param {Map<string,string>} [cache] optional per-request cache (bulk uploads)
 */
export async function canonicalizeBrand(raw, cache = null) {
  const tidy = tidyBrand(raw);
  if (!tidy) return '';
  const key = tidy.toLowerCase();
  if (cache?.has(key)) return cache.get(key);

  let result = PREFERRED_BRANDS[key] || null;

  if (!result) {
    const { default: Product } = await import('../models/product.model.js');
    const rows = await Product.aggregate([
      { $match: { brand: { $regex: new RegExp(`^${escapeRegex(tidy)}$`, 'i') } } },
      { $group: { _id: '$brand', count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 1 },
    ]);
    result = rows[0]?._id ? tidyBrand(rows[0]._id) : tidy;
  }

  cache?.set(key, result);
  return result;
}

/**
 * Decide the canonical spelling for every brand group (case-insensitive).
 * @param {{_id: string, count: number}[]} rows distinct brand spellings with counts
 * @returns {{ changes: {from: string, to: string, count: number}[],
 *             canonicalByKey: Map<string,string> }}
 */
export function planBrandUnification(rows) {
  const groups = new Map();
  for (const row of rows) {
    const spelling = String(row._id ?? '');
    const key = tidyBrand(spelling).toLowerCase();
    if (!key) continue;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ spelling, count: row.count || 0 });
  }

  const canonicalByKey = new Map();
  const changes = [];

  for (const [key, spellings] of groups) {
    const sorted = [...spellings].sort(
      (a, b) => b.count - a.count || a.spelling.localeCompare(b.spelling),
    );
    const canonical = PREFERRED_BRANDS[key] || tidyBrand(sorted[0].spelling);
    canonicalByKey.set(key, canonical);

    for (const s of spellings) {
      if (s.spelling !== canonical) {
        changes.push({ from: s.spelling, to: canonical, count: s.count });
      }
    }
  }

  changes.sort((a, b) => a.to.localeCompare(b.to) || a.from.localeCompare(b.from));
  return { changes, canonicalByKey };
}