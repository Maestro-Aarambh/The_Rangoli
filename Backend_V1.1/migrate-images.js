/**
 * migrate-images.js
 *
 * ONE-TIME script — run from your Backend/ folder:
 *   node migrate-images.js
 *
 * Reads local Windows paths from MongoDB → uploads to Cloudinary → updates DB.
 * Safe to re-run: skips docs that already have Cloudinary URLs.
 */

import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { v2 as cloudinary } from 'cloudinary';

dotenv.config();

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const isCloudinaryUrl = (str) =>
  typeof str === 'string' && str.startsWith('https://res.cloudinary.com');

const uploadToCloudinary = (buffer, publicId, folder) =>
  new Promise((resolve, reject) => {
    cloudinary.uploader
      .upload_stream({ folder, public_id: publicId, resource_type: 'image' }, (err, result) => {
        if (err) return reject(err);
        resolve(result.secure_url);
      })
      .end(buffer);
  });

async function migrate() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('✅ Connected to MongoDB\n');

  const collection = mongoose.connection.db.collection('faucets');
  const docs       = await collection.find({}).toArray();

  console.log(`📦 Found ${docs.length} documents\n`);

  let migrated = 0, skipped = 0, failed = 0;

  for (const doc of docs) {
    const localPaths = (doc.images || []).filter((img) => !isCloudinaryUrl(img));

    if (localPaths.length === 0) {
      console.log(`⏭  [${doc.sku}] Already migrated — skipping`);
      skipped++;
      continue;
    }

    console.log(`🔄 [${doc.sku}] Uploading ${localPaths.length} image(s)...`);
    const newUrls = [];

    for (const localPath of localPaths) {
      const filename = path.basename(localPath.replace(/\\/g, '/'), path.extname(localPath));

      if (!fs.existsSync(localPath)) {
        console.warn(`   ⚠️  Not found: ${localPath}`);
        continue;
      }

      try {
        const url = await uploadToCloudinary(fs.readFileSync(localPath), filename, 'products/faucets');
        newUrls.push(url);
        console.log(`   ✅ ${url}`);
      } catch (err) {
        console.error(`   ❌ ${localPath}: ${err.message}`);
        failed++;
      }
    }

    if (newUrls.length > 0) {
      await collection.updateOne({ _id: doc._id }, { $set: { images: newUrls } });
      console.log(`   💾 DB updated\n`);
      migrated++;
    }
  }

  console.log('─'.repeat(50));
  console.log(`✅ Migrated : ${migrated}`);
  console.log(`⏭  Skipped  : ${skipped}`);
  console.log(`❌ Failed   : ${failed}`);
  console.log('─'.repeat(50));

  await mongoose.disconnect();
  console.log('\n🔌 Done.');
}

migrate().catch((err) => { console.error(err); process.exit(1); });