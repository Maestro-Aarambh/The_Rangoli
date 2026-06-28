import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { formatINR } from "@/admin/lib/format";
import NumericCell from "@/admin/components/shared/NumericCell";
import { lookupProductBySku } from "@/api/products";
import { productDetailPath } from "@/lib/productPath";

function OrderLineItemProductCell({ item, linkProducts, onNavigate }) {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  const openProduct = async () => {
    if (busy) return;

    let path = productDetailPath(item.category, item.productId);
    if (!path && item.sku) {
      setBusy(true);
      try {
        const hit = await lookupProductBySku(item.sku, item.category);
        path = productDetailPath(hit.category, hit.id);
      } catch {
        return;
      } finally {
        setBusy(false);
      }
    }

    if (!path) return;
    onNavigate?.();
    navigate(path);
  };

  const nameClass = linkProducts
    ? "truncate text-sm text-left text-ink min-w-0 hover:text-brand hover:underline underline-offset-2 disabled:opacity-60"
    : "truncate text-sm text-slate-800 min-w-0";

  const nameEl = linkProducts ? (
    <button
      type="button"
      onClick={openProduct}
      disabled={busy}
      className={nameClass}
      title={`View ${item.name}`}
    >
      {busy ? "Opening…" : item.name}
    </button>
  ) : (
    <span className={nameClass} title={item.name}>
      {item.name}
    </span>
  );

  const imageEl = item.image ? (
    linkProducts ? (
      <button
        type="button"
        onClick={openProduct}
        disabled={busy}
        className="shrink-0 rounded border border-slate-200 overflow-hidden hover:border-brand/50 transition-colors disabled:opacity-60"
        title={`View ${item.name}`}
      >
        <img
          src={item.image}
          alt=""
          className="w-8 h-8 object-contain bg-white"
        />
      </button>
    ) : (
      <img
        src={item.image}
        alt=""
        className="w-8 h-8 rounded border border-slate-200 object-contain bg-white shrink-0"
      />
    )
  ) : null;

  return (
    <div className="flex items-center gap-2 min-w-0">
      {imageEl}
      {nameEl}
    </div>
  );
}

export default function OrderLineItemsTable({
  items = [],
  linkProducts = false,
  onNavigate,
}) {
  if (!items.length) {
    return <p className="text-sm text-slate-500">No line items.</p>;
  }

  return (
    <div className="rounded-lg border border-slate-200 overflow-x-auto">
      <table className="w-full min-w-[32rem] table-fixed text-left text-sm">
        <colgroup>
          <col style={{ width: "32%" }} />
          <col style={{ width: "16%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "21%" }} />
          <col style={{ width: "21%" }} />
        </colgroup>
        <thead>
          <tr className="bg-slate-50 border-b border-slate-200">
            <th className="px-3 py-2 text-xs font-semibold uppercase text-slate-500">
              Product
            </th>
            <th className="px-3 py-2 text-xs font-semibold uppercase text-slate-500">
              SKU
            </th>
            <th className="px-3 py-2 text-xs font-semibold uppercase text-slate-500 text-right">
              Qty
            </th>
            <th className="px-3 py-2 text-xs font-semibold uppercase text-slate-500 text-right">
              Unit
            </th>
            <th className="px-3 py-2 text-xs font-semibold uppercase text-slate-500 text-right">
              Line
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const catalog = item.catalogUnitPrice ?? item.effectivePrice ?? item.price;
            const unit = item.price ?? catalog;
            const line = unit * (item.qty || 1);
            const hasLineAdmin =
              (item.adminExtraPercent || 0) > 0
              || (item.adminUnitPrice != null && item.adminUnitPrice !== "");
            return (
              <tr key={item.sku} className="border-b border-slate-100 last:border-0">
                <td className="px-3 py-2.5 overflow-hidden">
                  <OrderLineItemProductCell
                    item={item}
                    linkProducts={linkProducts}
                    onNavigate={onNavigate}
                  />
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-600 truncate" title={item.sku}>
                  {item.sku}
                </td>
                <td className="px-3 py-2.5 align-top">
                  <NumericCell>{item.qty}</NumericCell>
                </td>
                <td className="px-3 py-2.5 align-top">
                  <NumericCell className="whitespace-nowrap">
                    {formatINR(unit)}
                    {item.listPrice > catalog && (
                      <span className="block text-[10px] text-slate-400 line-through font-normal">
                        MRP {formatINR(item.listPrice)}
                      </span>
                    )}
                    {hasLineAdmin && unit < catalog && (
                      <span className="block text-[10px] text-emerald-700 font-normal">
                        was {formatINR(catalog)}
                      </span>
                    )}
                    {!hasLineAdmin && catalog > unit && (
                      <span className="block text-[10px] text-slate-400 line-through font-normal">
                        {formatINR(catalog)}
                      </span>
                    )}
                  </NumericCell>
                </td>
                <td className="px-3 py-2.5 align-top">
                  <NumericCell className="font-medium whitespace-nowrap">{formatINR(line)}</NumericCell>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
