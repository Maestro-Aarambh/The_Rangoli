/**
 * Server-side cart / order line-item pricing — never trust client prices.
 */

import Product from '../models/product.model.js';
import {
  getPricingContext,
  resolveProductPricing,
  normalizeSku,
} from './pricing.util.js';

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function findProductBySku(sku) {
  const normalized = normalizeSku(sku);
  if (!normalized) return null;
  return Product.findOne({
    sku: { $regex: new RegExp(`^${escapeRegex(normalized)}$`, 'i') },
  }).lean();
}

/**
 * Resolve cart items to priced line items for order creation.
 * @throws Error with message suitable for 400 response
 */
export async function resolveOrderLineItems(clientItems) {
  if (!Array.isArray(clientItems) || clientItems.length === 0) {
    throw Object.assign(new Error('Cart is empty.'), { status: 400 });
  }

  const ctx = await getPricingContext();
  const resolved = [];

  for (const item of clientItems) {
    const sku = normalizeSku(item.sku);
    const qty = Math.max(1, parseInt(item.qty, 10) || 1);

    if (!sku) {
      throw Object.assign(new Error('Each cart item must include a valid SKU.'), { status: 400 });
    }

    const product = await findProductBySku(sku);
    if (!product) {
      throw Object.assign(new Error(`Product not found: ${sku}`), { status: 400 });
    }

    const pricing = resolveProductPricing(product, ctx);
    if (!pricing.isVisible) {
      throw Object.assign(
        new Error(`${product.name || sku} is no longer available.`),
        { status: 400 },
      );
    }

    resolved.push({
      sku: normalizeSku(product.sku) || sku,
      name: product.name || item.name || sku,
      qty,
      listPrice: pricing.listPrice,
      effectivePrice: pricing.effectivePrice,
      catalogUnitPrice: pricing.effectivePrice,
      discountPercent: pricing.discountPercent,
      price: pricing.effectivePrice,
      category: item.category || product.source_collection || product.category || '',
      image: item.image || product.images?.[0] || '',
      productId: item.productId || String(product._id || ''),
    });
  }

  return resolved;
}

export function orderTotalFromItems(items) {
  return items.reduce(
    (sum, i) => sum + (Number(i.effectivePrice ?? i.price) || 0) * (Number(i.qty) || 1),
    0,
  );
}

function roundInr(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.round(v));
}

function catalogUnitPrice(item) {
  const baseline = Number(item.catalogUnitPrice ?? item.effectivePrice);
  if (Number.isFinite(baseline) && baseline > 0) return baseline;
  return Number(item.price) || 0;
}

function computeLineUnitPrice(item) {
  const catalog = catalogUnitPrice(item);
  if (!catalog) return 0;

  const adminUnit = item.adminUnitPrice;
  if (adminUnit != null && adminUnit !== '' && Number(adminUnit) >= 0) {
    return roundInr(Math.min(Number(adminUnit), catalog));
  }

  const extra = Number(item.adminExtraPercent) || 0;
  if (extra > 0) {
    const pct = Math.min(100, Math.max(0, extra));
    return roundInr(catalog * (1 - pct / 100));
  }

  return catalog;
}

/**
 * Recompute billed line prices and order total from stored adjustments.
 */
export function recalculateOrderPricing(orderLike) {
  const src = orderLike?.items ? orderLike : { items: [] };
  const orderPct = Number(src.adminOrderDiscountPercent) || 0;
  const orderAmt = Number(src.adminOrderDiscountAmount) || 0;

  const items = (src.items || []).map((item) => {
    const catalog = catalogUnitPrice(item);
    const unit = computeLineUnitPrice({ ...item, effectivePrice: catalog, catalogUnitPrice: catalog });
    return {
      ...item,
      catalogUnitPrice: catalog,
      effectivePrice: catalog,
      price: unit,
    };
  });

  let subtotal = items.reduce(
    (sum, i) => sum + (Number(i.price) || 0) * (Number(i.qty) || 1),
    0,
  );

  let total = subtotal;
  if (orderPct > 0) {
    total = roundInr(total * (1 - Math.min(100, orderPct) / 100));
  }
  if (orderAmt > 0) {
    total = roundInr(Math.max(0, total - orderAmt));
  }

  return { items, subtotal, total };
}

/**
 * Apply admin pricing adjustments from API body and return recalculated order fields.
 * @throws Error with status 400
 */
export function applyAdminPricingAdjustments(order, body = {}) {
  const draft = {
    ...order,
    items: (order.items || []).map((i) => ({ ...i })),
    adminOrderDiscountPercent: order.adminOrderDiscountPercent || 0,
    adminOrderDiscountAmount: order.adminOrderDiscountAmount || 0,
  };

  if (body.orderDiscount !== undefined) {
    if (body.orderDiscount === null) {
      draft.adminOrderDiscountPercent = 0;
      draft.adminOrderDiscountAmount = 0;
    } else {
      const { type, value } = body.orderDiscount || {};
      const num = Number(value);
      if (!Number.isFinite(num) || num < 0) {
        throw Object.assign(new Error('Invalid order discount value.'), { status: 400 });
      }
      if (type === 'percent') {
        if (num > 100) {
          throw Object.assign(new Error('Order discount cannot exceed 100%.'), { status: 400 });
        }
        draft.adminOrderDiscountPercent = num;
        draft.adminOrderDiscountAmount = 0;
      } else if (type === 'amount') {
        draft.adminOrderDiscountAmount = roundInr(num);
        draft.adminOrderDiscountPercent = 0;
      } else {
        throw Object.assign(new Error('orderDiscount.type must be "percent" or "amount".'), { status: 400 });
      }
    }
  }

  if (Array.isArray(body.lines)) {
    for (const adj of body.lines) {
      const sku = normalizeSku(adj?.sku);
      if (!sku) continue;
      const item = draft.items.find((i) => normalizeSku(i.sku) === sku);
      if (!item) {
        throw Object.assign(new Error(`Line item not found: ${sku}`), { status: 400 });
      }

      if (adj.clear || adj.type == null) {
        item.adminExtraPercent = 0;
        item.adminUnitPrice = null;
        continue;
      }

      const catalog = catalogUnitPrice(item);
      if (adj.type === 'percent') {
        const pct = Number(adj.value);
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
          throw Object.assign(new Error(`Invalid extra discount for ${sku}.`), { status: 400 });
        }
        item.adminExtraPercent = pct;
        item.adminUnitPrice = null;
      } else if (adj.type === 'unitPrice') {
        const unit = Number(adj.value);
        if (!Number.isFinite(unit) || unit < 0) {
          throw Object.assign(new Error(`Invalid unit price for ${sku}.`), { status: 400 });
        }
        if (unit > catalog) {
          throw Object.assign(
            new Error(`Unit price for ${sku} cannot exceed catalogue price (₹${catalog}).`),
            { status: 400 },
          );
        }
        item.adminUnitPrice = roundInr(unit);
        item.adminExtraPercent = 0;
      } else {
        throw Object.assign(new Error('Line adjustment type must be "percent" or "unitPrice".'), { status: 400 });
      }
    }
  }

  const priced = recalculateOrderPricing(draft);

  if (priced.subtotal > 0 && (draft.adminOrderDiscountAmount || 0) > priced.subtotal) {
    throw Object.assign(new Error('Order discount amount exceeds subtotal.'), { status: 400 });
  }

  return {
    items: priced.items,
    subtotal: priced.subtotal,
    total: priced.total,
    adminOrderDiscountPercent: draft.adminOrderDiscountPercent || 0,
    adminOrderDiscountAmount: draft.adminOrderDiscountAmount || 0,
  };
}
