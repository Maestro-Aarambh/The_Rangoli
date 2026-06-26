/**
 * Link orders to verified_users and keep status in sync with admin updates.
 */

import VerifiedUser from '../models/verified_user.model.js';

export async function attachOrderToUser(userDoc, order) {
  const itemCount = (order.items || []).reduce(
    (sum, item) => sum + (Number(item.qty) || 1),
    0,
  );

  userDoc.orders.push({
    order: order._id,
    orderUuid: order.uuid || '',
    status: order.status || 'pending',
    total: order.total ?? 0,
    itemCount,
    placedAt: order.createdAt ?? new Date(),
  });

  await userDoc.save();
  return userDoc;
}

export async function syncUserOrderStatus(orderId, status) {
  await VerifiedUser.updateOne(
    { 'orders.order': orderId },
    { $set: { 'orders.$.status': status } },
  );
}
