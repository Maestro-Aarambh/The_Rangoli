/**
 * Detect whether a product change requires re-embedding (Voyage).
 * Mirrors fields used in showroom-scripts/rag/product_builder.py.
 */

const RAG_TEXT_FIELDS = [
  'sku',
  'name',
  'brand',
  'collection',
  'source_collection',
  'type',
  'category_canonical',
  'finish',
  'finish_canonical',
  'finish_display',
  'price',
  'mounting_type',
  'handle_type',
  'body_type',
  'configuration',
  'installation_type',
  'shape',
  'dimensions',
  'tap_hole',
  'tier',
  'placement_type',
  'material',
  'flow_type',
  'control_type',
  'trap_type',
  'rim_type',
  'flushing_system',
  'rough_in_distance',
  'length',
  'size',
  'pressure_rating',
  'altSkus',
];

function normalizeRagValue(key, value) {
  if (value == null || value === '') return null;
  if (key === 'price') {
    const n = Number(value);
    return Number.isFinite(n) ? Math.round(n) : null;
  }
  if (key === 'altSkus') {
    const arr = Array.isArray(value) ? value : [];
    return arr
      .map((s) => String(s).trim())
      .filter(Boolean)
      .sort()
      .join('|');
  }
  const text = String(value).trim().replace(/\s+/g, ' ');
  return text || null;
}

function ragFieldValue(doc, key) {
  return normalizeRagValue(key, doc?.[key]);
}

/** True when embedding_text or advisor_context would change. */
export function hasRagRelevantChanges(before, after) {
  if (!before) return true;
  if (!after) return false;
  return RAG_TEXT_FIELDS.some(
    (key) => ragFieldValue(before, key) !== ragFieldValue(after, key)
  );
}
