import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Lock,
  LockOpen,
  Package,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import AdminConfirmDialog from "@/admin/components/shared/AdminConfirmDialog";
import { formatINR } from "@/components/product/PriceDisplay";
import {
  fetchProductBySku,
  createProduct,
  deleteProduct,
  fetchProductChanges,
  fetchProductMeta,
  revertProductChange,
  retryProductRagSync,
  searchCatalogAdminProducts,
  updateProduct,
} from "@/admin/api/productsApi";

const EMPTY_FORM = {
  sku: "",
  name: "",
  brand: "",
  collection: "",
  source_collection: "faucets",
  type: "",
  finish: "Chrome",
  price: "",
  description: "",
  images: "",
  note: "",
  mounting_type: "",
  handle_type: "",
  body_type: "",
  material: "",
  dimensions: "",
};

function ragBadge(status) {
  const map = {
    ready: "bg-emerald-100 text-emerald-800",
    pending: "bg-amber-100 text-amber-800",
    failed: "bg-red-100 text-red-800",
    skipped: "bg-slate-100 text-slate-600",
  };
  return map[status] || "bg-slate-100 text-slate-600";
}

export default function ProductManagementPage() {
  const [meta, setMeta] = useState({ sourceCollections: [], specFields: {} });
  const [form, setForm] = useState(EMPTY_FORM);
  const [editSku, setEditSku] = useState(null);
  const [products, setProducts] = useState([]);
  const [changes, setChanges] = useState([]);
  const [search, setSearch] = useState("");
  const [searchApplied, setSearchApplied] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deleteSku, setDeleteSku] = useState(null);
  const [revertId, setRevertId] = useState(null);
  const [imageFiles, setImageFiles] = useState([]);
  const [brandLocked, setBrandLocked] = useState(false);

  const specFields = useMemo(
    () => meta.specFields?.[form.source_collection] || [],
    [meta.specFields, form.source_collection]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [metaRes, prodRes, changeRes] = await Promise.all([
        fetchProductMeta(),
        searchCatalogAdminProducts({ search: searchApplied, limit: 15 }),
        fetchProductChanges({ limit: 15 }),
      ]);
      setMeta(metaRes);
      setProducts(prodRes.products || []);
      setChanges(changeRes.changes || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [searchApplied]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const resetForm = (options = {}) => {
    const keepBrand = options.keepBrand ?? brandLocked;
    const preservedBrand = keepBrand ? form.brand : "";
    setForm({ ...EMPTY_FORM, brand: preservedBrand });
    setEditSku(null);
    setImageFiles([]);
  };

  const toggleBrandLock = () => {
    if (brandLocked) {
      setBrandLocked(false);
      return;
    }
    if (!form.brand.trim()) return;
    setBrandLocked(true);
  };

  const loadProductIntoForm = async (p) => {
    setBrandLocked(false);
    setError("");
    try {
      const { product } = await fetchProductBySku(p.sku);
      const full = product || p;
      setEditSku(full.sku);
      setForm({
        sku: full.sku || "",
        name: full.name || "",
        brand: full.brand || "",
        collection: full.collection || "",
        source_collection: full.source_collection || "faucets",
        type: full.type || "",
        finish: full.finish || full.finish_display || "Chrome",
        price: full.price ?? "",
        description: full.description || "",
        images: (full.images || []).join("\n"),
        note: "",
        mounting_type: full.mounting_type || "",
        handle_type: full.handle_type || "",
        body_type: full.body_type || "",
        material: full.material || "",
        dimensions: full.dimensions || "",
      });
      setImageFiles([]);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const body = {
        ...form,
        price: Number(form.price),
        images: form.images,
      };
      specFields.forEach((key) => {
        if (form[key]) body[key] = form[key];
      });

      let res;
      if (editSku) {
        const { sku, ...patch } = body;
        res = await updateProduct(editSku, patch, imageFiles);
      } else {
        res = await createProduct(body, imageFiles);
      }

      const imgNote = res.imagesUploaded ? ` ${res.imagesUploaded} image(s) on Cloudinary.` : "";
      setSuccess(
        `${editSku ? "Updated" : "Created"} ${res.product?.sku || form.sku}.${imgNote} RAG: ${res.ragStatus || "pending"}`
      );
      resetForm();
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteSku) return;
    setSaving(true);
    setError("");
    try {
      await deleteProduct(deleteSku);
      setSuccess(`Deleted ${deleteSku}. You can revert from the change log.`);
      if (editSku === deleteSku) resetForm();
      setDeleteSku(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRevert = async () => {
    if (!revertId) return;
    setSaving(true);
    setError("");
    try {
      const res = await revertProductChange(revertId);
      setSuccess(res.message || "Change reverted.");
      setRevertId(null);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRagRetry = async (sku) => {
    setSaving(true);
    setError("");
    try {
      const res = await retryProductRagSync(sku);
      setSuccess(`RAG sync for ${sku}: ${res.ragStatus}`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Package className="w-7 h-7" strokeWidth={1.8} />
            Products
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Add or edit catalogue products. Each save runs the RAG pipeline (embedding + vector index).
            Use the change log to revert create, update, or delete actions in the database.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </header>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border-2 border-slate-300 bg-white p-6 shadow-sm space-y-5"
      >
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-900">
            {editSku ? `Edit ${editSku}` : "Add product"}
          </h2>
          {editSku && (
            <button
              type="button"
              onClick={resetForm}
              className="text-sm font-semibold text-slate-600 hover:text-slate-900"
            >
              Cancel edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <label className="block text-sm">
            <span className="font-semibold text-slate-700">SKU *</span>
            <input
              required
              disabled={Boolean(editSku)}
              value={form.sku}
              onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
            />
          </label>
          <label className="block text-sm">
            <span className="font-semibold text-slate-700">Name *</span>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <div className="block text-sm">
            <span className="font-semibold text-slate-700 flex items-center gap-2">
              Brand *
              {brandLocked && (
                <span className="text-[10px] font-bold uppercase tracking-wide text-amber-700">
                  Locked
                </span>
              )}
            </span>
            <div className="mt-1 relative">
              <input
                required
                value={form.brand}
                onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                readOnly={brandLocked}
                className={`w-full rounded-lg border py-2 pl-3 pr-10 ${
                  brandLocked
                    ? "border-amber-300 bg-amber-50/80 text-slate-800 cursor-default"
                    : "border-slate-300"
                }`}
              />
              <button
                type="button"
                onClick={toggleBrandLock}
                disabled={!brandLocked && !form.brand.trim()}
                title={
                  brandLocked
                    ? "Unlock brand — field becomes editable again"
                    : form.brand.trim()
                      ? `Lock "${form.brand.trim()}" for the next products you add`
                      : "Enter a brand before locking"
                }
                aria-pressed={brandLocked}
                aria-label={brandLocked ? "Unlock brand" : "Lock brand"}
                className={`absolute right-1 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-8 h-8 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                  brandLocked
                    ? "text-amber-800 hover:bg-amber-100"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                }`}
              >
                {brandLocked ? (
                  <Lock className="w-4 h-4" strokeWidth={2} />
                ) : (
                  <LockOpen className="w-4 h-4" strokeWidth={2} />
                )}
              </button>
            </div>
          </div>
          <label className="block text-sm">
            <span className="font-semibold text-slate-700">Collection</span>
            <input
              value={form.collection}
              onChange={(e) => setForm((f) => ({ ...f, collection: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="font-semibold text-slate-700">Category aisle *</span>
            <select
              value={form.source_collection}
              onChange={(e) => setForm((f) => ({ ...f, source_collection: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            >
              {(meta.sourceCollections || []).map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-semibold text-slate-700">Type</span>
            <input
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              placeholder="e.g. Basin Mixer, Bib Cock"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="font-semibold text-slate-700">Finish</span>
            <input
              value={form.finish}
              onChange={(e) => setForm((f) => ({ ...f, finish: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          <label className="block text-sm">
            <span className="font-semibold text-slate-700">Price (MRP) *</span>
            <input
              required
              type="number"
              min="0"
              step="1"
              value={form.price}
              onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
              onWheel={(e) => e.currentTarget.blur()}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>
          {specFields.map((key) => (
            <label key={key} className="block text-sm">
              <span className="font-semibold text-slate-700 capitalize">{key.replace(/_/g, " ")}</span>
              <input
                value={form[key] || ""}
                onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              />
            </label>
          ))}
        </div>

        <label className="block text-sm">
          <span className="font-semibold text-slate-700">Image URLs (one per line)</span>
          <textarea
            rows={2}
            value={form.images}
            onChange={(e) => setForm((f) => ({ ...f, images: e.target.value }))}
            placeholder="Leave blank to keep existing images when editing"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
          />
        </label>

        {form.images.trim() && (
          <div className="flex flex-wrap gap-2">
            {form.images.split(/[\n,]+/).filter(Boolean).map((url) => (
              <img
                key={url}
                src={url.trim()}
                alt=""
                className="h-16 w-16 rounded-lg border border-slate-200 object-cover"
              />
            ))}
          </div>
        )}

        <label className="block text-sm">
          <span className="font-semibold text-slate-700 flex items-center gap-1">
            <Upload className="w-4 h-4" /> Upload images
          </span>
          <input
            type="file"
            accept="image/*"
            multiple
            onChange={(e) => setImageFiles(Array.from(e.target.files || []))}
            className="mt-1 block w-full text-sm"
          />
        </label>

        <label className="block text-sm">
          <span className="font-semibold text-slate-700">Change note (optional)</span>
          <input
            value={form.note}
            onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
          />
        </label>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
        >
          {saving ? "Saving…" : editSku ? "Save & re-embed" : "Create & embed"}
        </button>
      </form>

      <section className="rounded-xl border-2 border-slate-300 bg-white shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">Catalog</h2>
          <form
            className="ml-auto flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setSearchApplied(search.trim());
            }}
          >
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search SKU, name, brand…"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm w-56"
            />
            <button type="submit" className="rounded-lg bg-slate-100 px-3 py-2 text-sm font-semibold">
              <Search className="w-4 h-4" />
            </button>
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Img</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Aisle</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">RAG</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.sku} className="border-t border-slate-100 hover:bg-slate-50/80">
                  <td className="px-4 py-3">
                    {p.images?.[0] ? (
                      <img
                        src={p.images[0]}
                        alt=""
                        className="h-10 w-10 rounded border border-slate-200 object-cover"
                      />
                    ) : (
                      <span className="text-xs text-slate-400">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono font-semibold">{p.sku}</td>
                  <td className="px-4 py-3">{p.name}</td>
                  <td className="px-4 py-3 capitalize">{p.source_collection}</td>
                  <td className="px-4 py-3">{formatINR(p.price)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${ragBadge(p.rag_sync_status)}`}>
                      {p.rag_sync_status || "—"}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => loadProductIntoForm(p)}
                        className="text-xs font-semibold text-slate-700 hover:underline"
                      >
                        Edit
                      </button>
                      {p.rag_sync_status === "failed" && (
                        <button
                          type="button"
                          onClick={() => handleRagRetry(p.sku)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700"
                        >
                          <Zap className="w-3 h-3" /> Retry RAG
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setDeleteSku(p.sku)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-red-700"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && products.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">No products found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border-2 border-slate-300 bg-white shadow-sm overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-lg font-bold text-slate-900">Change log — revert in DB</h2>
          <p className="text-xs text-slate-500 mt-1">
            Each row stores before/after snapshots. Revert undoes that specific change in MongoDB.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">When</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">RAG</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {changes.map((c) => (
                <tr key={c.id} className="border-t border-slate-100">
                  <td className="px-4 py-3 text-xs text-slate-600">
                    {c.createdAt ? new Date(c.createdAt).toLocaleString() : "—"}
                  </td>
                  <td className="px-4 py-3 capitalize font-semibold">{c.action}</td>
                  <td className="px-4 py-3 font-mono">{c.sku}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${ragBadge(c.ragStatus)}`}>
                      {c.ragStatus}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {c.reverted ? (
                      <span className="text-emerald-700 font-semibold text-xs">Reverted</span>
                    ) : (
                      <span className="text-slate-600 text-xs">Active</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {!c.reverted && (
                      <button
                        type="button"
                        onClick={() => setRevertId(c.id)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline"
                      >
                        <RotateCcw className="w-3 h-3" /> Revert
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && changes.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">No changes yet.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <AdminConfirmDialog
        open={Boolean(deleteSku)}
        onOpenChange={(open) => { if (!open) setDeleteSku(null); }}
        title="Delete product?"
        description={`Delete ${deleteSku} from the catalogue? You can revert this from the change log.`}
        confirmLabel="Delete"
        destructive
        onConfirm={handleDelete}
      />

      <AdminConfirmDialog
        open={Boolean(revertId)}
        onOpenChange={(open) => { if (!open) setRevertId(null); }}
        title="Revert this change?"
        description="This restores the database to the state before this change (create/update/delete)."
        confirmLabel="Revert in DB"
        onConfirm={handleRevert}
      />
    </div>
  );
}
