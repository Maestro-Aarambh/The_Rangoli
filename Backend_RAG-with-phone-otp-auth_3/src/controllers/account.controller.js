/**
 * Customer order history — requires OTP login (httpOnly cookie).
 */

import Order from '../models/order.model.js';
import { ACTIVE_ORDER_STATUSES } from '../models/verified_user.model.js';
import { ensureOrderUuid, findOrderByIdOrUuid } from '../util/orderUuid.util.js';

function serializeOrderSummary(entry) {
  return {
    id: String(entry.order),
    uuid: entry.orderUuid || '',
    status: entry.status,
    total: entry.total,
    itemCount: entry.itemCount,
    placedAt: entry.placedAt,
  };
}

function serializeOrderDetail(entry, orderDoc) {
  const items = orderDoc?.items || [];
  return {
    id: String(entry.order),
    uuid: orderDoc?.uuid || entry.orderUuid || '',
    status: entry.status,
    total: entry.total ?? orderDoc?.total ?? 0,
    itemCount:
      entry.itemCount
      ?? items.reduce((sum, item) => sum + (Number(item.qty) || 1), 0),
    placedAt: entry.placedAt ?? orderDoc?.createdAt,
    items,
    createdAt: orderDoc?.createdAt,
    updatedAt: orderDoc?.updatedAt,
  };
}

export async function listMyOrders(req, res, next) {
  try {
    const filter = (req.query.filter || 'all').trim();
    const user = req.user;
    let entries = [...(user.orders || [])];

    if (filter === 'active') {
      entries = entries.filter((entry) => ACTIVE_ORDER_STATUSES.includes(entry.status));
    } else if (filter === 'closed') {
      entries = entries.filter((entry) => entry.status === 'closed');
    }

    entries.sort(
      (a, b) => new Date(b.placedAt).getTime() - new Date(a.placedAt).getTime(),
    );

    return res.json({
      orders: entries.map(serializeOrderSummary),
      filter,
      activeCount: (user.orders || []).filter((entry) =>
        ACTIVE_ORDER_STATUSES.includes(entry.status),
      ).length,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyOrderById(req, res, next) {
  try {
    const orderId = req.params.id;
    const entry = (req.user.orders || []).find(
      (row) =>
        String(row.order) === String(orderId)
        || (row.orderUuid && row.orderUuid === orderId),
    );

    if (!entry) {
      return res.status(404).json({ message: 'Order not found for your account.' });
    }

    let orderDoc = await findOrderByIdOrUuid(orderId);
    if (!orderDoc) {
      orderDoc = await Order.findById(entry.order).lean();
    }
    if (!orderDoc) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    orderDoc = await ensureOrderUuid(orderDoc);
    const plain = orderDoc.toObject ? orderDoc.toObject() : orderDoc;

    return res.json({ order: serializeOrderDetail(entry, plain) });
  } catch (err) {
    next(err);
  }
}
