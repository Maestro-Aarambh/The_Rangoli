/**
 * Customer order history — requires OTP login (httpOnly cookie).
 */

import Order from '../models/order.model.js';
import { ACTIVE_ORDER_STATUSES } from '../models/verified_user.model.js';
import { ensureOrderUuid, findOrderByIdOrUuid } from '../util/orderUuid.util.js';
import { buildOrderInvoicePdf, invoiceFilename } from '../util/invoice.util.js';

async function resolveUserOrder(user, orderId) {
  const entry = (user.orders || []).find(
    (row) =>
      String(row.order) === String(orderId)
      || (row.orderUuid && row.orderUuid === orderId),
  );

  if (!entry) {
    return null;
  }

  let orderDoc = await findOrderByIdOrUuid(orderId);
  if (!orderDoc) {
    orderDoc = await Order.findById(entry.order).lean();
  }
  if (!orderDoc) {
    return null;
  }

  orderDoc = await ensureOrderUuid(orderDoc);
  const plain = orderDoc.toObject ? orderDoc.toObject() : orderDoc;

  return { entry, orderDoc: plain };
}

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
    const resolved = await resolveUserOrder(req.user, req.params.id);
    if (!resolved) {
      return res.status(404).json({ message: 'Order not found for your account.' });
    }

    return res.json({
      order: serializeOrderDetail(resolved.entry, resolved.orderDoc),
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

    const { entry, orderDoc } = resolved;
    const detail = serializeOrderDetail(entry, orderDoc);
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
