/**
 * Admin + read APIs for storefront orders (orders collection).
 */

import Order from '../models/order.model.js';
import { ensureOrderUuid, findOrderByIdOrUuid } from '../util/orderUuid.util.js';
import { buildOrderInvoicePdf, invoiceFilename } from '../util/invoice.util.js';
import {
  applyAdminPricingAdjustments,
  recalculateOrderPricing,
} from '../util/orderPricing.util.js';

const VALID_STATUSES = ['pending', 'contacted', 'in_progress', 'shipped', 'closed'];
const VALID_STATS_RANGES = ['7d', 'month', 'all'];
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const IST_TIMEZONE = 'Asia/Kolkata';

function normalizeStatsRange(raw) {
  const range = String(raw || '7d').trim().toLowerCase();
  return VALID_STATS_RANGES.includes(range) ? range : '7d';
}

function currentMonthKeyIST() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  return `${year}-${month}`;
}

function parseMonthKey(raw) {
  const value = String(raw || '').trim();
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(value)) return null;
  return value;
}

function monthBoundsIST(monthKey) {
  const [year, month] = monthKey.split('-').map(Number);
  const start = new Date(`${monthKey}-01T00:00:00+05:30`);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? '01' : String(month + 1).padStart(2, '0');
  const end = new Date(`${nextYear}-${nextMonth}-01T00:00:00+05:30`);
  return { start, end };
}

