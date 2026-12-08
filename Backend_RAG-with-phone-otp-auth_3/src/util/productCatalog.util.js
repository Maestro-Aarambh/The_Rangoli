/**
 * Normalize and validate admin product create/update payloads.
 */

import { getSourceLines, getSpecFieldsMap } from '../services/catalogCategory.service.js';
import { smartCase } from './textCase.util.js';

export const SOURCE_COLLECTIONS = [
  { value: 'faucets', label: 'Faucets' },
  { value: 'basins', label: 'Basins' },
  { value: 'showers', label: 'Showers' },
  { value: 'sanitarywares', label: 'Sanitaryware' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'pipes', label: 'Pipes' },
];

const VALID_SOURCES_FALLBACK = new Set(SOURCE_COLLECTIONS.map((s) => s.value));

function getValidSources() {
  const lines = getSourceLines();
  if (lines.length) return new Set(lines);
  return VALID_SOURCES_FALLBACK;
}

function getSpecFieldsForSource(source) {
  const fromDb = getSpecFieldsMap()[source];
  if (fromDb?.length) return fromDb;
  return SPEC_FIELDS[source] || [];
}

const FINISH_MAP = {
  white: ['white', 'White'],
  'ivory / cream': ['ivory', 'Ivory / Cream'],
  'matte black': ['matte_black', 'Matte Black'],
  'matte black / aztec black': ['aztec_black', 'Matte Black / Aztec Black'],
  'shiny black': ['shiny_black', 'Shiny Black'],
  black: ['black', 'Black'],
  chrome: ['chrome', 'Chrome'],
  'deep rose gold': ['deep_rose_gold', 'Deep Rose Gold'],
  'pvd gold': ['pvd_gold', 'PVD Gold'],
  green: ['green', 'Green'],
  'gun metal': ['gun_metal', 'Gun Metal'],
  'ss brushed': ['ss_brushed', 'SS Brushed'],
  'stainless steel': ['stainless_steel', 'Stainless Steel'],
};

const CATEGORY_BY_TYPE = {
  faucets: {
    'Basin Mixer': 'Basin Mixer',
    'Basin Tap': 'Basin Tap',
    'Bib Cock': 'Bib Cock',
    'Angle Valve': 'Angle Valve',
    'Angle Cock': 'Angle Valve',
    Diverter: 'Diverter',
    'Flush Cock': 'Flush Cock',
    'Pillar Cock': 'Pillar Cock',
    'Wall Mixer': 'Wall Mixer',
    'Wall Spout': 'Wall Spout',
    'Sink Mixer': 'Sink Mixer',
    'Sink Cock': 'Sink Cock',
    'Stop Cock': 'Stop Cock',
  },
  showers: {
    'Hand Shower': 'Hand Shower',
    'Overhead Shower': 'Overhead Shower',
    'Body Jet': 'Body Jet',
    'Shower Column': 'Shower Column',
    'Shower Panel': 'Shower Panel',
  },
  accessories: {
    'Connection Pipe': 'Plumbing Accessory',
    'Health Faucet': 'Plumbing Accessory',
    'Hand Shower': 'Plumbing Accessory',
    Grating: 'Plumbing Accessory',
  },
  pipes: {
    'PVC Pipe': 'Pipe',
    'CPVC Pipe': 'Pipe',
  },
};

const SOURCE_FALLBACK_CATEGORY = {
  basins: 'Basin',
  faucets: 'Faucet',
  sanitarywares: 'Sanitaryware',
  showers: 'Shower Fitting',
  accessories: 'Plumbing Accessory',
  pipes: 'Pipe',
};

const SPEC_FIELDS = {
  faucets: ['mounting_type', 'handle_type', 'body_type', 'configuration', 'installation_type'],
  basins: ['mounting_type', 'shape', 'dimensions', 'tap_hole', 'tier', 'placement_type'],
  showers: ['mounting_type', 'material', 'flow_type', 'dimensions', 'shape', 'control_type'],
  sanitarywares: ['mounting_type', 'trap_type', 'rim_type', 'flushing_system', 'rough_in_distance', 'dimensions'],
  accessories: ['material', 'dimensions', 'length', 'size'],
  pipes: ['material', 'size', 'pressure_rating'],
};

export function normalizeSku(sku) {
  return sku ? String(sku).trim().toUpperCase() : '';
}

function mapFinish(raw) {
  const text = String(raw || 'Chrome').trim();
  const key = text.toLowerCase();
  const mapped = FINISH_MAP[key];
  if (mapped) {
    return { finish: text, finish_canonical: mapped[0], finish_display: mapped[1] };
  }
  const canonical = key.replace(/\s+/g, '_') || 'chrome';
  return { finish: text, finish_canonical: canonical, finish_display: text || 'Chrome' };
}

