import { formatINR } from "@/admin/lib/format";
import NumericCell from "@/admin/components/shared/NumericCell";
import TruncatedCell from "@/admin/components/shared/TruncatedCell";

export default function OrderLineItemsTable({ items = [] }) {
  if (!items.length) {
    return <p className="text-sm text-slate-500">No line items.</p>;
  }

  return (
    <div className="rounded-lg border border-slate-200 overflow-hidden">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-200">
            <th className="px-3 py-2 text-xs font-semibold uppercase text-slate-500">Product</th>
            <th className="px-3 py-2 text-xs font-semibold uppercase text-slate-500 w-24">SKU</th>
            <th className="px-3 py-2 text-xs font-semibold uppercase text-slate-500 w-14 text-right">Qty</th>
            <th className="px-3 py-2 text-xs font-semibold uppercase text-slate-500 w-24 text-right">Unit</th>
            <th className="px-3 py-2 text-xs font-semibold uppercase text-slate-500 w-24 text-right">Line</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item) => {
            const line = (item.price || 0) * (item.qty || 1);
            return (
              <tr key={item.sku} className="border-b border-slate-100 last:border-0">
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.image && (
                      <img
                        src={item.image}
                        alt=""
                        className="w-8 h-8 rounded border border-slate-200 object-contain bg-white shrink-0"
                      />
                    )}
                    <TruncatedCell text={item.name} maxWidth="14rem" />
                  </div>
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{item.sku}</td>
                <td className="px-3 py-2.5">
                  <NumericCell>{item.qty}</NumericCell>
                </td>
                <td className="px-3 py-2.5">
                  <NumericCell>{formatINR(item.price)}</NumericCell>
                </td>
                <td className="px-3 py-2.5">
                  <NumericCell className="font-medium">{formatINR(line)}</NumericCell>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
