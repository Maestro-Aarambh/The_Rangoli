import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { Bell, X } from "lucide-react";
import { formatINR, formatDateTime } from "@/admin/lib/format";
import { randomUUID } from "@/lib/uuid";

const AdminOrderNotificationContext = createContext(null);

const AUTO_DISMISS_MS = 7000;
const MAX_TOAST = 2;
const MAX_RECENT = 25;
const STORAGE_KEY = "rangoli_admin_recent_order_notifications";

function loadStoredRecent() {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredRecent(items) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    /* ignore quota errors */
  }
}

function NotificationToast({ item, onDismiss, onView }) {
  const { payload } = item;
  const ref = payload.ref ? `#${payload.ref}` : "New";
  const name = payload.customerName || "Customer";
  const total = formatINR(payload.total ?? 0);
  const items = payload.itemCount ?? 0;

  return (
    <div
      role="status"
      className="relative overflow-hidden rounded-xl border-2 border-slate-300 bg-white shadow-2xl animate-in slide-in-from-top-2 fade-in duration-300"
    >
      <div className="absolute left-0 top-0 bottom-0 w-1 bg-amber-500" aria-hidden />

      <div className="flex gap-3 p-4 pr-10">
        <div className="shrink-0 w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center">
          <Bell className="w-4 h-4" strokeWidth={2} />
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-slate-900 leading-tight">
            {payload.placedBy ? "Order placed for customer" : "New order placed"}
          </p>
          {payload.placedBy && (
            <p className="text-[11px] text-slate-500 mt-0.5">by {payload.placedBy}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-mono font-semibold text-slate-800">
              {ref}
            </span>
            <span className="text-sm font-medium text-slate-800 truncate max-w-[10rem]">{name}</span>
          </div>
          <p className="mt-1 text-xs text-slate-600">
            {total}
            {items > 0 ? ` · ${items} item${items !== 1 ? "s" : ""}` : ""}
          </p>
          <button
            type="button"
            onClick={() => onView(payload)}
            className="mt-2 text-xs font-semibold text-slate-900 underline-offset-2 hover:underline"
          >
            View order
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onDismiss(item.id)}
        className="absolute right-2 top-2 p-1 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
        aria-label="Dismiss alert"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="h-0.5 bg-slate-100">
        <div
          className="h-full bg-amber-500 origin-left admin-order-notify-progress"
          style={{ animationDuration: `${AUTO_DISMISS_MS}ms` }}
        />
      </div>
    </div>
  );
}

export function AdminOrderNotificationProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [recent, setRecent] = useState(() => loadStoredRecent());
  const navigate = useNavigate();

  useEffect(() => {
    saveStoredRecent(recent);
  }, [recent]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearByOrderId = useCallback((orderId) => {
    if (!orderId) return;
    setRecent((prev) =>
      prev.filter((item) => String(item.payload.orderId) !== String(orderId)),
    );
  }, []);

  const push = useCallback((payload) => {
    if (!payload?.orderId) return;

    const receivedAt = payload.placedAt || new Date().toISOString();
    const entry = {
      id: randomUUID(),
      payload: { ...payload, placedAt: receivedAt },
      receivedAt,
    };

    setRecent((prev) => {
      const withoutDup = prev.filter(
        (item) => String(item.payload.orderId) !== String(payload.orderId),
      );
      return [entry, ...withoutDup].slice(0, MAX_RECENT);
    });

    setToasts((prev) => {
      if (prev.some((t) => String(t.payload.orderId) === String(payload.orderId))) {
        return prev;
      }
      const toastId = randomUUID();
      window.setTimeout(() => dismissToast(toastId), AUTO_DISMISS_MS);
      return [{ id: toastId, payload: entry.payload }, ...prev].slice(0, MAX_TOAST);
    });
  }, [dismissToast]);

  const openOrder = useCallback(
    (payload) => {
      clearByOrderId(payload.orderId);
      setToasts((prev) =>
        prev.filter((t) => String(t.payload.orderId) !== String(payload.orderId)),
      );
      navigate("/admin/orders", { state: { openOrderId: payload.orderId } });
    },
    [clearByOrderId, navigate],
  );

  const value = useMemo(
    () => ({ push, clearByOrderId, openOrder, recent }),
    [push, clearByOrderId, openOrder, recent],
  );

  return (
    <AdminOrderNotificationContext.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div
          className="fixed top-[5.25rem] right-4 z-[200] flex flex-col gap-2 w-[min(calc(100vw-2rem),22rem)] pointer-events-none"
          aria-live="polite"
        >
          {toasts.map((item) => (
            <div key={item.id} className="pointer-events-auto">
              <NotificationToast
                item={item}
                onDismiss={dismissToast}
                onView={openOrder}
              />
            </div>
          ))}
        </div>
      )}
    </AdminOrderNotificationContext.Provider>
  );
}

export function useAdminOrderNotificationPush() {
  const ctx = useContext(AdminOrderNotificationContext);
  if (!ctx) {
    throw new Error("useAdminOrderNotificationPush must be used within AdminOrderNotificationProvider");
  }
  return ctx.push;
}

/** Returns push fn when admin notification provider is mounted; otherwise null. */
export function useAdminOrderNotificationPushOptional() {
  const ctx = useContext(AdminOrderNotificationContext);
  return ctx?.push ?? null;
}

export function useAdminOrderNotificationStore() {
  const ctx = useContext(AdminOrderNotificationContext);
  if (!ctx) {
    throw new Error("useAdminOrderNotificationStore must be used within AdminOrderNotificationProvider");
  }
  return ctx;
}

export function formatNotificationTime(iso) {
  if (!iso) return "";
  try {
    return formatDateTime(iso);
  } catch {
    return "";
  }
}
