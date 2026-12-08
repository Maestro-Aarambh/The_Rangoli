/**
 * fix-pricing-rules.js
 *
 * One-time clean-up of the discount rules already saved in MongoDB.
 *   - shows the indexes on pricing_rules (an old unique index is what blocks a 2nd
 *     rule such as "Astral + CPVC Pipes" with "A rule for this brand/line already exists")
 *   - gives every rule the catalogue's spelling of its brand and pipe type
 *       ("ASTRAL" -> "Astral",  "CPVC ELBOW" -> the spelling the catalogue uses)
 *   - merges rules that are really the same rule (keeps the most recently edited one)
 *   - drops the old unique indexes and builds the new case-insensitive one
 *
 * Run from the Backend_RAG-with-phone-otp-auth_3 folder:
 *   node fix-pricing-rules.js            -> DRY RUN, prints what would change
 *   node fix-pricing-rules.js --apply    -> backs up pricing_rules to a .json file, then writes the changes
 *   node fix-pricing-rules.js --restore pricing_rules.backup-XXXX.json
 *                                        -> puts the rules back exactly as they were in that backup
 *
 * Uses MONGO_URI (and optional MONGO_DB, default RangoliRAG) from .env. Safe to run more than once.
 */

import fs from 'node:fs';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { normKey } from './src/util/ruleMatch.util.js';
import { tidyBrand, PREFERRED_BRANDS } from './src/util/brand.util.js';

dotenv.config();
const APPLY = process.argv.includes('--apply');

function spellingScore(text) {
  const hasLower = /[a-z]/.test(text);
  const hasUpper = /[A-Z]/.test(text);
  return (hasLower ? 2 : 0) + (hasLower && hasUpper ? 1 : 0);
}

function pickSpelling(rows) {
  // rows: [{_id: spelling, count}]
  return [...rows].sort(
    (a, b) => spellingScore(b._id) - spellingScore(a._id) || b.count - a.count || a._id.localeCompare(b._id),
  )[0]?._id;
}

const EJSON = mongoose.mongo.BSON.EJSON; // keeps ObjectIds and dates intact in the backup file

async function restoreFromBackup(rules, file) {
  const docs = EJSON.parse(fs.readFileSync(file, 'utf8'));
  if (!Array.isArray(docs)) throw new Error('Backup file is not a list of rules.');
  console.log(`Restoring ${docs.length} rule(s) from ${file} ...`);
  // old unique indexes would reject the restore of legacy rows, so drop them first
  for (const idx of await rules.indexes()) {
    if (idx.name !== '_id_') await rules.dropIndex(idx.name);
  }
  await rules.deleteMany({});
  if (docs.length) {
    // brand_key / product_type_key are recomputed so the new index still works
    await rules.insertMany(
      docs.map((d) => ({ ...d, brand_key: normKey(d.brand), product_type_key: normKey(d.product_type) })),
    );
  }
  const { default: PricingRule } = await import('./src/models/pricingRule.model.js');
  await PricingRule.syncIndexes();
  console.log('Restored. Restart the backend.');
}

