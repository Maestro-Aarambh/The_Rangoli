/**
 * fix-pricing-indexes.js
 *
 * Fixes "A rule for this brand/line already exists" when you add a second discount rule
 * for the same brand in the pipes line (for example Astral + CPVC Pipe after Astral + CPVC Tee).
 *
 * Cause: the pricing_rules collection can still have an OLD unique index on
 * (scope, brand, source_collection) from before "product type" rules existed.
 * Mongoose never removes old indexes, so that old index keeps blocking the rule.
 *
 * Run from the Backend_RAG-with-phone-otp-auth_3 folder:
 *   node fix-pricing-indexes.js            -> DRY RUN: lists indexes, changes nothing
 *   node fix-pricing-indexes.js --apply    -> drops the old index, makes sure the right one exists
 *
 * Run this BEFORE normalize-brands.js. Your discount rules themselves are not touched.
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

const APPLY = process.argv.includes('--apply');
const WANTED_KEY = { scope: 1, brand: 1, source_collection: 1, product_type: 1 };

/** A unique index on scope+brand that does NOT include product_type blocks per-type rules. */
// ---- logic-start
export function isStaleUniqueIndex(ix) {
  if (!ix || ix.name === '_id_' || !ix.unique) return false;
  const keys = Object.keys(ix.key || {});
  return keys.includes('scope') && keys.includes('brand') && !keys.includes('product_type');
}

export function isWantedIndex(ix) {
  if (!ix || !ix.unique) return false;
  return JSON.stringify(ix.key) === JSON.stringify(WANTED_KEY);
}
// ---- logic-end

async function run() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is not set in .env');
  await mongoose.connect(process.env.MONGO_URI);
  console.log(`Connected. Mode: ${APPLY ? 'APPLY (writing changes)' : 'DRY RUN (no changes)'}\n`);

  const coll = mongoose.connection.db.collection('pricing_rules');
  const indexes = await coll.indexes();

  console.log('Indexes on pricing_rules:');
  for (const ix of indexes) {
    const flag = isStaleUniqueIndex(ix) ? '   <-- OLD, blocks per-type rules' : '';
    console.log(`  ${ix.name}  key=${JSON.stringify(ix.key)}  unique=${!!ix.unique}${flag}`);
  }

  const stale = indexes.filter(isStaleUniqueIndex);
  const hasWanted = indexes.some(isWantedIndex);

  console.log('');
  if (!stale.length) console.log('No old unique index found.');
  for (const ix of stale) {
    console.log(`${APPLY ? 'Dropping' : 'Would drop'} old index "${ix.name}"`);
    if (APPLY) await coll.dropIndex(ix.name);
  }

  if (!hasWanted) {
    console.log(`${APPLY ? 'Creating' : 'Would create'} the correct unique index ${JSON.stringify(WANTED_KEY)}`);
    if (APPLY) {
      try {
        await coll.createIndex(WANTED_KEY, { unique: true });
      } catch (err) {
        console.log(`Could not create it: ${err.message}`);
        console.log('Two rules probably share the same brand, line and type. Delete one of them in Admin > Pricing and run this again.');
      }
    }
  } else {
    console.log('The correct unique index already exists.');
  }

  console.log(APPLY ? '\nDone.' : '\nDry run only. Re-run with --apply to make these changes.');
  await mongoose.disconnect();
}

run().catch((err) => {
  console.error('Failed:', err.message);
  process.exit(1);
});
