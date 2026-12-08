import { useState } from "react";
import { Link } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import useMyOrders from "@/account/hooks/useMyOrders";
import MyOrdersList from "@/account/components/orders/MyOrdersList";
import MyOrderDetailDrawer from "@/account/components/orders/MyOrderDetailDrawer";

const FILTERS = [
  { value: "active", label: "Active" },
  { value: "all", label: "All" },
  { value: "closed", label: "Past" },
];

export default function MyOrdersPage() {
  const { user } = useAuth();
  const [filter, setFilter] = useState("active");
  const [selectedId, setSelectedId] = useState(null);
  const { data, loading, error, reload } = useMyOrders({ filter, enabled: true });

  const orders = data?.orders ?? [];

  return (
    <div className="min-h-screen bg-canvas pt-[4.5rem]">
      <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-12 py-6 sm:py-8 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl text-ink">My orders</h1>
            <p className="text-sm text-muted mt-1">
              Hi {user?.name} — track quote requests and status updates.
            </p>
          </div>
          <button
            type="button"
            onClick={reload}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs border border-line bg-surface text-ink hover:border-brand/40 transition ui-press shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.8} />
            Refresh
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {FILTERS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setFilter(opt.value)}
              className={[
                "px-3 py-1.5 text-xs font-semibold border transition ui-press",
                filter === opt.value
                  ? "bg-ink text-white border-ink"
                  : "bg-surface text-ink border-line hover:border-brand/40",
              ].join(" ")}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <MyOrdersList
          orders={orders}
          loading={loading}
          error={error}
          onSelect={setSelectedId}
        />

        {!loading && orders.length === 0 && filter === "active" && (
          <p className="text-sm text-muted text-center">
            <Link to="/" className="text-ink hover:underline">
              Browse products
            </Link>
            {" "}and request a quote from your cart.
          </p>
        )}

        <MyOrderDetailDrawer
          orderId={selectedId}
          onClose={() => setSelectedId(null)}
        />
      </main>
    </div>
  );
}
