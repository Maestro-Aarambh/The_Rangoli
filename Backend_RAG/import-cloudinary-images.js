/**
 * import-cloudinary-images.js  (v3 — DB-SKU-first filtering)
 *
 * Fetches all images from Cloudinary, then matches them to products
 * in MongoDB by SKU (filename). Images with no matching DB product are
 * reported as "extras" and ignored — they are NOT uploaded to Cloudinary
 * and do NOT touch the DB.
 *
 * Matching logic:
 *   Cloudinary public_id:  "products/faucets/G3314A1"   →  SKU "G3314A1"
 *   Variant images:        "products/faucets/G3314A1_2"  →  SKU "G3314A1"
 *
 * Run from your Backend folder:
 *   node import-cloudinary-images.js
 *
 * ── Options (edit below) ────────────────────────────────────────────────────
 *   CLOUDINARY_FOLDER  — the folder path in Cloudinary to scan
 *   DRY_RUN            — true = preview matches without updating DB
 *   FORCE_REPLACE      — true = overwrite existing Cloudinary URLs in DB
 *                        (use when you've uploaded new/replacement images)
 * ────────────────────────────────────────────────────────────────────────────
 */

import dotenv   from 'dotenv';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';

dotenv.config();

// ── Config ────────────────────────────────────────────────────────────────────
const CLOUDINARY_FOLDER = 'products/faucets'; // change if your folder differs
const DRY_RUN           = false;              // true = no DB writes
const FORCE_REPLACE     = true;               // true = replace existing Cloudinary URLs
// ─────────────────────────────────────────────────────────────────────────────

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
  api_key:    process.env.CLOUDINARY_API_KEY.trim(),
  api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
});

/** Fetch ALL resources from a Cloudinary folder, handling pagination. */
async function fetchAllCloudinaryImages(folder) {
  const results = [];
  let nextCursor = null;

  console.log(`🔍 Scanning Cloudinary folder: "${folder}"\n`);

  do {
    const res = await cloudinary.api.resources({
      type:        'upload',
      prefix:      folder,
      max_results: 500,
      ...(nextCursor ? { next_cursor: nextCursor } : {}),
    });
    results.push(...res.resources);
    nextCursor = res.next_cursor || null;
    console.log(`   Fetched ${results.length} images so far...`);
  } while (nextCursor);

  return results;
}

/**
 * Extract the base SKU from a Cloudinary public_id.
 * "products/faucets/G3314A1"   → "G3314A1"
 * "products/faucets/G3314A1_2" → "G3314A1"
 */
function extractSku(publicId) {
  const filename = publicId.split('/').pop();
  return filename.replace(/_\d+$/, '').toUpperCase();
}

function isAllCloudinary(images = []) {
  return (
    images.length > 0 &&
    images.every(img => typeof img === 'string' && img.startsWith('https://res.cloudinary.com'))
  );
}

function urlsAreEqual(a = [], b = []) {
  if (a.length !== b.length) return false;
  return a.every((url, i) => url === b[i]);
}

