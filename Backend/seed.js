import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import Faucet from './src/models/faucet.model.js';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
const faucets = JSON.parse(readFileSync(join(__dirname, 'faucets.seed.json'), 'utf-8'));

function normalizePrice(value) {
    if (typeof value === 'number' && !Number.isNaN(value) && value >= 0) {
        return value;
    }
    if (typeof value === 'string') {
        const match = value.replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
        if (match) {
            return parseFloat(match[1]);
        }
    }
    return null;
}

function sanitizeFaucet(record) {
    const price = normalizePrice(record.price);
    if (price == null) {
        throw new Error(`Missing price for SKU ${record.sku}`);
    }
    return { ...record, price };
}

async function seed() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB connected');

        await Faucet.deleteMany({});
        console.log('Cleared existing faucets');

        const sanitized = faucets.map(sanitizeFaucet);
        const inserted = await Faucet.insertMany(sanitized);
        console.log(`✓ Seeded ${inserted.length} faucets`);

    } catch (error) {
        console.error('Seed failed:', error.message);
    } finally {
        await mongoose.disconnect();
        console.log('MongoDB disconnected');
    }
}

seed();