function buildStatsVolumeConfig(range, monthParam) {
  if (range === 'month') {
    const month = parseMonthKey(monthParam) || currentMonthKeyIST();
    const { start, end } = monthBoundsIST(month);
    return {
      match: { createdAt: { $gte: start, $lt: end } },
      groupFormat: '%Y-%m-%d',
      granularity: 'day',
      month,
    };
  }

  if (range === 'all') {
    return {
      match: {},
      groupFormat: '%Y-%m',
      granularity: 'month',
      month: null,
    };
  }

  return {
    match: { createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
    groupFormat: '%Y-%m-%d',
    granularity: 'day',
    month: null,
  };
}

function serializeOrder(doc) {
  const o = doc.toObject ? doc.toObject() : doc;
  const priced = recalculateOrderPricing(o);
  return {
    id:        String(o._id),
    uuid:      o.uuid || '',
    customerUuid: o.customerUuid || '',
    customer:  o.customer,
    items:     priced.items.map((item) => ({
      sku: item.sku,
      name: item.name,
      qty: item.qty,
      listPrice: item.listPrice,
      effectivePrice: item.effectivePrice,
      catalogUnitPrice: item.catalogUnitPrice ?? item.effectivePrice ?? item.price,
      discountPercent: item.discountPercent,
      adminExtraPercent: item.adminExtraPercent || 0,
      adminUnitPrice: item.adminUnitPrice ?? null,
      price: item.price,
      category: item.category,
      image: item.image,
      productId: item.productId,
      lineTotal: (Number(item.price) || 0) * (Number(item.qty) || 1),
    })),
    subtotal:  priced.subtotal,
    total:     priced.total,
    adminOrderDiscountPercent: o.adminOrderDiscountPercent || 0,
    adminOrderDiscountAmount:  o.adminOrderDiscountAmount || 0,
    status:    o.status,
    itemCount: (o.items || []).reduce((s, i) => s + (i.qty || 1), 0),
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

export async function listOrders(req, res, next) {
  try {
    const page   = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit  = Math.min(MAX_LIMIT, parseInt(req.query.limit, 10) || DEFAULT_LIMIT);
    const status = req.query.status?.trim();
    const search = req.query.search?.trim();

    const filter = {};
    if (status && VALID_STATUSES.includes(status)) {
      filter.status = status;
    }
    if (search) {
      const re = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [
        { uuid: search.toLowerCase() },
        { customerUuid: search.toLowerCase() },
        { 'customer.name': re },
        { 'customer.phone': re },
        { 'customer.email': re },
        { 'items.sku': re },
      ];
    }

    const [docs, total] = await Promise.all([
      Order.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Order.countDocuments(filter),
    ]);

    return res.json({
      orders: docs.map(serializeOrder),
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getOrderStatsMonths(req, res, next) {
  try {
    const rows = await Order.aggregate([
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m', date: '$createdAt', timezone: IST_TIMEZONE },
          },
        },
      },
      { $sort: { _id: -1 } },
    ]);

    const months = rows.map((r) => r._id).filter(Boolean);
    if (!months.length) {
      months.push(currentMonthKeyIST());
    }

    return res.json({ months });
  } catch (err) {
    next(err);
  }
}

export async function getOrderStats(req, res, next) {
  try {
    const range = normalizeStatsRange(req.query.range);
    const { match, groupFormat, granularity, month } = buildStatsVolumeConfig(
      range,
      req.query.month,
    );

    const [byStatus, volumeRows] = await Promise.all([
      Order.aggregate([
        ...(Object.keys(match).length ? [{ $match: match }] : []),
        { $group: { _id: '$status', count: { $sum: 1 }, revenue: { $sum: '$total' } } },
      ]),
      Order.aggregate([
        ...(Object.keys(match).length ? [{ $match: match }] : []),
        {
          $group: {
            _id: {
              $dateToString: { format: groupFormat, date: '$createdAt', timezone: IST_TIMEZONE },
            },
            count: { $sum: 1 },
            revenue: { $sum: '$total' },
          },
        },
        { $sort: { _id: 1 } },
      ]),
    ]);

    const statusMap = {
      pending: 0,
      contacted: 0,
      in_progress: 0,
      shipped: 0,
      closed: 0,
    };
    let totalRevenue = 0;
    let totalOrders = 0;
    for (const row of byStatus) {
      if (row._id && statusMap[row._id] !== undefined) {
        statusMap[row._id] = row.count;
      }
      totalOrders += row.count;
      totalRevenue += row.revenue || 0;
    }

    return res.json({
      range,
      granularity,
      month,
      totals: {
        orders: totalOrders,
        revenue: totalRevenue,
        pending: statusMap.pending,
        contacted: statusMap.contacted,
        in_progress: statusMap.in_progress,
        shipped: statusMap.shipped,
        closed: statusMap.closed,
      },
      volumeByDay: volumeRows.map((r) => ({
        date: r._id,
        orders: r.count,
        revenue: r.revenue || 0,
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function getOrderById(req, res, next) {
  try {
    let doc = await findOrderByIdOrUuid(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Order not found.' });
    }
    doc = await ensureOrderUuid(doc);
    const plain = doc.toObject ? doc.toObject() : doc;
    return res.json({ order: serializeOrder(plain) });
  } catch (err) {
    next(err);
  }
}

export async function downloadOrderInvoice(req, res, next) {
  try {
    let doc = await findOrderByIdOrUuid(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    doc = await ensureOrderUuid(doc);
    const plain = doc.toObject ? doc.toObject() : doc;
    const priced = recalculateOrderPricing(plain);
    const pdf = await buildOrderInvoicePdf({
      order: {
        ...plain,
        ...priced,
        placedAt: plain.createdAt,
      },
      customer: plain.customer,
    });

    const filename = invoiceFilename(plain);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', pdf.length);
    return res.send(pdf);
  } catch (err) {
    next(err);
  }
}

export async function updateOrderStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!status || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `status must be one of: ${VALID_STATUSES.join(', ')}`,
      });
    }

    let doc = await findOrderByIdOrUuid(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    doc = await Order.findByIdAndUpdate(
      doc._id,
      { status },
      { returnDocument: 'after', runValidators: true },
    ).lean();

    if (!doc) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    return res.json({ order: serializeOrder(doc) });
  } catch (err) {
    next(err);
  }
}

export async function deleteOrder(req, res, next) {
  try {
    const doc = await findOrderByIdOrUuid(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    await Order.findByIdAndDelete(doc._id);

    return res.json({ message: 'Order deleted.', id: String(doc._id) });
  } catch (err) {
    next(err);
  }
}

export async function updateOrderPricing(req, res, next) {
  try {
    const doc = await findOrderByIdOrUuid(req.params.id);
    if (!doc) {
      return res.status(404).json({ message: 'Order not found.' });
    }

    const plain = doc.toObject ? doc.toObject() : doc;
    const adjusted = applyAdminPricingAdjustments(plain, req.body || {});

    doc.set({
      items: adjusted.items,
      subtotal: adjusted.subtotal,
      total: adjusted.total,
      adminOrderDiscountPercent: adjusted.adminOrderDiscountPercent,
      adminOrderDiscountAmount: adjusted.adminOrderDiscountAmount,
    });
    doc.markModified('items');
    await doc.save();

    const saved = doc.toObject();
    return res.json({ order: serializeOrder(saved) });
  } catch (err) {
    if (err.status) {
      return res.status(err.status).json({ message: err.message });
    }
    next(err);
  }
}