async function run() {
  // ── Connect to MongoDB ────────────────────────────────────────────────────
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB\n');

  const col = mongoose.connection.db.collection('faucets');

  // ── Load all SKUs from DB first ───────────────────────────────────────────
  const allDocs = await col.find({}, { projection: { sku: 1, images: 1 } }).toArray();
  const skuSet  = new Set(allDocs.map(d => d.sku.toUpperCase()));
  const docMap  = Object.fromEntries(allDocs.map(d => [d.sku.toUpperCase(), d]));

  console.log(`📦 Products in DB              : ${skuSet.size}`);

  // ── Fetch all Cloudinary images ───────────────────────────────────────────
  const resources = await fetchAllCloudinaryImages(CLOUDINARY_FOLDER);
  console.log(`\n📸 Total Cloudinary images     : ${resources.length}`);

  if (resources.length === 0) {
    console.log('⚠️  No images found. Check CLOUDINARY_FOLDER matches your actual folder name.');
    await mongoose.disconnect();
    return;
  }

  // ── Group Cloudinary images by SKU ────────────────────────────────────────
  const skuMap    = {}; // { SKU: [url1, url2, ...] }  — matched to DB
  const extraUrls = []; // Cloudinary images with no matching DB product

  for (const r of resources) {
    const sku = extractSku(r.public_id);

    if (!skuSet.has(sku)) {
      extraUrls.push({ sku, url: r.secure_url, publicId: r.public_id });
      continue;
    }

    if (!skuMap[sku]) skuMap[sku] = [];
    skuMap[sku].push(r.secure_url);
  }

  // Sort so base image (shortest URL / no suffix) comes first
  for (const sku of Object.keys(skuMap)) {
    skuMap[sku].sort((a, b) => a.length - b.length);
  }

  console.log(`✅ Cloudinary images matched    : ${Object.values(skuMap).flat().length}  (${Object.keys(skuMap).length} unique SKUs)`);
  console.log(`🚫 Extra images (no DB product) : ${extraUrls.length}`);
  console.log(`🔄 FORCE_REPLACE               : ${FORCE_REPLACE ? 'ON  (existing URLs will be replaced)' : 'OFF (existing Cloudinary URLs skipped)'}`);
  console.log(`👁  DRY_RUN                     : ${DRY_RUN ? 'ON  (no DB writes)' : 'OFF'}\n`);

  // ── Report extras ─────────────────────────────────────────────────────────
  if (extraUrls.length) {
    console.log('📋 Extra Cloudinary images (no matching product — skipped):');
    extraUrls.forEach(({ publicId }) => console.log(`   • ${publicId}`));
    console.log('');
  }

  // ── DB products with no Cloudinary image ──────────────────────────────────
  const skusWithNoImage = [...skuSet].filter(sku => !skuMap[sku]);
  if (skusWithNoImage.length) {
    console.log(`⚠️  ${skusWithNoImage.length} DB product(s) have no image in Cloudinary:`);
    skusWithNoImage.forEach(sku => console.log(`   • ${sku}`));
    console.log('');
  }

  // ── Match and update DB ───────────────────────────────────────────────────
  let updated = 0, unchanged = 0, skipped = 0;
  const replacedSkus = [];
  const newSkus      = [];

  for (const [sku, urls] of Object.entries(skuMap)) {
    const doc            = docMap[sku];
    const existingImages = doc.images || [];
    const hasCloudinary  = isAllCloudinary(existingImages);

    if (hasCloudinary && !FORCE_REPLACE) {
      console.log(`⏭  [${sku}] Already has ${existingImages.length} Cloudinary image(s) — skipping`);
      skipped++;
      continue;
    }

    if (hasCloudinary && urlsAreEqual(existingImages, urls)) {
      console.log(`✔  [${sku}] Already up-to-date (${urls.length} image(s))`);
      unchanged++;
      continue;
    }

    if (DRY_RUN) {
      const label = hasCloudinary ? '🔁 REPLACE' : '🆕 NEW';
      console.log(`🔎 [DRY RUN] ${label} ${sku} → ${urls.length} image(s)`);
      urls.forEach(u => console.log(`     ${u}`));
      updated++;
      continue;
    }

    await col.updateOne({ sku }, { $set: { images: urls } });

    if (hasCloudinary) {
      console.log(`🔁 [${sku}] Replaced ${existingImages.length} → ${urls.length} image(s)`);
      replacedSkus.push(sku);
    } else {
      console.log(`🆕 [${sku}] Set ${urls.length} new Cloudinary image(s)`);
      newSkus.push(sku);
    }
    updated++;
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log('\n' + '─'.repeat(55));
  console.log(`🔁 Replaced (new images)        : ${replacedSkus.length}`);
  console.log(`🆕 Newly linked                 : ${newSkus.length}`);
  console.log(`✔  Already up-to-date           : ${unchanged}`);
  console.log(`⏭  Skipped (FORCE_REPLACE off)  : ${skipped}`);
  console.log(`🚫 Extra Cloudinary images       : ${extraUrls.length}  ← ignored`);
  console.log(`⚠️  DB products without image    : ${skusWithNoImage.length}`);
  console.log('─'.repeat(55));

  if (replacedSkus.length) console.log(`\n🔁 Replaced: ${replacedSkus.join(', ')}`);
  if (newSkus.length)      console.log(`🆕 New:      ${newSkus.join(', ')}`);

  await mongoose.disconnect();
  console.log('\n🔌 Done.');
}

run().catch((err) => { console.error(err); process.exit(1); });