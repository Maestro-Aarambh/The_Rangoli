/**
 * fix-sku-records.js
 *
 * Fixes two DB problems found during image upload:
 *
 *  1. Comma-separated SKUs  — e.g. sku: "T132DA1, G5814A1"
 *     Splits the document into one record per SKU, each with the same
 *     product data. Set SPLIT_INTO_MULTIPLE = false to instead just
 *     keep the first SKU and discard the rest.
 *
 *  2. N/A SKUs — sku: "N/A" (junk records)
 *     Deletes them from the collection.
 *
 * Run from your Backend folder:
 *   node fix-sku-records.js
 *
 * ── Options ─────────────────────────────────────────────────────────────────
 *   DRY_RUN              — true = preview only, no DB changes
 *   SPLIT_INTO_MULTIPLE  — true  = create one document per SKU (recommended)
 *                          false = keep first SKU, drop the rest
 * ────────────────────────────────────────────────────────────────────────────
 */

import dotenv   from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

// ── Config ────────────────────────────────────────────────────────────────────
const DRY_RUN             = false; // true = no DB changes
const SPLIT_INTO_MULTIPLE = true;  // true = one doc per SKU (recommended)
// ─────────────────────────────────────────────────────────────────────────────

async function run() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB\n');

  const col = mongoose.connection.db.collection('faucets');

  // ── Find all problematic records ──────────────────────────────────────────
  const allDocs = await col.find({}).toArray();

  const commaDocs = allDocs.filter(d => typeof d.sku === 'string' && d.sku.includes(','));
  const naaDocs   = allDocs.filter(d => typeof d.sku === 'string' && d.sku.trim() === 'N/A');

  console.log(`🔍 Found ${commaDocs.length} comma-separated SKU record(s)`);
  console.log(`🗑  Found ${naaDocs.length} N/A record(s)`);
  console.log(`🔄 Mode: ${SPLIT_INTO_MULTIPLE ? 'SPLIT into one doc per SKU' : 'KEEP first SKU only'}`);
  console.log(`👁  DRY_RUN: ${DRY_RUN ? 'ON (no changes)' : 'OFF'}\n`);

  // ── Fix 1: Comma-separated SKUs ───────────────────────────────────────────
  let fixed = 0, created = 0, deleted = 0;

  for (const doc of commaDocs) {
    const skus = doc.sku.split(',').map(s => s.trim()).filter(Boolean);

    console.log(`📋 [${doc.sku}] → split into ${skus.length} SKUs: ${skus.join(', ')}`);

    if (DRY_RUN) {
      if (SPLIT_INTO_MULTIPLE) {
        skus.forEach(sku => console.log(`   🆕 Would create: ${sku}`));
        console.log(`   🗑  Would delete original`);
      } else {
        console.log(`   ✏️  Would update to first SKU: ${skus[0]}`);
        console.log(`   🚫 Would discard: ${skus.slice(1).join(', ')}`);
      }
      continue;
    }

    if (SPLIT_INTO_MULTIPLE) {
      // Create one clean document per SKU
      const { _id, sku: _sku, ...rest } = doc;

      const newDocs = skus.map(sku => ({ ...rest, sku, images: [] }));
      await col.insertMany(newDocs);
      await col.deleteOne({ _id: doc._id });

      skus.forEach(sku => console.log(`   ✅ Created: ${sku}`));
      console.log(`   🗑  Deleted original\n`);

      created += skus.length;
      deleted++;
    } else {
      // Keep first SKU, update in place
      await col.updateOne({ _id: doc._id }, { $set: { sku: skus[0] } });
      console.log(`   ✏️  Updated to: ${skus[0]}`);
      console.log(`   🚫 Discarded:  ${skus.slice(1).join(', ')}\n`);
      fixed++;
    }
  }

  // ── Fix 2: N/A records ────────────────────────────────────────────────────
  if (naaDocs.length) {
    console.log(`\n🗑  Deleting ${naaDocs.length} N/A record(s)...`);

    if (!DRY_RUN) {
      const ids = naaDocs.map(d => d._id);
      const res = await col.deleteMany({ _id: { $in: ids } });
      console.log(`   ✅ Deleted ${res.deletedCount} N/A record(s)`);
      deleted += res.deletedCount;
    } else {
      naaDocs.forEach(d => console.log(`   🔎 [DRY RUN] Would delete N/A record: ${d._id}`));
    }
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log('\n' + '─'.repeat(50));
  if (SPLIT_INTO_MULTIPLE) {
    console.log(`🆕 New docs created  : ${created}`);
    console.log(`🗑  Originals deleted : ${deleted}`);
  } else {
    console.log(`✏️  Records updated   : ${fixed}`);
    console.log(`🗑  Records deleted   : ${deleted}`);
  }
  console.log('─'.repeat(50));

  if (!DRY_RUN && (commaDocs.length > 0 || naaDocs.length > 0)) {
    console.log('\n✅ DB cleaned up. Now re-run upload-images-by-sku.js to');
    console.log('   upload images for the newly created SKU records.');
  }

  await mongoose.disconnect();
  console.log('\n🔌 Done.');
}

run().catch(err => { console.error(err); process.exit(1); });