/**
 * upload-images-by-sku.js  (v2 — multi-collection)
 *
 * Reads SKUs from ALL collections → scans one images folder →
 * uploads matched images to Cloudinary → updates the correct collection in DB.
 * Extra images with no matching SKU in any collection are skipped.
 *
 * Run from your Backend folder:
 *   node upload-images-by-sku.js
 *
 * ── Options (edit below) ────────────────────────────────────────────────────
 *   LOCAL_IMAGES_FOLDER  — path to folder containing ALL your images
 *   DRY_RUN              — true = preview only, no uploads or DB writes
 *   FORCE_REPLACE        — true = re-upload even if already on Cloudinary
 * ────────────────────────────────────────────────────────────────────────────
 */

import fs       from 'fs';
import path     from 'path';
import dotenv   from 'dotenv';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';

dotenv.config();

// ── Config ────────────────────────────────────────────────────────────────────
const LOCAL_IMAGES_FOLDER = 'E:\\final_project\\images'; // your single images folder
const DRY_RUN             = false;
const FORCE_REPLACE       = false;

// Collections and their Cloudinary destination folders
const CATEGORIES = [
  { collection: 'faucets',       cloudinaryFolder: 'products/faucets'       },
  { collection: 'basins',        cloudinaryFolder: 'products/basins'        },
  { collection: 'showers',       cloudinaryFolder: 'products/showers'       },
  { collection: 'sanitarywares', cloudinaryFolder: 'products/sanitarywares' },
];
// ─────────────────────────────────────────────────────────────────────────────

const IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME.trim(),
  api_key:    process.env.CLOUDINARY_API_KEY.trim(),
  api_secret: process.env.CLOUDINARY_API_SECRET.trim(),
});

function uploadToCloudinary(filePath, publicId, folder) {
  return new Promise((resolve, reject) => {
    cloudinary.uploader.upload(
      filePath,
      { folder, public_id: publicId, resource_type: 'image', overwrite: true, invalidate: true },
      (err, result) => { if (err) return reject(err); resolve(result.secure_url); }
    );
  });
}

function parseFilename(filename) {
  const ext     = path.extname(filename).toLowerCase();
  const noExt   = path.basename(filename, ext);
  const baseSku = noExt.replace(/_\d+$/, '').toUpperCase();
  return { baseSku, publicId: noExt };
}

function isAllCloudinary(images = []) {
  return images.length > 0 && images.every(img => typeof img === 'string' && img.startsWith('https://res.cloudinary.com'));
}

