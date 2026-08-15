import { useEffect, useMemo, useState } from "react";
import { Loader2, X, Zap } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import {
  fetchProductBySku,
  fetchProductMeta,
  retryProductRagSync,
  updateProduct,
} from "@/admin/api/productsApi";
import { buildAdminProductForm, buildAdminProductPatch } from "@/admin/lib/productAdminForm";

function ragBadge(status) {
  const map = {
    ready: "bg-emerald-100 text-emerald-800",
    pending: "bg-amber-100 text-amber-800",
    failed: "bg-red-100 text-red-800",
    skipped: "bg-slate-100 text-slate-600",
  };
  return map[status] || "bg-slate-100 text-slate-600";
}

export default function AdminProductEditDrawer({ sku, open, onClose, onSaved }) {
  const [meta, setMeta] = useState({ sourceCollections: [], specFields: {} });
  const [form, setForm] = useState(null);
  const [ragStatus, setRagStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [imageFiles, setImageFiles] = useState([]);

  const specFields = useMemo(
    () => meta.specFields?.[form?.source_collection] || [],
    [meta.specFields, form?.source_collection],
  );

  useEffect(() => {
    if (!open || !sku) return;

    let cancelled = false;
    setLoading(true);
    setError("");
    setSuccess("");
    setImageFiles([]);

    Promise.all([fetchProductMeta(), fetchProductBySku(sku)])
      .then(([metaRes, productRes]) => {
        if (cancelled) return;
        setMeta(metaRes);
        const product = productRes.product;
        const keys = metaRes.specFields?.[product.source_collection] || [];
        setForm(buildAdminProductForm(product, keys));
        setRagStatus(product.rag_sync_status || "");
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, sku]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form?.sku) return;
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const patch = buildAdminProductPatch(form, specFields);
      const res = await updateProduct(form.sku, patch, imageFiles);
      setRagStatus(res.product?.rag_sync_status || res.ragStatus || "");
      const ragNote =
        res.ragStatus === "failed"
          ? ` Saved, but RAG sync failed: ${res.ragError || "check server logs"}`
          : res.ragStatus === "skipped"
            ? " RAG sync skipped (images and other non-search fields only)."
            : ` RAG: ${res.ragStatus || "pending"}.`;
      setSuccess(`Product updated.${ragNote}`);
      setImageFiles([]);
      onSaved?.(res.product);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleRagRetry = async () => {
    if (!form?.sku) return;
    setSaving(true);
    setError("");
    try {
      const res = await retryProductRagSync(form.sku);
      setRagStatus(res.ragStatus || "");
      if (res.ragStatus === "failed") {
        setError(res.ragError || "RAG sync failed.");
      } else {
        setSuccess(`RAG sync: ${res.ragStatus}`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { if (!next) onClose?.(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-[81] w-full max-w-lg bg-white shadow-2xl flex flex-col outline-none">
          <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="text-lg font-bold text-slate-900">Edit product</Dialog.Title>
              <Dialog.Description className="text-sm text-slate-600 mt-0.5 truncate">
                {sku}
              </Dialog.Description>
            </div>
            <Dialog.Close className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            {error && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-100 rounded-lg px-3 py-2 mb-4">
                {error}
              </p>
            )}
            {success && (
              <p className="text-sm text-emerald-800 bg-emerald-50 border border-emerald-100 rounded-lg px-3 py-2 mb-4">
                {success}
              </p>
            )}

            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin" />
                Loading product…
              </div>
            ) : form ? (
              <form id="admin-pdp-edit-form" onSubmit={handleSave} className="space-y-4">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500 uppercase tracking-wide">RAG</span>
                  <span className={`rounded-full px-2 py-0.5 font-bold uppercase ${ragBadge(ragStatus)}`}>
                    {ragStatus || "—"}
                  </span>
                  <button
                    type="button"
                    onClick={handleRagRetry}
                    disabled={saving}
                    className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
                  >
                    <Zap className="w-3.5 h-3.5" />
                    Re-sync
                  </button>
                </div>

                <label className="block text-sm">
                  <span className="font-semibold text-slate-700">Name</span>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>

                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm">
                    <span className="font-semibold text-slate-700">Brand</span>
                    <input
                      required
                      value={form.brand}
                      onChange={(e) => setForm((f) => ({ ...f, brand: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </label>
                  <label className="block text-sm">
                    <span className="font-semibold text-slate-700">Price (MRP)</span>
                    <input
                      required
                      type="number"
                      min="0"
                      value={form.price}
                      onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </label>
                </div>

                <label className="block text-sm">
                  <span className="font-semibold text-slate-700">Category aisle</span>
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

                <div className="grid grid-cols-2 gap-3">
                  {form.source_collection !== "pipes" && (
                    <label className="block text-sm">
                      <span className="font-semibold text-slate-700">Collection</span>
                      <input
                        value={form.collection}
                        onChange={(e) => setForm((f) => ({ ...f, collection: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                      />
                    </label>
                  )}
                  <label className="block text-sm">
                    <span className="font-semibold text-slate-700">Type</span>
                    <input
                      value={form.type}
                      onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                    />
                  </label>
                  {form.source_collection !== "pipes" && (
                    <label className="block text-sm">
                      <span className="font-semibold text-slate-700">Finish</span>
                      <input
                        value={form.finish}
                        onChange={(e) => setForm((f) => ({ ...f, finish: e.target.value }))}
                        className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                      />
                    </label>
                  )}
                </div>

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

                <label className="block text-sm">
                  <span className="font-semibold text-slate-700">Description</span>
                  <textarea
                    rows={3}
                    value={form.description}
                    onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </label>

                <label className="block text-sm">
                  <span className="font-semibold text-slate-700">Image URLs (one per line)</span>
                  <textarea
                    rows={2}
                    value={form.images}
                    onChange={(e) => setForm((f) => ({ ...f, images: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs"
                  />
                </label>

                <label className="block text-sm">
                  <span className="font-semibold text-slate-700">Upload images</span>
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
              </form>
            ) : null}
          </div>

          <div className="border-t border-slate-200 px-5 py-4 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="admin-pdp-edit-form"
              disabled={saving || loading || !form}
              className="flex-1 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