function inferCategory(source, type, explicit) {
  if (explicit?.trim()) return explicit.trim();
  const bySource = CATEGORY_BY_TYPE[source] || {};
  if (type && bySource[type]) return bySource[type];
  if (type?.trim()) return type.trim();
  return SOURCE_FALLBACK_CATEGORY[source] || 'Product';
}

function normalizeSpecText(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function buildAttributes(body, source) {
  const tidy = smartCase;
  const keys = ['type', ...getSpecFieldsForSource(source)];
  const attrs = [];
  const seen = new Set();
  for (const key of keys) {
    if (seen.has(key)) continue;
    seen.add(key);
    const val = body[key];
    const normalized = tidy(val);
    if (normalized) {
      attrs.push({ k: key, v: normalized });
    }
  }
  return attrs;
}

function parseImages(input) {
  if (Array.isArray(input)) {
    return input.map((u) => String(u).trim()).filter(Boolean);
  }
  if (typeof input === 'string') {
    return input.split(/[\n,]+/).map((u) => u.trim()).filter(Boolean);
  }
  return [];
}

/**
 * Resolve images for create/update. Empty string on update keeps existing URLs
 * (file uploads are merged separately in the controller).
 */
export function resolveProductImages(body, existing = null) {
  if (body.images === undefined) {
    return [...(existing?.images || [])];
  }
  if (Array.isArray(body.images)) {
    return parseImages(body.images);
  }
  if (typeof body.images === 'string') {
    if (existing && body.images.trim() === '') {
      return [...(existing.images || [])];
    }
    return parseImages(body.images);
  }
  return existing?.images || [];
}

function parsePrice(value) {
  if (typeof value === 'number' && !Number.isNaN(value) && value >= 0) return Math.round(value);
  if (typeof value === 'string') {
    const match = value.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
    if (match) return Math.round(parseFloat(match[1]));
  }
  return null;
}

/** Strip Mongo + heavy RAG fields for change-log snapshots. */
export function snapshotProduct(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : { ...doc };
  delete plain.__v;
  return plain;
}

export function validateProductInput(body, { partial = false } = {}) {
  const errors = [];
  const source = body.source_collection?.trim();

  if (!partial && !source) errors.push('source_collection is required.');
  if (source && !getValidSources().has(source)) errors.push('Invalid source_collection.');

  if (!partial && !body.name?.trim()) errors.push('name is required.');
  if (!partial && !body.sku?.trim()) errors.push('sku is required.');
  if (!partial && !body.brand?.trim()) errors.push('brand is required.');

  const price = body.price != null && body.price !== '' ? parsePrice(body.price) : null;
  if (!partial && (price == null || price < 0)) errors.push('price must be a non-negative number.');
  if (partial && body.price != null && body.price !== '' && (price == null || price < 0)) {
    errors.push('price must be a non-negative number.');
  }

  return { errors, price: price ?? undefined };
}

export function buildProductDocument(body, existing = null) {
  const source = (body.source_collection || existing?.source_collection || '').trim();
  const sku = normalizeSku(body.sku ?? existing?.sku);
  const defaultFinish = source === 'pipes' ? 'N/A' : 'Chrome';
  const finishParts = mapFinish(body.finish ?? existing?.finish ?? defaultFinish);
  // All categories: one spelling per word ("CPVC Elbow 15mm"), see textCase.util.js
  const tidy = smartCase;
  const type = tidy(body.type ?? existing?.type ?? '');
  const explicitCategory = body.category_canonical ?? existing?.category_canonical;
  const category = inferCategory(
    source,
    type,
    explicitCategory ? smartCase(explicitCategory) : explicitCategory
  );

  const price = body.price != null ? parsePrice(body.price) : parsePrice(existing?.price);

  const doc = {
    ...(existing ? snapshotProduct(existing) : {}),
    sku,
    name: smartCase(body.name ?? existing?.name ?? ''),
    brand: String(body.brand ?? existing?.brand ?? '').trim(),
    collection: smartCase(body.collection ?? existing?.collection ?? ''),
    description: String(body.description ?? existing?.description ?? '').trim(),
    source_collection: source,
    type,
    category_canonical: category,
    price,
    images: resolveProductImages(body, existing),
    is_visible: body.is_visible !== false && body.is_visible !== 'false',
    is_concealed_part: Boolean(body.is_concealed_part),
    ...finishParts,
  };

  for (const key of getSpecFieldsForSource(source)) {
    const normalized = tidy(body[key]);
    if (normalized) {
      doc[key] = normalized;
    }
  }

  doc.attributes = buildAttributes({ ...existing, ...body, type }, source);

  if (existing) {
    doc._id = existing._id;
    doc.createdAt = existing.createdAt;
  }

  return doc;
}

export function productForAdminResponse(doc) {
  if (!doc) return doc;
  const plain = snapshotProduct(doc);
  delete plain.embedding;
  delete plain.embedding_text;
  delete plain.advisor_context;
  delete plain.embedding_model;
  return plain;
}

export { getValidSources, SPEC_FIELDS };