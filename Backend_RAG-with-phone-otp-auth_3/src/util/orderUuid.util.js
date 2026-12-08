/**
 * Order UUID helpers — public reference separate from MongoDB _id.
 */

import crypto from 'crypto';
import mongoose from 'mongoose';

import Order from '../models/order.model.js';

export function isObjectIdString(value) {
  if (!value || typeof value !== 'string') return false;
  if (!mongoose.Types.ObjectId.isValid(value)) return false;
  return String(new mongoose.Types.ObjectId(value)) === value;
}

export function isUuidString(value) {
  return typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export async function findOrderByIdOrUuid(id) {
  if (!id) return null;

  if (isObjectIdString(id)) {
    return Order.findById(id);
  }

  if (isUuidString(id)) {
    return Order.findOne({ uuid: id.toLowerCase() });
  }

  return null;
}

/** Backfill uuid for orders created before this field existed. */
export async function ensureOrderUuid(doc) {
  if (!doc) return doc;
  const plain = doc.toObject ? doc.toObject() : doc;
  if (plain.uuid) return plain;

  const updated = await Order.findByIdAndUpdate(
    plain._id,
    { uuid: crypto.randomUUID() },
    { returnDocument: 'after', lean: true },
  );
  return updated || plain;
}
