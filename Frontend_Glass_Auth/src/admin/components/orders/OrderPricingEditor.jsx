import { useEffect, useMemo, useState } from "react";
import { Loader2 } from "lucide-react";
import { formatINR } from "@/admin/lib/format";
import { recalculateOrderPricing } from "@/admin/lib/orderPricing";
import { patchOrderPricing } from "@/admin/api/ordersApi";

const inputClass =
  "w-full rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-900 focus:outline-none focus:border-slate-600";

/** Stop mouse-wheel from incrementing number inputs while scrolling the panel. */
function blockWheelOnNumberInput(e) {
  e.currentTarget.blur();
}

export default function OrderPricingEditor({ order, onUpdated, onError }) {
  const [orderDiscType, setOrderDiscType] = useState("percent");
  const [orderDiscValue, setOrderDiscValue] = useState("");
  const [lineDrafts, setLineDrafts] = useState({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!order) return;
    if ((order.adminOrderDiscountAmount || 0) > 0) {
      setOrderDiscType("amount");
      setOrderDiscValue(String(order.adminOrderDiscountAmount));
    } else if ((order.adminOrderDiscountPercent || 0) > 0) {
      setOrderDiscType("percent");
      setOrderDiscValue(String(order.adminOrderDiscountPercent));
    } else {
      setOrderDiscType("percent");
      setOrderDiscValue("");
    }

    const drafts = {};
    for (const item of order.items || []) {
      const sku = item.sku;
      if ((item.adminExtraPercent || 0) > 0) {
        drafts[sku] = { type: "percent", value: String(item.adminExtraPercent) };
      } else if (item.adminUnitPrice != null) {
        drafts[sku] = { type: "unitPrice", value: String(item.adminUnitPrice) };
      } else {
        drafts[sku] = { type: "percent", value: "" };
      }
    }
    setLineDrafts(drafts);
    setSaved(false);
  }, [order?.id, order?.updatedAt]);

  const previewOrder = useMemo(() => {
    if (!order) return null;
    const items = (order.items || []).map((item) => {
      const draft = lineDrafts[item.sku] || {};
      const next = { ...item };
      if (draft.type === "unitPrice" && draft.value !== "" && draft.value != null) {
        next.adminUnitPrice = Number(draft.value);
        next.adminExtraPercent = 0;
      } else if (draft.value !== "" && draft.value != null) {
        next.adminExtraPercent = Number(draft.value) || 0;
        next.adminUnitPrice = null;
      } else {
        next.adminExtraPercent = 0;
        next.adminUnitPrice = null;
      }
      return next;
    });

    let adminOrderDiscountPercent = order.adminOrderDiscountPercent || 0;
    let adminOrderDiscountAmount = order.adminOrderDiscountAmount || 0;
    if (orderDiscValue !== "" && orderDiscValue != null) {
      const v = Number(orderDiscValue) || 0;
      if (orderDiscType === "percent") {
        adminOrderDiscountPercent = v;
        adminOrderDiscountAmount = 0;
      } else {
        adminOrderDiscountAmount = v;
        adminOrderDiscountPercent = 0;
      }
    } else {
      adminOrderDiscountPercent = 0;
      adminOrderDiscountAmount = 0;
    }

    return recalculateOrderPricing({
      items,
      adminOrderDiscountPercent,
      adminOrderDiscountAmount,
    });
  }, [order, lineDrafts, orderDiscType, orderDiscValue]);

  const setLineDraft = (sku, patch) => {
    setSaved(false);
    setLineDrafts((prev) => ({
      ...prev,
      [sku]: { ...(prev[sku] || { type: "percent", value: "" }), ...patch },
    }));
  };

  const buildPayload = () => {
    const lines = (order.items || []).map((item) => {
      const draft = lineDrafts[item.sku] || {};
      if (draft.value === "" || draft.value == null) {
        return { sku: item.sku, clear: true };
      }
      if (draft.type === "unitPrice") {
        return { sku: item.sku, type: "unitPrice", value: Number(draft.value) };
      }
      return { sku: item.sku, type: "percent", value: Number(draft.value) || 0 };
    });

    const payload = { lines };
    if (orderDiscValue !== "" && orderDiscValue != null) {
      payload.orderDiscount = {
        type: orderDiscType,
        value: Number(orderDiscValue) || 0,
      };
    } else if (
      (order.adminOrderDiscountPercent || 0) > 0
      || (order.adminOrderDiscountAmount || 0) > 0
    ) {
      payload.orderDiscount = null;
    }
    return payload;
  };

  const applyPricing = async () => {
    if (!order?.id || busy) return;
    setBusy(true);
    onError?.("");
    try {
      const res = await patchOrderPricing(order.id, buildPayload());
      setSaved(true);
      onUpdated?.(res.order);
    } catch (err) {
      onError?.(err.message || "Could not update pricing.");
    } finally {
      setBusy(false);
    }
  };

  const clearAll = async () => {
    if (!order?.id || busy) return;
    setBusy(true);
    onError?.("");
    try {
      const res = await patchOrderPricing(order.id, {
        orderDiscount: null,
        lines: (order.items || []).map((item) => ({ sku: item.sku, clear: true })),
      });
      setSaved(true);
      onUpdated?.(res.order);
    } catch (err) {
      setSaved(false);
      onError?.(err.message || "Could not reset pricing.");
    } finally {
      setBusy(false);
    }
  };

  if (!order?.items?.length) return null;

  return (
    <section className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Extra discount
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            On top of showroom pricing — updates the bill and invoice automatically.
          </p>
        </div>
        <button
          type="button"
          onClick={clearAll}
          disabled={busy}
          className="text-xs font-medium text-slate-600 hover:text-slate-900 disabled:opacity-50"
        >
          Reset all
        </button>
      </div>

      <div className="space-y-2">
        {(order.items || []).map((item) => {
          const draft = lineDrafts[item.sku] || { type: "percent", value: "" };
          const catalog = item.catalogUnitPrice ?? item.effectivePrice ?? item.price;
          const previewLine = previewOrder?.items?.find((i) => i.sku === item.sku);
          return (
            <div
              key={item.sku}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 space-y-2"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{item.name}</p>
                  <p className="text-[11px] font-mono text-slate-500">{item.sku}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs text-slate-500">Catalog</p>
                  <p className="text-sm font-medium tabular-nums">{formatINR(catalog)}</p>
                  {previewLine && previewLine.price < catalog && (
                    <p className="text-xs font-semibold text-emerald-700 tabular-nums">
                      → {formatINR(previewLine.price)}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap gap-2 items-end">
                <label className="text-[11px] font-medium text-slate-600">
                  Adjustment
                  <select
                    value={draft.type}
                    onChange={(e) => setLineDraft(item.sku, { type: e.target.value })}
                    className={`${inputClass} mt-0.5 min-w-[7rem]`}
                  >
                    <option value="percent">Extra % off</option>
                    <option value="unitPrice">Set unit ₹</option>
                  </select>
                </label>
                <label className="flex-1 min-w-[5rem] text-[11px] font-medium text-slate-600">
                  {draft.type === "percent" ? "Extra %" : "Unit price ₹"}
                  <input
                    type="number"
                    min={0}
                    max={draft.type === "percent" ? 100 : catalog}
                    step={draft.type === "percent" ? 1 : 1}
                    value={draft.value}
                    onChange={(e) => setLineDraft(item.sku, { value: e.target.value })}
                    onWheel={blockWheelOnNumberInput}
                    placeholder={draft.type === "percent" ? "0" : String(catalog)}
                    className={`${inputClass} mt-0.5`}
                  />
                </label>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white px-3 py-2.5 space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Whole order discount
        </p>
        <div className="flex flex-wrap gap-2 items-end">
          <label className="text-[11px] font-medium text-slate-600">
            Type
            <select
              value={orderDiscType}
              onChange={(e) => { setOrderDiscType(e.target.value); setSaved(false); }}
              className={`${inputClass} mt-0.5 min-w-[7rem]`}
            >
              <option value="percent">% off subtotal</option>
              <option value="amount">Flat ₹ off</option>
            </select>
          </label>
          <label className="flex-1 min-w-[5rem] text-[11px] font-medium text-slate-600">
            Value
            <input
              type="number"
              min={0}
              value={orderDiscValue}
              onChange={(e) => { setOrderDiscValue(e.target.value); setSaved(false); }}
              onWheel={blockWheelOnNumberInput}
              placeholder="0"
              className={`${inputClass} mt-0.5`}
            />
          </label>
        </div>
      </div>

      {previewOrder && (
        <div className="rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm space-y-1">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="tabular-nums">{formatINR(previewOrder.subtotal)}</span>
          </div>
          {(Number(orderDiscValue) || 0) > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Order discount</span>
              <span className="tabular-nums">
                {orderDiscType === "percent"
                  ? `−${orderDiscValue}%`
                  : `−${formatINR(Number(orderDiscValue))}`}
              </span>
            </div>
          )}
          <div className="flex justify-between font-semibold text-slate-900 pt-1 border-t border-slate-200">
            <span>New total</span>
            <span className="tabular-nums">{formatINR(previewOrder.total)}</span>
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={applyPricing}
        disabled={busy}
        className="w-full inline-flex items-center justify-center gap-2 rounded-lg border-2 border-slate-800 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60 transition"
      >
        {busy && <Loader2 className="w-4 h-4 animate-spin" />}
        {saved ? "Bill updated" : "Update bill"}
      </button>
      {saved && (
        <p className="text-xs text-emerald-700 text-center">
          Totals and line items below reflect the new bill.
        </p>
      )}
    </section>
  );
}
