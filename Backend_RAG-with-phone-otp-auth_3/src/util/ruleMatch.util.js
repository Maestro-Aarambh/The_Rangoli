/**
 * src/util/ruleMatch.util.js
 *
 * ONE definition of "same brand / same line / same product type" for pricing rules.
 * Dependency-free on purpose so it can be unit-tested and reused anywhere.
 *
 *   normKey("  ASTRAL ")      -> "astral"
 *   normKey("CPVC  Elbow")    -> "cpvc elbow"
 *   normKey("cpvc ELBOW")     -> "cpvc elbow"
 *
 * Every comparison and every uniqueness check in the pricing system goes through
 * normKey(), so "Astral"/"ASTRAL"/"astral " and "CPVC Elbow"/"CPVC ELBOW" are
 * always the same thing - for every brand and every product type, present and future.
 */

export function normKey(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/** Attach pre-computed comparison keys to a rule (cheap; done once per cache load). */
export function withRuleKeys(rule) {
  return {
    ...rule,
    _brandKey: normKey(rule.brand),
    _collKey: normKey(rule.source_collection),
    _typeKey: normKey(rule.product_type),
  };
}

function newer(a, b) {
  if (!a) return b;
  const ta = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
  const tb = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
  return tb > ta ? b : a;
}

/**
 * Pick the most specific active rule for a product:
 *   1. brand + line + product type   (e.g. Astral / pipes / CPVC Elbow)
 *   2. brand + line                  (e.g. Astral / pipes)
 *   3. whole brand                   (e.g. Astral)
 * If several rules tie at the same level (legacy duplicates), the most recently edited wins.
 *
 * @param {object} product   catalogue product (brand, source_collection|category, type)
 * @param {object[]} rules   active rules already passed through withRuleKeys()
 */
export function pickBrandRule(product, rules) {
  const brand = normKey(product?.brand);
  if (!brand) return null;

  const coll = normKey(product.source_collection || product.category);
  const type = normKey(product.type);

  let typeMatch = null;
  let lineMatch = null;
  let brandMatch = null;

  for (const r of rules) {
    if (r._brandKey !== brand) continue;

    if (r.scope === 'brand_line') {
      if (r._collKey !== coll) continue;
      if (r._typeKey) {
        if (r._typeKey === type) typeMatch = newer(typeMatch, r);
      } else {
        lineMatch = newer(lineMatch, r);
      }
    } else if (r.scope === 'brand') {
      brandMatch = newer(brandMatch, r);
    }
  }

  return typeMatch || lineMatch || brandMatch || null;
}