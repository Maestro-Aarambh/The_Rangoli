import { useState, useMemo, useEffect, useCallback } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { RefreshCw } from "lucide-react";
import useOrdersList from "@/admin/hooks/useOrdersList";
import useOrderStats from "@/admin/hooks/useOrderStats";
import { ADMIN_ORDER_PLACED_EVENT } from "@/admin/hooks/useAdminOrderNotifications";
import OrdersSummaryCards from "@/admin/components/orders/OrdersSummaryCards";
import OrdersVolumeChart from "@/admin/components/orders/OrdersVolumeChart";
import StatsRangePicker from "@/admin/components/orders/StatsRangePicker";
import OrdersToolbar from "@/admin/components/orders/OrdersToolbar";
import OrdersTable from "@/admin/components/orders/OrdersTable";
import OrderDetailDrawer from "@/admin/components/orders/OrderDetailDrawer";
import { useAdminOrderNotificationStore } from "@/admin/components/notifications/AdminOrderNotification";

import {
  defaultMonthYearIST,
  joinMonthKey,
  statsRangeSummary,
} from "@/admin/lib/format";

const PAGE_SIZE = 20;

export default function OrdersDashboardPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("pending");
  const [search, setSearch] = useState("");
  const [searchApplied, setSearchApplied] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [statsRange, setStatsRange] = useState("7d");
  const [statsMonthPart, setStatsMonthPart] = useState(() => defaultMonthYearIST().month);
  const [statsYear, setStatsYear] = useState(() => Number(defaultMonthYearIST().year));

  const statsMonth = useMemo(
    () => joinMonthKey(statsYear, statsMonthPart),
    [statsYear, statsMonthPart],
  );

  const { stats, loading: statsLoading, reload: reloadStats } = useOrderStats(
    statsRange,
    statsRange === "month" ? statsMonth : "",
  );
  const { data, loading, error, reload } = useOrdersList({
    page,
    limit: PAGE_SIZE,
    status,
    search: searchApplied,
  });

  const refreshAll = () => {
    reload();
    reloadStats();
  };

  const { clearByOrderId } = useAdminOrderNotificationStore();

  const openOrderDetail = useCallback(
    (orderId) => {
      setSelectedId(orderId);
      clearByOrderId(orderId);
    },
    [clearByOrderId],
  );

  useEffect(() => {
    const onNewOrder = () => refreshAll();
    window.addEventListener(ADMIN_ORDER_PLACED_EVENT, onNewOrder);
    return () => window.removeEventListener(ADMIN_ORDER_PLACED_EVENT, onNewOrder);
  }, [reload, reloadStats]);

  useEffect(() => {
    const openOrderId = location.state?.openOrderId;
    if (!openOrderId) return;
    openOrderDetail(openOrderId);
    navigate(location.pathname, { replace: true, state: {} });
  }, [location.pathname, location.state, navigate, openOrderDetail]);

  const handleStatusFilter = (s) => {
    setStatus(s);
    setPage(1);
  };

  const handleStatsRangeChange = (nextRange) => {
    setStatsRange(nextRange);
  };

  const handleSearchChange = (value) => {
    setSearch(value);
    if (!value.trim()) {
      setSearchApplied("");
      setPage(1);
    }
  };

  const handleSearchSubmit = () => {
    setSearchApplied(search.trim());
    setPage(1);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-950">Orders</h1>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <p className="text-xs font-medium text-slate-600">
          Summary for {statsRangeSummary(stats?.range ?? statsRange, stats?.month ?? statsMonth)}
        </p>
        <StatsRangePicker
          value={statsRange}
          monthPart={statsMonthPart}
          year={statsYear}
          onChange={handleStatsRangeChange}
          onMonthPartChange={setStatsMonthPart}
          onYearChange={setStatsYear}
          disabled={statsLoading}
        />
      </div>

      <div className="grid gap-3 lg:grid-cols-[1fr_minmax(220px,320px)] lg:items-stretch">
        <OrdersSummaryCards stats={stats} loading={statsLoading} />
        <OrdersVolumeChart
          volumeByDay={stats?.volumeByDay}
          loading={statsLoading}
          range={stats?.range ?? statsRange}
          granularity={stats?.granularity ?? "day"}
          month={stats?.month ?? statsMonth}
        />
      </div>

      <section className="pt-1">
        <div className="sticky top-[4.5rem] z-30 -mx-1 px-1 py-3 space-y-3 bg-slate-100 border-b border-slate-200/90 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">All orders</h2>
            <button
              type="button"
              onClick={refreshAll}
              className="inline-flex items-center gap-2 self-start rounded-lg border-2 border-slate-400 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition shadow-sm"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Refresh
            </button>
          </div>

          <OrdersToolbar
            status={status}
            onStatusChange={handleStatusFilter}
            search={search}
            onSearchChange={handleSearchChange}
            onSearchSubmit={handleSearchSubmit}
            total={data?.pagination?.total}
          />
        </div>

        <div className="space-y-3 pt-3">
          {error && (
            <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <OrdersTable
            orders={data?.orders ?? []}
            loading={loading}
            pagination={data?.pagination}
            page={page}
            onPageChange={setPage}
            onRefresh={refreshAll}
            onOpenDetail={(order) => openOrderDetail(order.id)}
            onDeleted={refreshAll}
          />
        </div>
      </section>

      <OrderDetailDrawer
        orderId={selectedId}
        onClose={() => setSelectedId(null)}
        onUpdated={refreshAll}
        onDeleted={refreshAll}
      />
    </div>
  );
}
