/**
 * Customer UUID helpers — stable public id for VerifiedUser, mirrored on orders.
 */

import crypto from 'crypto';

import VerifiedUser from '../models/verified_user.model.js';
import Order from '../models/order.model.js';
import { isUuidString } from './orderUuid.util.js';

/** Ensure a verified user has a uuid; persist if missing. */
export async function ensureUserUuid(userDoc) {
  if (!userDoc) return userDoc;

  const existing = userDoc.uuid || (userDoc.toObject ? userDoc.toObject().uuid : null);
  if (existing && isUuidString(existing)) {
    if (typeof existing === 'string' && existing !== existing.toLowerCase()) {
      userDoc.uuid = existing.toLowerCase();
      if (typeof userDoc.save === 'function') await userDoc.save();
    }
    return userDoc;
  }

  userDoc.uuid = crypto.randomUUID().toLowerCase();
  if (typeof userDoc.save === 'function') {
    await userDoc.save();
  } else if (userDoc._id) {
    await VerifiedUser.updateOne({ _id: userDoc._id }, { $set: { uuid: userDoc.uuid } });
  }
  return userDoc;
}

export function userUuidOf(userDoc) {
  if (!userDoc) return '';
  const plain = userDoc.toObject ? userDoc.toObject() : userDoc;
  return plain.uuid && isUuidString(plain.uuid) ? String(plain.uuid).toLowerCase() : '';
}

/**
 * Backfill VerifiedUser.uuid and Order.customerUuid (match by phone).
 * Safe to run on every startup — only touches missing fields.
 */
export async function migrateCustomerUuids() {
  const usersMissing = await VerifiedUser.find({
    $or: [{ uuid: { $exists: false } }, { uuid: null }, { uuid: '' }],
  }).select('_id uuid');

  let usersUpdated = 0;
  for (const user of usersMissing) {
    await ensureUserUuid(user);
    usersUpdated += 1;
  }

  // Phone → customerUuid map for order backfill
  const allUsers = await VerifiedUser.find({ uuid: { $exists: true, $ne: '' } })
    .select('phone uuid')
    .lean();
  const phoneToUuid = new Map();
  for (const u of allUsers) {
    if (u.phone && u.uuid) {
      phoneToUuid.set(String(u.phone).trim(), String(u.uuid).toLowerCase());
    }
  }

  const ordersMissing = await Order.find({
    $or: [
      { customerUuid: { $exists: false } },
      { customerUuid: null },
      { customerUuid: '' },
    ],
  })
    .select('_id customer.phone customerUuid')
    .lean();

  let ordersUpdated = 0;
  for (const order of ordersMissing) {
    const phone = order.customer?.phone?.trim();
    const customerUuid = phone ? phoneToUuid.get(phone) : null;
    if (!customerUuid) continue;
    await Order.updateOne({ _id: order._id }, { $set: { customerUuid } });
    ordersUpdated += 1;
  }

  if (usersUpdated || ordersUpdated) {
    console.log(
      `[customers] backfilled uuid — users: ${usersUpdated}, orders.customerUuid: ${ordersUpdated}`,
    );
  }
}
