/**
 * normalize-brands.js
 *
 * One-time clean-up: makes every brand use ONE spelling
 * ("Astral" + "ASTRAL" -> "Astral") in products and discount rules.
 *
 * Run from the Backend_RAG-with-phone-otp-auth_3 folder:
 *
 *   node normalize-brands.js            -> DRY RUN, only prints what would change
 *   node normalize-brands.js --apply    -> writes the changes
 *
 * Uses MONGO_URI from .env. Safe to run more than once.
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { planBrandUnification, tidyBrand } from './src/util/brand.util.js';

dotenv.config();

const APPLY = process.argv.includes('--apply');

async function run() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set in .env');
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected. Mode: ${APPLY ? 'APPLY (writing changes)' : 'DRY RUN (no changes)'}\n`);

  const db = mongoose.connection.db;
  const products = db.collection('products');
  const rules = db.collection('pricing_rules');

  // ── Products ───────────────────────────────────────────────────────────────
  const rows = await products
    .aggregate([
      { $match: { brand: { $type: 'string', $ne: '' } } },
      { $group: { _id: '$brand', count: { $sum: 1 } } },
    ])
    .toArray();

  console.log('Brands found:');
  for (const r of [...rows].sort((a, b) => a._id.localeCompare(b._id))) {
    console.log(`  "${r._id}"  (${r.count} products)`);
  }

  const { changes, canonicalByKey } = planBrandUnification(rows);

  console.log('\nProduct brand changes:');
  if (!changes.length) console.log('  none - all brands already use one spelling');
  let changedProducts = 0;
  for (const c of changes) {
    console.log(`  "${c.from}" -> "${c.to}"  (${c.count} products)`);
    if (APPLY) {
      const res = await products.updateMany({ brand: c.from }, { $set: { brand: c.to } });
      changedProducts += res.modifiedCount;
    }
  }

  // ── Discount rules ─────────────────────────────────────────────────────────
  const allRules = await rules.find({}).toArray();
  console.log('\nDiscount rule brand changes:');
  let ruleChanges = 0;
  for (const rule of allRules) {
    const key = tidyBrand(rule.brand).toLowerCase();
    const canonical = canonicalByKey.get(key);
    if (!canonical || rule.brand === canonical) continue;
    ruleChanges += 1;
    console.log(`  rule ${rule._id}: "${rule.brand}" -> "${canonical}"`);
    if (APPLY) {
      try {
        await rules.updateOne({ _id: rule._id }, { $set: { brand: canonical } });
      } catch (err) {
        if (err.code === 11000) {
          console.log('    CONFLICT: an identical rule already exists - delete one of the two in Admin > Pricing.');
        } else {
          throw err;
        }
      }
    }
  }
  if (!ruleChanges) console.log('  none');

  console.log(
    APPLY
      ? `\nDone. Updated ${changedProducts} product(s).`
      : '\nDry run only. Re-run with --apply to write these changes.',
  );
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});