/**
 * Customer order history — requires OTP login (httpOnly cookie).
 * User documents store order UUIDs; details come from orders collection.
 */

import Order from '../models/order.model.js';
import { ACTIVE_ORDER_STATUSES } from '../models/verified_user.model.js';
import { ensureOrderUuid, findOrderByIdOrUuid } from '../util/orderUuid.util.js';
import { collectUserOrderUuids } from '../util/orderSync.util.js';
import { buildOrderInvoicePdf, invoiceFilename } from '../util/invoice.util.js';

function itemCountFromOrder(orderDoc) {
  return (orderDoc.items || []).reduce(
    (sum, item) => sum + (Number(item.qty) || 1),
    0,
  );
}

function serializeOrderSummary(orderDoc) {
  const plain = orderDoc.toObject ? orderDoc.toObject() : orderDoc;
  return {
    id: String(plain._id),
    uuid: plain.uuid || '',
    status: plain.status,
    total: plain.total ?? 0,
    itemCount: itemCountFromOrder(plain),
    placedAt: plain.createdAt,
  };
}

function serializeOrderDetail(orderDoc) {
  const plain = orderDoc.toObject ? orderDoc.toObject() : orderDoc;
  const items = plain.items || [];
  return {
    id: String(plain._id),
    uuid: plain.uuid || '',
    status: plain.status,
    total: plain.total ?? 0,
    itemCount: itemCountFromOrder(plain),
    placedAt: plain.createdAt,
    items,
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

async function loadOrdersForUser(user) {
  const uuids = collectUserOrderUuids(user.orders);
  if (!uuids.length) return [];

  const docs = await Order.find({ uuid: { $in: uuids } }).lean();
  const byUuid = new Map(
    docs.map((doc) => [String(doc.uuid || '').toLowerCase(), doc]),
  );

  const orders = uuids
    .map((uuid) => byUuid.get(uuid))
    .filter(Boolean);

  orders.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return orders;
}

async function resolveUserOrder(user, orderId) {
  const ownedUuids = new Set(collectUserOrderUuids(user.orders));

  let orderDoc = await findOrderByIdOrUuid(orderId);
  if (!orderDoc) return null;

  orderDoc = await ensureOrderUuid(orderDoc);
  const plain = orderDoc.toObject ? orderDoc.toObject() : orderDoc;
  const uuid = (plain.uuid || '').toLowerCase();

  if (!uuid || !ownedUuids.has(uuid)) {
    return null;
  }

  return { orderDoc: plain };
}

export async function listMyOrders(req, res, next) {
  try {
    const filter = (req.query.filter || 'all').trim();
    const user = req.user;
    const allDocs = await loadOrdersForUser(user);

    let orderDocs = allDocs;
    if (filter === 'active') {
      orderDocs = allDocs.filter((doc) => ACTIVE_ORDER_STATUSES.includes(doc.status));
    } else if (filter === 'closed') {
      orderDocs = allDocs.filter((doc) => doc.status === 'closed');
    }

    return res.json({
      orders: orderDocs.map(serializeOrderSummary),
      filter,
      activeCount: allDocs.filter((doc) =>
        ACTIVE_ORDER_STATUSES.includes(doc.status),
      ).length,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyOrderById(req, res, next) {
  try {
    const resolved = await resolveUserOrder(req.user, req.params.id);
    if (!resolved) {
      return res.status(404).json({ message: 'Order not found for your account.' });
    }

    return res.json({
      order: serializeOrderDetail(resolved.orderDoc),
    });
  } catch (err) {
    next(err);
  }
}

export async function downloadMyOrderInvoice(req, res, next) {
  try {
    const resolved = await resolveUserOrder(req.user, req.params.id);
    if (!resolved) {
      return res.status(404).json({ message: 'Order not found for your account.' });
    }

    const { orderDoc } = resolved;
    const detail = serializeOrderDetail(orderDoc);
    const pdf = await buildOrderInvoicePdf({
      order: {
        ...orderDoc,
        status: detail.status,
        placedAt: detail.placedAt,
        total: detail.total,
      },
      customer: {
        ...orderDoc.customer,
        name: req.user.name || orderDoc.customer?.name,
        phone: req.user.phone || orderDoc.customer?.phone,
        email: req.user.email || orderDoc.customer?.email,
      },
    });

    const filename = invoiceFilename(orderDoc);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdf.length);
    return res.send(pdf);
  } catch (err) {
    next(err);
  }
}