async function run() {
  // ── Validate folder ───────────────────────────────────────────────────────
  if (!fs.existsSync(LOCAL_IMAGES_FOLDER)) {
    console.error(`❌ LOCAL_IMAGES_FOLDER not found: "${LOCAL_IMAGES_FOLDER}"`);
    process.exit(1);
  }

  // ── Connect ───────────────────────────────────────────────────────────────
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB\n');

  const db = mongoose.connection.db;

  // ── Load SKUs from ALL collections ───────────────────────────────────────
  // masterMap: { SKU_UPPERCASE: { collection, cloudinaryFolder, doc } }
  const masterMap = {};
  let totalProducts = 0;

  for (const cat of CATEGORIES) {
    const col  = db.collection(cat.collection);
    const docs = await col.find({}, { projection: { sku: 1, images: 1 } }).toArray();

    for (const doc of docs) {
      if (!doc.sku || doc.sku.trim() === 'N/A') continue;
      const key = doc.sku.toUpperCase();
      masterMap[key] = { ...cat, col, doc };
    }

    console.log(`📦 ${cat.collection.padEnd(15)}: ${docs.length} products`);
    totalProducts += docs.length;
  }

  console.log(`\n🗂  Total SKUs loaded      : ${Object.keys(masterMap).length} (across ${CATEGORIES.length} collections)`);

  // ── Scan images folder ────────────────────────────────────────────────────
  const allFiles = fs.readdirSync(LOCAL_IMAGES_FOLDER).filter(f =>
    IMAGE_EXTENSIONS.has(path.extname(f).toLowerCase())
  );

  console.log(`🖼  Images in folder       : ${allFiles.length}`);
  console.log(`🔄 FORCE_REPLACE          : ${FORCE_REPLACE ? 'ON' : 'OFF'}`);
  console.log(`👁  DRY_RUN               : ${DRY_RUN ? 'ON' : 'OFF'}\n`);

  // ── Group files by SKU ────────────────────────────────────────────────────
  const skuFileMap = {}; // { SKU: [{ file, publicId }] }
  const extraFiles = [];

  for (const file of allFiles) {
    const { baseSku, publicId } = parseFilename(file);

    if (!masterMap[baseSku]) {
      extraFiles.push(file);
      continue;
    }

    if (!skuFileMap[baseSku]) skuFileMap[baseSku] = [];
    skuFileMap[baseSku].push({ file, publicId });
  }

  for (const sku of Object.keys(skuFileMap)) {
    skuFileMap[sku].sort((a, b) => a.file.length - b.file.length);
  }

  console.log(`✅ Images matched to a SKU : ${Object.values(skuFileMap).flat().length}`);
  console.log(`🚫 Extra images (no match) : ${extraFiles.length}\n`);

  // ── SKUs with no image in folder ──────────────────────────────────────────
  const skusWithNoImage = Object.keys(masterMap).filter(sku => !skuFileMap[sku]);
  if (skusWithNoImage.length) {
    console.log(`⚠️  ${skusWithNoImage.length} product(s) have no image in the folder`);
    skusWithNoImage.forEach(sku => console.log(`   • ${sku} (${masterMap[sku].collection})`));
    console.log('');
  }

  // ── Upload & update ───────────────────────────────────────────────────────
  const summary = { uploaded: 0, skipped: 0, failed: 0 };
  const updatedByCollection = {};

  for (const [sku, fileEntries] of Object.entries(skuFileMap)) {
    const { col, doc, cloudinaryFolder, collection } = masterMap[sku];
    const existingImages = doc.images || [];
    const isAlreadyCloud = isAllCloudinary(existingImages);

    if (isAlreadyCloud && !FORCE_REPLACE) {
      console.log(`⏭  [${sku}] Already on Cloudinary — skipping`);
      summary.skipped++;
      continue;
    }

    if (DRY_RUN) {
      console.log(`🔎 [DRY RUN] [${collection}] ${sku} → ${fileEntries.length} image(s)`);
      fileEntries.forEach(({ file }) => console.log(`     ${file}`));
      summary.uploaded++;
      continue;
    }

    console.log(`⬆  [${collection}] [${sku}] Uploading ${fileEntries.length} image(s)...`);
    const newUrls = [];

    for (const { file, publicId } of fileEntries) {
      const filePath = path.join(LOCAL_IMAGES_FOLDER, file);
      try {
        const url = await uploadToCloudinary(filePath, publicId, cloudinaryFolder);
        newUrls.push(url);
        console.log(`   ✅ ${file}`);
      } catch (err) {
        console.error(`   ❌ ${file}: ${err.message}`);
        summary.failed++;
      }
    }

    if (newUrls.length > 0) {
      await col.updateOne({ sku: doc.sku }, { $set: { images: newUrls } });
      if (!updatedByCollection[collection]) updatedByCollection[collection] = 0;
      updatedByCollection[collection]++;
      summary.uploaded++;
    }
  }

  // ── Summary ───────────────────────────────────────────────────────────────
  console.log('\n' + '─'.repeat(55));
  console.log(`⬆  Uploaded & updated        : ${summary.uploaded}`);
  console.log(`⏭  Skipped (force off)       : ${summary.skipped}`);
  console.log(`🚫 Extra images ignored       : ${extraFiles.length}`);
  console.log(`⚠️  Products without image    : ${skusWithNoImage.length}`);
  console.log(`❌ Upload failures            : ${summary.failed}`);
  console.log('─'.repeat(55));

  if (Object.keys(updatedByCollection).length) {
    console.log('\n📊 Updated per collection:');
    for (const [col, count] of Object.entries(updatedByCollection)) {
      console.log(`   ${col.padEnd(15)}: ${count}`);
    }
  }

  await mongoose.disconnect();
  console.log('\n🔌 Done.');
}

run().catch(err => { console.error(err); process.exit(1); });