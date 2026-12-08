import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { readFileSync, readdirSync, existsSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join, extname } from 'path';
import Faucet from './src/models/faucet.model.js';
import Shower from './src/models/shower.model.js';
import Basin        from './src/models/basin.model.js';
import Sanitaryware from './src/models/sanitaryware.model.js';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));

function normalizePrice(value) {
  if (typeof value === 'number' && !Number.isNaN(value) && value >= 0) return value;
  if (typeof value === 'string') {
    const match = value.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
    if (match) return parseFloat(match[1]);
  }
  return null;
}

function loadDir(dir, defaultCategory) {
  if (!existsSync(dir)) {
    console.log(`  ⚠ Seed dir not found, skipping: ${dir}`);
    return [];
  }
  const files = readdirSync(dir).filter(f => extname(f) === '.json');
  if (files.length === 0) {
    console.log(`  ⚠ No JSON files in ${dir}`);
    return [];
  }
  console.log(`  Found ${files.length} file(s) in ${dir}: ${files.join(', ')}`);
  return files.flatMap(file => {
    const raw     = JSON.parse(readFileSync(join(dir, file), 'utf-8'));
    const records = Array.isArray(raw) ? raw : [raw];
    return records.map(record => {
      const price = normalizePrice(record.price);
      if (price == null) throw new Error(`Bad price for SKU "${record.sku}" in ${file}`);
      return { ...record, price, category: record.category || defaultCategory };
    });
  });
}

async function seedModel(Model, records, label) {
  if (records.length === 0) {
    console.log(`  ⏭  No records for ${label} — skipping`);
    return;
  }
  await Model.deleteMany({});
  console.log(`  Cleared existing ${label}`);
  try {
    const inserted = await Model.insertMany(records, { ordered: false });
    console.log(`  ✓ Seeded ${inserted.length} ${label}`);
  } catch (error) {
    if (error.name === 'MongoBulkWriteError') {
      console.warn(`  ⚠ Inserted ${error.result.insertedCount} ${label} with ${error.writeErrors.length} error(s)`);
      error.writeErrors.forEach(e => console.warn(`    - ${JSON.stringify(e.err)}`));
    } else {
      throw error;
    }
  }
}

async function seed() {
  const only = process.argv.find(a => a.startsWith('--only='))?.split('=')[1];
  if (only) console.log(`Running in selective mode: --only=${only}\n`);

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB connected\n');

    if (!only || only === 'faucets') {
      const faucetRecords = loadDir(join(__dirname, 'seeds'), 'faucets');
      await seedModel(Faucet, faucetRecords, 'faucets');
      console.log('');
    }

    if (!only || only === 'showers') {
      const showerRecords = loadDir(join(__dirname, 'seeds', 'showers'), 'showers');
      await seedModel(Shower, showerRecords, 'showers');
    }

    if (!only || only === 'basins') {
      const basinRecords = loadDir(join(__dirname, 'seeds', 'basins'), 'basins');
      await seedModel(Basin, basinRecords, 'basins');
    }

    if (!only || only === 'sanitaryware') {
      const swRecords = loadDir(join(__dirname, 'seeds', 'sanitaryware'), 'sanitaryware');
      await seedModel(Sanitaryware, swRecords, 'sanitaryware');
    }

  } catch (error) {
    console.error('Seed failed:', error.message);
  } finally {
    await mongoose.disconnect();
    console.log('\nMongoDB disconnected');
  }
}

seed();