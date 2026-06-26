import { formatINR } from "@/admin/lib/format";
import NumericCell from "@/admin/components/shared/NumericCell";

export default function OrderLineItemsTable({ items = [] }) {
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
            const line = (item.price || 0) * (item.qty || 1);
            return (
              <tr key={item.sku} className="border-b border-slate-100 last:border-0">
                <td className="px-3 py-2.5 overflow-hidden">
                  <div className="flex items-center gap-2 min-w-0">
                    {item.image && (
                      <img
                        src={item.image}
                        alt=""
                        className="w-8 h-8 rounded border border-slate-200 object-contain bg-white shrink-0"
                      />
                    )}
                    <span
                      className="truncate text-sm text-slate-800 min-w-0"
                      title={item.name}
                    >
                      {item.name}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-2.5 font-mono text-xs text-slate-600 truncate" title={item.sku}>
                  {item.sku}
                </td>
                <td className="px-3 py-2.5 align-top">
                  <NumericCell>{item.qty}</NumericCell>
                </td>
                <td className="px-3 py-2.5 align-top">
                  <NumericCell className="whitespace-nowrap">{formatINR(item.price)}</NumericCell>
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