async function run() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set in .env');
  // Same database the app uses (see src/config/database.js)
  const dbName = process.env.MONGO_DB || 'RangoliRAG';
  await mongoose.connect(process.env.MONGO_URI, { dbName, serverSelectionTimeoutMS: 8000 });
  console.log(`Connected to database "${dbName}". Mode: ${APPLY ? 'APPLY (writing changes)' : 'DRY RUN (no changes)'}\n`);

  const db = mongoose.connection.db;
  const products = db.collection('products');
  const rules = db.collection('pricing_rules');

  const restoreAt = process.argv.indexOf('--restore');
  if (restoreAt !== -1) {
    const file = process.argv[restoreAt + 1];
    if (!file) throw new Error('Usage: node fix-pricing-rules.js --restore <backup-file.json>');
    await restoreFromBackup(rules, file);
    await mongoose.disconnect();
    return;
  }

  console.log('Indexes on pricing_rules:');
  for (const idx of await rules.indexes()) {
    console.log(`  ${idx.name}  ${JSON.stringify(idx.key)}${idx.unique ? '  [UNIQUE]' : ''}`);
  }

  // ---- catalogue spellings --------------------------------------------------
  const brandRows = await products
    .aggregate([
      { $match: { brand: { $type: 'string', $ne: '' } } },
      { $group: { _id: '$brand', count: { $sum: 1 } } },
    ])
    .toArray();
  const brandSpelling = new Map();
  const byKey = new Map();
  for (const r of brandRows) {
    const k = normKey(r._id);
    if (!byKey.has(k)) byKey.set(k, []);
    byKey.get(k).push({ _id: tidyBrand(r._id), count: r.count });
  }
  for (const [k, list] of byKey) brandSpelling.set(k, PREFERRED_BRANDS[k] || pickSpelling(list));

  const typeRows = await products
    .aggregate([
      { $match: { source_collection: 'pipes', type: { $type: 'string', $ne: '' } } },
      { $group: { _id: '$type', count: { $sum: 1 } } },
    ])
    .toArray();
  const typeSpelling = new Map();
  const typeByKey = new Map();
  for (const r of typeRows) {
    const k = normKey(r._id);
    if (!typeByKey.has(k)) typeByKey.set(k, []);
    typeByKey.get(k).push({ _id: tidyBrand(r._id), count: r.count });
  }
  for (const [k, list] of typeByKey) typeSpelling.set(k, pickSpelling(list));

  // ---- plan -----------------------------------------------------------------
  const all = await rules.find({}).toArray();
  const planned = all.map((r) => {
    const brand = brandSpelling.get(normKey(r.brand)) || tidyBrand(r.brand);
    const coll = r.scope === 'brand_line' ? normKey(r.source_collection) : undefined;
    const type = r.scope === 'brand_line' && r.product_type
      ? (typeSpelling.get(normKey(r.product_type)) || tidyBrand(r.product_type))
      : null;
    return {
      r,
      brand,
      coll,
      type,
      key: [r.scope, normKey(brand), coll || '', normKey(type)].join('|'),
    };
  });

  const groups = new Map();
  for (const p of planned) {
    if (!groups.has(p.key)) groups.set(p.key, []);
    groups.get(p.key).push(p);
  }

  const toDelete = [];
  const toUpdate = [];
  console.log('\nRules:');
  for (const list of groups.values()) {
    list.sort((a, b) => new Date(b.r.updatedAt || 0) - new Date(a.r.updatedAt || 0));
    const [keep, ...dups] = list;
    const where = keep.r.scope === 'brand' ? 'all lines' : `${keep.coll}${keep.type ? ` / ${keep.type}` : ''}`;
    console.log(`  KEEP  "${keep.r.brand}" -> "${keep.brand}"  [${where}]  ${keep.r.discountPercent}%`);
    toUpdate.push(keep);
    for (const d of dups) {
      console.log(`  MERGE (delete duplicate) "${d.r.brand}"  [${where}]  ${d.r.discountPercent}%  <- keeps the newer ${keep.r.discountPercent}% rule`);
      toDelete.push(d.r._id);
    }
  }

  if (APPLY) {
    const backupFile = `pricing_rules.backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
    fs.writeFileSync(backupFile, EJSON.stringify(all, null, 2, { relaxed: false }));
    console.log(`\nBackup saved: ${backupFile}  (${all.length} rule(s))`);
    if (toDelete.length) await rules.deleteMany({ _id: { $in: toDelete } });
    for (const p of toUpdate) {
      const set = {
        brand: p.brand,
        brand_key: normKey(p.brand),
        product_type_key: normKey(p.type),
        product_type: p.type,
      };
      if (p.coll !== undefined) set.source_collection = p.coll;
      await rules.updateOne({ _id: p.r._id }, { $set: set });
    }

    // drop every old index except _id, then build the new one from the model
    for (const idx of await rules.indexes()) {
      if (idx.name !== '_id_') await rules.dropIndex(idx.name);
    }
    const { default: PricingRule } = await import('./src/models/pricingRule.model.js');
    await PricingRule.syncIndexes();
    console.log('\nIndexes now:');
    for (const idx of await rules.indexes()) console.log(`  ${idx.name}  ${JSON.stringify(idx.key)}${idx.unique ? '  [UNIQUE]' : ''}`);
    console.log(`\nDone. Kept ${toUpdate.length} rule(s), removed ${toDelete.length} duplicate(s).`);
  } else {
    console.log(`\nDry run only: would keep ${toUpdate.length} rule(s), remove ${toDelete.length} duplicate(s), and rebuild indexes.`);
    console.log('Re-run with --apply to write these changes.');
  }

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});