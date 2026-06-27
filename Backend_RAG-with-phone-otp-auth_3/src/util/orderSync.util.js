/**
 * Link orders to verified_users by public UUID only.
 * Full order data lives in the orders collection.
 */

import Order from '../models/order.model.js';
import VerifiedUser from '../models/verified_user.model.js';
import { ensureOrderUuid, isUuidString } from './orderUuid.util.js';

export function collectUserOrderUuids(orders) {
  if (!Array.isArray(orders)) return [];

  const uuids = [];
  for (const entry of orders) {
    if (typeof entry === 'string' && isUuidString(entry)) {
      uuids.push(entry.toLowerCase());
      continue;
    }
    if (entry && typeof entry === 'object') {
      if (entry.orderUuid && isUuidString(entry.orderUuid)) {
        uuids.push(String(entry.orderUuid).toLowerCase());
      }
    }
  }
  return [...new Set(uuids)];
}

/** Load full order documents linked to a user, newest first. */
export async function loadOrdersForUser(userDoc) {
  const uuids = collectUserOrderUuids(userDoc?.orders);
  if (!uuids.length) return [];

  const docs = await Order.find({ uuid: { $in: uuids } }).lean();
  const byUuid = new Map(
    docs.map((doc) => [String(doc.uuid || '').toLowerCase(), doc]),
  );

  const orders = uuids.map((uuid) => byUuid.get(uuid)).filter(Boolean);
  orders.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
  return orders;
}

export async function attachOrderToUser(userDoc, order) {
  const plain = order.toObject ? order.toObject() : order;
  const withUuid = await ensureOrderUuid(plain);
  const uuid = (withUuid.uuid || '').toLowerCase();
  if (!uuid) return userDoc;

  const existing = collectUserOrderUuids(userDoc.orders);
  if (existing.includes(uuid)) return userDoc;

  userDoc.orders.push(uuid);
  await userDoc.save();
  return userDoc;
}

/** Convert legacy orders[] subdocuments to UUID string arrays. */
export async function migrateUserOrderRefs() {
  const users = await VerifiedUser.find({
    orders: { $exists: true, $ne: [] },
  }).select('orders');

  let migrated = 0;

  for (const user of users) {
    const raw = user.orders || [];
    const needsMigration = raw.some(
      (entry) => typeof entry !== 'string' || !isUuidString(entry),
    );
    if (!needsMigration) continue;

    const uuids = [];
    for (const entry of raw) {
      if (typeof entry === 'string' && isUuidString(entry)) {
        uuids.push(entry.toLowerCase());
        continue;
      }
      if (!entry || typeof entry !== 'object') continue;

      if (entry.orderUuid && isUuidString(entry.orderUuid)) {
        uuids.push(String(entry.orderUuid).toLowerCase());
        continue;
      }

      if (entry.order) {
        const order = await Order.findById(entry.order).lean();
        if (order) {
          const withUuid = await ensureOrderUuid(order);
          if (withUuid?.uuid) uuids.push(withUuid.uuid.toLowerCase());
        }
      }
    }

    user.orders = [...new Set(uuids)];
    await user.save();
    migrated += 1;
  }

  if (migrated) {
    console.log(`[orders] migrated user order refs to UUID-only: ${migrated} user(s)`);
  }
}
