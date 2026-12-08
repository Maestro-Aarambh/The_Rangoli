import { useCallback, useEffect, useState } from "react";
import { RefreshCw, Search, Trash2, UserPlus } from "lucide-react";
import { deleteUser, fetchAdminUsers, promoteUserToEmployee } from "@/admin/api/usersApi";
import AdminConfirmDialog from "@/admin/components/shared/AdminConfirmDialog";
import UserOrdersDrawer from "@/admin/components/users/UserOrdersDrawer";
import OrderDetailDrawer from "@/admin/components/orders/OrderDetailDrawer";
import { formatDateTime } from "@/admin/lib/format";

const PAGE_SIZE = 20;

export default function UsersManagementPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [searchApplied, setSearchApplied] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState(null);
  const [actionType, setActionType] = useState(null);
  const [promoteTarget, setPromoteTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [ordersUser, setOrdersUser] = useState(null);
  const [selectedOrderId, setSelectedOrderId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const result = await fetchAdminUsers({
        page,
        limit: PAGE_SIZE,
        search: searchApplied,
      });
      setData(result);
    } catch (err) {
      setError(err.message);
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [page, searchApplied]);

  useEffect(() => {
    load();
  }, [load]);

  const handlePromoteConfirm = async () => {
    if (!promoteTarget) return;
    setActionId(promoteTarget.id);
    setActionType("promote");
    try {
      await promoteUserToEmployee(promoteTarget.id);
      setPromoteTarget(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId(null);
      setActionType(null);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setActionId(deleteTarget.id);
    setActionType("delete");
    try {
      await deleteUser(deleteTarget.id);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setActionId(null);
      setActionType(null);
    }
  };

  const users = data?.users ?? [];
  const pagination = data?.pagination;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-950">Users</h1>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-2 self-start rounded-lg border-2 border-slate-400 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition shadow-sm"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <form
        className="relative max-w-lg"
        onSubmit={(e) => {
          e.preventDefault();
          setSearchApplied(search.trim());
          setPage(1);
        }}
      >
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            if (!e.target.value.trim()) {
              setSearchApplied("");
              setPage(1);
            }
          }}
          placeholder="Search name, phone, email…"
          className="w-full rounded-xl border-2 border-slate-400 bg-white py-2.5 pl-10 pr-3 text-sm font-medium text-slate-900 shadow-sm placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
        />
      </form>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <div className="rounded-xl border-2 border-slate-300 bg-white shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b-2 border-slate-200">
              <tr>
                <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-600">Name</th>
                <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-600">Phone</th>
                <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-600">Email</th>
                <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-600">Joined</th>
                <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-600 text-center">Orders</th>
                <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-slate-600 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Loading users…
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No users found
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr
                    key={user.id}
                    className="border-t border-slate-200 hover:bg-slate-50/80 cursor-pointer"
                    onClick={() => setOrdersUser(user)}
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">{user.name}</td>
                    <td className="px-4 py-3 text-slate-700 tabular-nums">{user.phone}</td>
                    <td className="px-4 py-3 text-slate-600">{user.email || "—"}</td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatDateTime(user.createdAt)}</td>
                    <td className="px-4 py-3 text-center text-xs font-semibold text-slate-700 tabular-nums">
                      {user.orderCount ?? 0}
                    </td>
                    <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex flex-wrap items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={Boolean(actionId)}
                          onClick={() => setPromoteTarget({ id: user.id, name: user.name })}
                          className="inline-flex items-center gap-1.5 rounded-lg border-2 border-slate-800 bg-slate-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 disabled:opacity-50 transition"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          {actionId === user.id && actionType === "promote" ? "Promoting…" : "Make employee"}
                        </button>
                        <button
                          type="button"
                          disabled={Boolean(actionId)}
                          onClick={() => setDeleteTarget({ id: user.id, name: user.name })}
                          className="inline-flex items-center gap-1.5 rounded-lg border-2 border-red-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {actionId === user.id && actionType === "delete" ? "Deleting…" : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pagination && pagination.pages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            Prev
          </button>
          <span className="text-xs text-slate-600 tabular-nums">
            Page {page} of {pagination.pages}
          </span>
          <button
            type="button"
            disabled={page >= pagination.pages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded-lg border-2 border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}

      <AdminConfirmDialog
        open={Boolean(promoteTarget)}
        onOpenChange={(open) => !open && !actionId && setPromoteTarget(null)}
        title="Add to team as employee?"
        description={
          promoteTarget ? (
            <>
              <span className="font-medium text-slate-900">{promoteTarget.name}</span> will move from
              Users to Employees and keep full storefront access. You can move them back from the
              Employees page if this was a mistake.
            </>
          ) : null
        }
        confirmLabel="Add employee"
        cancelLabel="Not now"
        loading={actionType === "promote" && Boolean(actionId)}
        onConfirm={handlePromoteConfirm}
      />

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && !actionId && setDeleteTarget(null)}
        title="Delete user account?"
        description={
          deleteTarget ? (
            <>
              This permanently deletes{" "}
              <span className="font-medium text-slate-900">{deleteTarget.name}</span>&apos;s account.
              They can sign up again later with the same phone number.
            </>
          ) : null
        }
        confirmLabel="Delete user"
        cancelLabel="Keep account"
        destructive
        loading={actionType === "delete" && Boolean(actionId)}
        onConfirm={handleDeleteConfirm}
      />

      <UserOrdersDrawer
        user={ordersUser}
        onClose={() => setOrdersUser(null)}
        onOpenOrder={(orderId) => setSelectedOrderId(orderId)}
      />

      <OrderDetailDrawer
        orderId={selectedOrderId}
        onClose={() => setSelectedOrderId(null)}
      />
    </div>
  );
}
