/**
 * normalize-catalog-text.js
 *
 * One-time clean-up for ALL products (every category): makes name, type, collection,
 * category and the spec fields (material, size, mounting_type, shape ...) use one
 * spelling, using the rules in src/util/textCase.util.js.
 *
 *   "CPVC ELBOW 15MM" -> "CPVC Elbow 15mm"      "WALL MOUNTED" -> "Wall Mounted"
 *
 * It only changes words that are ALL UPPERCASE or all lowercase. Mixed-case values such
 * as "Wall Hung WC" or "Basin Mixer" (which the chatbot matches exactly) are not touched.
 * Brands are handled by normalize-brands.js. Finish, SKU, tags and description are not touched.
 *
 * Run from the Backend_RAG-with-phone-otp-auth_3 folder:
 *   node normalize-catalog-text.js                  -> DRY RUN, prints a summary
 *   node normalize-catalog-text.js --apply          -> writes the changes
 *   node normalize-catalog-text.js --only=pipes     -> limit to one source_collection
 *   node normalize-catalog-text.js --details        -> also list every SKU in the dry run
 *   node normalize-catalog-text.js --map-type="CPVC ELBOW=CPVC Fittings"
 *        -> also renames a product type everywhere (type, category, attributes).
 *           Case-insensitive on the "from" side; can be given more than once.
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { smartCase } from './src/util/textCase.util.js';

dotenv.config();

const APPLY = process.argv.includes('--apply');
const DETAILS = process.argv.includes('--details');
const ONLY = (process.argv.find((a) => a.startsWith('--only=')) || '').split('=')[1] || '';

// --map-type="CPVC ELBOW=CPVC Fittings"  (repeatable)
const TYPE_MAP = new Map();
for (const arg of process.argv.filter((a) => a.startsWith('--map-type='))) {
  const spec = arg.slice('--map-type='.length).replace(/^"|"$/g, '');
  const i = spec.indexOf('=');
  if (i > 0) TYPE_MAP.set(spec.slice(0, i).trim().toLowerCase(), spec.slice(i + 1).trim());
}
const TYPE_FIELDS = new Set(['type', 'category_canonical']);

function tidyValue(field, value) {
  const mapped = TYPE_FIELDS.has(field) ? TYPE_MAP.get(value.trim().toLowerCase()) : undefined;
  return smartCase(mapped ?? value);
}

const FIELDS = [
  'name', 'type', 'collection', 'category_canonical',
  'material', 'size', 'pressure_rating', 'dimensions', 'length',
  'mounting_type', 'shape', 'tap_hole', 'tier', 'placement_type',
  'handle_type', 'body_type', 'configuration', 'installation_type',
  'flow_type', 'control_type', 'trap_type', 'rim_type', 'flushing_system',
  'rough_in_distance',
];
const ATTR_KEYS = new Set(FIELDS.filter((f) => !['name', 'collection', 'category_canonical'].includes(f)));

async function run() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set in .env');
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected. Mode: ${APPLY ? 'APPLY (writing changes)' : 'DRY RUN (no changes)'}${ONLY ? `  |  only: ${ONLY}` : ''}\n`);

  const products = mongoose.connection.db.collection('products');
  const docs = await products.find(ONLY ? { source_collection: ONLY } : {}).toArray();
  console.log(`Products scanned: ${docs.length}\n`);

  const summary = new Map(); // "field | from -> to" -> count
  let changedDocs = 0;

  for (const doc of docs) {
    const $set = {};

    for (const field of FIELDS) {
      if (typeof doc[field] !== 'string' || !doc[field].trim()) continue;
      const next = tidyValue(field, doc[field]);
      if (next !== doc[field]) {
        $set[field] = next;
        const key = `${field.padEnd(18)} "${doc[field]}"  ->  "${next}"`;
        summary.set(key, (summary.get(key) || 0) + 1);
      }
    }

    if (Array.isArray(doc.attributes)) {
      let attrChanged = false;
      const attributes = doc.attributes.map((a) => {
        if (!a || !ATTR_KEYS.has(a.k) || typeof a.v !== 'string') return a;
        const next = tidyValue(a.k, a.v);
        if (next === a.v) return a;
        attrChanged = true;
        return { ...a, v: next };
      });
      if (attrChanged) $set.attributes = attributes;
    }

    if (!Object.keys($set).length) continue;
    changedDocs += 1;
    if (DETAILS) console.log(`  ${doc.sku}: ${Object.keys($set).join(', ')}`);
    if (APPLY) await products.updateOne({ _id: doc._id }, { $set });
  }

  // Discount rules store a product type too ("Brand + line" rules). Keep them in step,
  // otherwise renaming a type would silently switch the discount off.
  const rules = mongoose.connection.db.collection('pricing_rules');
  const ruleChanges = [];
  for (const rule of await rules.find({ product_type: { $type: 'string', $ne: '' } }).toArray()) {
    const next = tidyValue('type', rule.product_type);
    if (next === rule.product_type) continue;
    ruleChanges.push(`rule ${rule._id} (${rule.brand}, ${rule.source_collection}): product_type "${rule.product_type}" -> "${next}"`);
    if (APPLY) {
      try {
        await rules.updateOne({ _id: rule._id }, { $set: { product_type: next } });
      } catch (err) {
        if (err.code === 11000) ruleChanges.push('   CONFLICT: an identical rule exists - delete one of the two in Admin > Pricing.');
        else throw err;
      }
    }
  }

  console.log('Changes (field, before -> after, number of products):');
  if (!summary.size) console.log('  none - everything already uses one spelling');
  [...summary.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .forEach(([key, count]) => console.log(`  ${key}   x${count}`));

  console.log('\nDiscount rule changes:');
  if (!ruleChanges.length) console.log('  none');
  ruleChanges.forEach((line) => console.log(`  ${line}`));

  console.log(
    APPLY
      ? `\nDone. Updated ${changedDocs} product(s).`
      : `\n${changedDocs} product(s) would change. Review the list above, then re-run with --apply.`,
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});