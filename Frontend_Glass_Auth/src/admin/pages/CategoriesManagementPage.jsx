import { useCallback, useEffect, useState } from "react";
import { ChevronDown, ChevronUp, Layers, Plus, RefreshCw, Trash2 } from "lucide-react";
import AdminConfirmDialog from "@/admin/components/shared/AdminConfirmDialog";
import CategoryFilterPicker from "@/admin/components/catalog/CategoryFilterPicker";
import SpecFieldsEditor from "@/admin/components/catalog/SpecFieldsEditor";
import {
  buildPayloadFromSimpleForm,
  categoryToSimpleForm,
  slugifyUrl,
} from "@/admin/lib/catalogCategoryForm";
import {
  createCatalogCategory,
  deleteCatalogCategory,
  fetchAdminCatalogCategories,
  notifyCatalogRefresh,
  updateCatalogCategory,
} from "@/admin/api/catalogCategoriesApi";

const EMPTY_FORM = categoryToSimpleForm(null);

function StatusBadge({ active, navVisible }) {
  if (!active) {
    return <span className="text-[10px] font-semibold uppercase tracking-wide text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">Hidden from site</span>;
  }
  if (!navVisible) {
    return <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">Not in menu</span>;
  }
  return null;
}

export default function CategoriesManagementPage() {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [deleteId, setDeleteId] = useState(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const previewSlug = form.apiSlug || slugifyUrl(form.label);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchAdminCatalogCategories();
      setCategories(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const updateForm = (patch) => {
    setForm((current) => {
      const next = { ...current, ...patch };
      if (!next.slugLocked && patch.label !== undefined) {
        next.apiSlug = slugifyUrl(patch.label);
        next.sourceCollection = next.apiSlug.replace(/-/g, "_");
      }
      return next;
    });
  };

  const startCreate = () => {
    setEditId(null);
    setForm({ ...EMPTY_FORM });
    setShowAdvanced(false);
    setSuccess("");
    setError("");
  };

  const startEdit = (category) => {
    setEditId(category.id);
    setForm(categoryToSimpleForm(category));
    setShowAdvanced(false);
    setSuccess("");
    setError("");
  };

  const toggleFilter = (key) => {
    setForm((current) => {
      const selected = current.selectedFilters.includes(key)
        ? current.selectedFilters.filter((item) => item !== key)
        : [...current.selectedFilters, key];
      return { ...current, selectedFilters: selected };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const payload = buildPayloadFromSimpleForm(form);
      if (editId) {
        await updateCatalogCategory(editId, payload);
        setSuccess("Category saved. Changes appear on the website straight away.");
      } else {
        await createCatalogCategory(payload);
        setSuccess("Category created. It now appears under Products on your website.");
      }
      notifyCatalogRefresh();
      await load();
      if (!editId) startCreate();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    setSaving(true);
    setError("");
    try {
      await deleteCatalogCategory(deleteId);
      notifyCatalogRefresh();
      setSuccess("Category removed.");
      setDeleteId(null);
      if (editId === deleteId) startCreate();
      await load();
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
          <h1 className="text-2xl font-semibold text-slate-900 flex items-center gap-2">
            <Layers className="w-6 h-6" />
            Product categories
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Add or edit the ranges shown under <strong>Products</strong> on your website — for example Basins, Faucets, or Mirrors.
            No technical setup required.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <button
            type="button"
            onClick={startCreate}
            className="inline-flex items-center gap-2 px-3 py-2 text-sm bg-slate-900 text-white rounded-lg hover:bg-slate-800"
          >
            <Plus className="w-4 h-4" />
            Add category
          </button>
        </div>
      </header>

      {error && <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-4 py-3">{error}</p>}
      {success && <p className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3">{success}</p>}

      <div className="grid lg:grid-cols-5 gap-8 items-start">
        <div className="lg:col-span-2 w-full rounded-xl border border-slate-200 bg-white overflow-hidden self-start">
          <p className="px-4 py-3 text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
            Your categories ({categories.length})
          </p>
          {loading ? (
            <p className="p-4 text-sm text-slate-500">Loading…</p>
          ) : (
            <ul className="divide-y divide-slate-100 max-h-[min(32rem,70vh)] overflow-y-auto overscroll-contain">
              {categories.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => startEdit(cat)}
                    className={`w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors ${
                      editId === cat.id ? "bg-slate-50" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-medium text-slate-900">{cat.label}</p>
                      <StatusBadge active={cat.active} navVisible={cat.navVisible} />
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Website page: /{cat.apiSlug}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <form onSubmit={handleSave} className="lg:col-span-3 space-y-6 rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-semibold text-slate-900">
            {editId ? "Edit category" : "New category"}
          </p>

          <section className="space-y-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Basics</p>

            <label className="block text-sm">
              <span className="text-slate-700 font-medium">Category name</span>
              <span className="block text-xs text-slate-500 mt-0.5">What customers see in the menu, e.g. Mirrors or Towel racks</span>
              <input
                required
                value={form.label}
                onChange={(e) => updateForm({ label: e.target.value })}
                className="mt-2 w-full border border-slate-300 rounded-lg px-3 py-2"
                placeholder="Mirrors"
              />
            </label>

            {previewSlug && (
              <p className="text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                Customers will open: <span className="font-medium text-slate-900">yoursite.com/{previewSlug}</span>
              </p>
            )}

            <label className="block text-sm">
              <span className="text-slate-700 font-medium">Short line under the name in the menu</span>
              <span className="block text-xs text-slate-500 mt-0.5">Optional — one sentence shown when hovering Products</span>
              <textarea
                value={form.outcome}
                onChange={(e) => updateForm({ outcome: e.target.value })}
                rows={2}
                className="mt-2 w-full border border-slate-300 rounded-lg px-3 py-2"
                placeholder="Framed and frameless mirrors for every bathroom"
              />
            </label>

            <label className="block text-sm">
              <span className="text-slate-700 font-medium">Description at the top of the product page</span>
              <span className="block text-xs text-slate-500 mt-0.5">Optional — a welcome paragraph above the product grid</span>
              <textarea
                value={form.heroDescription}
                onChange={(e) => updateForm({ heroDescription: e.target.value })}
                rows={2}
                className="mt-2 w-full border border-slate-300 rounded-lg px-3 py-2"
                placeholder="Browse our mirror collection in classic and modern styles."
              />
            </label>
          </section>

          <section className="space-y-3 pt-2 border-t border-slate-100">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Visibility</p>
            <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm">
              <label className="flex items-start gap-2 max-w-xs">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={form.navVisible}
                  onChange={(e) => updateForm({ navVisible: e.target.checked })}
                />
                <span>
                  <span className="font-medium text-slate-800">Show in Products menu</span>
                  <span className="block text-xs text-slate-500">Uncheck to keep the page but hide it from the dropdown</span>
                </span>
              </label>
              <label className="flex items-start gap-2 max-w-xs">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={form.active}
                  onChange={(e) => updateForm({ active: e.target.checked })}
                />
                <span>
                  <span className="font-medium text-slate-800">Live on website</span>
                  <span className="block text-xs text-slate-500">Uncheck to temporarily turn off this category</span>
                </span>
              </label>
            </div>

            <label className="block text-sm w-36">
              <span className="text-slate-700 font-medium">Order in menu</span>
              <span className="block text-xs text-slate-500 mt-0.5">Lower numbers appear first (1, 2, 3…)</span>
              <input
                type="number"
                min={0}
                value={form.navOrder}
                onChange={(e) => updateForm({ navOrder: e.target.value })}
                className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </label>
          </section>

          <section className="space-y-3 pt-2 border-t border-slate-100">
            <CategoryFilterPicker
              selectedKeys={form.selectedFilters}
              customFilters={form.customFilters}
              onTogglePreset={toggleFilter}
              onCustomChange={(index, patch) => {
                setForm((current) => ({
                  ...current,
                  customFilters: current.customFilters.map((row, i) =>
                    i === index ? { ...row, ...patch } : row,
                  ),
                }));
              }}
              onAddCustom={() => {
                setForm((current) => ({
                  ...current,
                  customFilters: [...current.customFilters, { label: "", type: "checkbox" }],
                }));
              }}
              onRemoveCustom={(index) => {
                setForm((current) => ({
                  ...current,
                  customFilters: current.customFilters.filter((_, i) => i !== index),
                }));
              }}
            />
          </section>

          <section className="space-y-3 pt-2 border-t border-slate-100">
            <SpecFieldsEditor
              labels={form.specFieldLabels}
              onChange={(specFieldLabels) => updateForm({ specFieldLabels })}
            />
            <label className="flex items-start gap-2 text-sm max-w-lg">
              <input
                type="checkbox"
                className="mt-0.5"
                checked={form.hideFinish}
                onChange={(e) => updateForm({ hideFinish: e.target.checked })}
              />
              <span>
                <span className="font-medium text-slate-800">Products in this category have no colour/finish</span>
                <span className="block text-xs text-slate-500">For items like pipes or connection kits where finish does not apply</span>
              </span>
            </label>
          </section>

          <section className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowAdvanced((open) => !open)}
              className="inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900"
            >
              {showAdvanced ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              Advanced settings (usually leave as-is)
            </button>
            {showAdvanced && (
              <div className="mt-4 grid sm:grid-cols-2 gap-4 p-4 rounded-lg bg-slate-50 border border-slate-200">
                <label className="block text-sm sm:col-span-2">
                  <span className="text-slate-700 font-medium">Web address slug</span>
                  <span className="block text-xs text-slate-500 mt-0.5">Only change if you know what you are doing</span>
                  <input
                    value={form.apiSlug}
                    onChange={(e) => updateForm({ apiSlug: e.target.value, slugLocked: true })}
                    className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-mono text-sm"
                  />
                </label>
                <label className="block text-sm sm:col-span-2">
                  <span className="text-slate-700 font-medium">Internal product group ID</span>
                  <span className="block text-xs text-slate-500 mt-0.5">Links products in the database to this category — auto-filled from the name</span>
                  <input
                    value={form.sourceCollection}
                    onChange={(e) => updateForm({ sourceCollection: e.target.value, slugLocked: true })}
                    className="mt-1 w-full border border-slate-300 rounded-lg px-3 py-2 font-mono text-sm"
                  />
                </label>
              </div>
            )}
          </section>

          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 bg-slate-900 text-white text-sm font-medium rounded-lg hover:bg-slate-800 disabled:opacity-50"
            >
              {saving ? "Saving…" : editId ? "Save changes" : "Create category"}
            </button>
            {editId && (
              <button
                type="button"
                onClick={() => setDeleteId(editId)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm text-red-700 border border-red-200 rounded-lg hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
            )}
          </div>
        </form>
      </div>

      <AdminConfirmDialog
        open={Boolean(deleteId)}
        title="Delete this category?"
        description="You can only delete a category that has no products in it. Otherwise, turn off “Live on website” instead."
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
