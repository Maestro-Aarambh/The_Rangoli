/** Client-side mirror of backend orderPricing.util recalculation (preview only). */

function roundInr(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.round(v));
}

function catalogUnitPrice(item) {
  const eff = Number(item.effectivePrice ?? item.catalogUnitPrice);
  if (Number.isFinite(eff) && eff > 0) return eff;
  return Number(item.price) || 0;
}

function computeLineUnitPrice(item) {
  const catalog = catalogUnitPrice(item);
  if (!catalog) return 0;

  const adminUnit = item.adminUnitPrice;
  if (adminUnit != null && adminUnit !== "" && Number(adminUnit) >= 0) {
    return roundInr(Math.min(Number(adminUnit), catalog));
  }

  const extra = Number(item.adminExtraPercent) || 0;
  if (extra > 0) {
    const pct = Math.min(100, Math.max(0, extra));
    return roundInr(catalog * (1 - pct / 100));
  }

  return catalog;
}

export function recalculateOrderPricing(orderLike) {
  const src = orderLike || {};
  const orderPct = Number(src.adminOrderDiscountPercent) || 0;
  const orderAmt = Number(src.adminOrderDiscountAmount) || 0;

  const items = (src.items || []).map((item) => {
    const catalog = catalogUnitPrice(item);
    const unit = computeLineUnitPrice({ ...item, effectivePrice: catalog });
    return {
      ...item,
      effectivePrice: catalog,
      catalogUnitPrice: catalog,
      price: unit,
      lineTotal: unit * (Number(item.qty) || 1),
    };
  });

  let subtotal = items.reduce((sum, i) => sum + (Number(i.lineTotal) || 0), 0);
  let total = subtotal;
  if (orderPct > 0) {
    total = roundInr(total * (1 - Math.min(100, orderPct) / 100));
  }
  if (orderAmt > 0) {
    total = roundInr(Math.max(0, total - orderAmt));
  }

  return { items, subtotal, total };
}

export function hasAdminPricing(order) {
  if (!order) return false;
  if ((order.adminOrderDiscountPercent || 0) > 0) return true;
  if ((order.adminOrderDiscountAmount || 0) > 0) return true;
  return (order.items || []).some(
    (i) => (i.adminExtraPercent || 0) > 0 || i.adminUnitPrice != null,
  );
}
