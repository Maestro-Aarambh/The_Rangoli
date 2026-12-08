import { useCallback, useEffect, useRef, useState } from "react";
import { Percent, RefreshCw, Search, Tag } from "lucide-react";
import AdminConfirmDialog from "@/admin/components/shared/AdminConfirmDialog";
import BrandSearchField from "@/admin/components/pricing/BrandSearchField";
import { formatINR } from "@/components/product/PriceDisplay";
import {
  createPricingRule,
  deletePricingRule,
  fetchBrandProductLines,
  fetchPricingRules,
  searchAdminProducts,
  updatePricingRule,
  updateProductOverride,
} from "@/admin/api/pricingApi";

const EMPTY_RULE = {
  scope: "brand_line",
  brand: "",
  source_collection: "",
  product_type: "",
  discountPercent: 10,
  label: "",
};

function lineOptionKey(sourceCollection, productType) {
  return productType ? `${sourceCollection}|${productType}` : sourceCollection;
}

function hasPriceOverride(product) {
  const o = product?.override;
  if (!o) return false;
  return o.salePrice != null || o.discountPercent != null;
}

/** Inline discount editor: saves on Enter, on blur, or ~0.8s after the last keystroke (spinner arrows). */
function RuleDiscountInput({ rule, onSave }) {
  const [value, setValue] = useState(String(rule.discountPercent));
  const [status, setStatus] = useState("idle"); // idle | saving | saved | error
  const lastSaved = useRef(rule.discountPercent);
  const timer = useRef(null);
  const resetTimer = useRef(null);

  useEffect(() => {
    lastSaved.current = rule.discountPercent;
    setValue(String(rule.discountPercent));
  }, [rule.discountPercent]);

  useEffect(() => () => {
    clearTimeout(timer.current);
    clearTimeout(resetTimer.current);
  }, []);

  const commit = async (raw) => {
    clearTimeout(timer.current);
    const text = String(raw).trim();
    const pct = Number(text);
    if (text === "" || !Number.isFinite(pct) || pct < 0 || pct > 100) {
      setValue(String(lastSaved.current));
      setStatus("error");
      return;
    }
    if (pct === lastSaved.current) {
      setStatus("idle");
      return;
    }
    setStatus("saving");
    const ok = await onSave(rule, pct);
    if (ok) {
      lastSaved.current = pct;
      setStatus("saved");
      clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setStatus("idle"), 1500);
    } else {
      setValue(String(lastSaved.current));
      setStatus("error");
    }
  };

  return (
    <>
      <input
        type="number"
        min={0}
        max={100}
        value={value}
        disabled={status === "saving"}
        onChange={(e) => {
          const next = e.target.value;
          setValue(next);
          setStatus("idle");
          clearTimeout(timer.current);
          timer.current = setTimeout(() => commit(next), 800);
        }}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(e.currentTarget.value);
            e.currentTarget.blur();
          }
        }}
        className="w-20 rounded border border-slate-300 px-2 py-1 text-sm"
      />
      <span className="text-slate-500 ml-1">%</span>
      <span className="ml-2 text-[10px] text-slate-500" aria-live="polite">
        {status === "saving" && "Saving…"}
        {status === "saved" && "Saved ✓"}
        {status === "error" && <span className="text-red-600">Enter 0–100</span>}
      </span>
    </>
  );
}

export default function PricingManagementPage() {
  const [rules, setRules] = useState([]);
  const [brandLines, setBrandLines] = useState([]);
  const [linesLoading, setLinesLoading] = useState(false);
  const [products, setProducts] = useState([]);
  const [productPage, setProductPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 1, total: 0 });
  const [search, setSearch] = useState("");
  const [searchApplied, setSearchApplied] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ruleForm, setRuleForm] = useState(EMPTY_RULE);
  const [deleteRuleId, setDeleteRuleId] = useState(null);
  const [savingSku, setSavingSku] = useState(null);
  const visibilitySaveRef = useRef(new Set());

  const refreshProducts = useCallback(async () => {
    const prodRes = await searchAdminProducts({
      search: searchApplied,
      page: productPage,
      limit: 20,
    });
    setProducts(prodRes.products || []);
    setPagination(prodRes.pagination || { pages: 1, total: 0 });
  }, [searchApplied, productPage]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [rulesRes, prodRes] = await Promise.all([
        fetchPricingRules(),
        searchAdminProducts({ search: searchApplied, page: productPage, limit: 20 }),
      ]);
      setRules(rulesRes.rules || []);
      setProducts(prodRes.products || []);
      setPagination(prodRes.pagination || { pages: 1, total: 0 });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [searchApplied, productPage]);

  const loadBrandLines = useCallback(async (brand) => {
    const trimmed = brand?.trim();
    if (!trimmed) {
      setBrandLines([]);
      return;
    }
    setLinesLoading(true);
    try {
      const { lines } = await fetchBrandProductLines(trimmed);
      setBrandLines(lines || []);
      setRuleForm((f) => {
        if (f.scope !== "brand_line") return f;
        const currentKey = lineOptionKey(f.source_collection, f.product_type);
        const stillValid = (lines || []).some((l) => l.value === currentKey);
        const first = lines?.[0];
        return {
          ...f,
          source_collection: stillValid ? f.source_collection : (first?.source_collection || ""),
          product_type: stillValid ? f.product_type : (first?.product_type || ""),
        };
      });
    } catch {
      setBrandLines([]);
    } finally {
      setLinesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ruleForm.scope === "brand_line" && ruleForm.brand.trim()) {
      const t = setTimeout(() => loadBrandLines(ruleForm.brand), 250);
      return () => clearTimeout(t);
    }
    setBrandLines([]);
    return undefined;
  }, [ruleForm.brand, ruleForm.scope, loadBrandLines]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleCreateRule = async (e) => {
    e.preventDefault();
    setError("");
    if (!ruleForm.brand?.trim()) {
      setError("Select a brand from the catalogue.");
      return;
    }
    if (ruleForm.scope === "brand_line" && !ruleForm.source_collection) {
      setError("Select a product line for this brand.");
      return;
    }
    try {
      await createPricingRule({
        scope: ruleForm.scope,
        brand: ruleForm.brand.trim(),
        source_collection: ruleForm.source_collection,
        product_type: ruleForm.product_type || undefined,
        discountPercent: Number(ruleForm.discountPercent),
        label: ruleForm.label,
        active: true,
      });
      setRuleForm(EMPTY_RULE);
      setBrandLines([]);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const applyUpdatedRule = (updated) =>
    setRules((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));

  const handleToggleRule = async (rule) => {
    setError("");
    try {
      const { rule: updated } = await updatePricingRule(rule.id, { active: !rule.active });
      applyUpdatedRule(updated);
    } catch (err) {
      setError(err.message);
    }
  };

  /** Returns true on success so the input can show "Saved" or revert. */
  const handleRulePercentChange = async (rule, pct) => {
    setError("");
    try {
      const { rule: updated } = await updatePricingRule(rule.id, { discountPercent: pct });
      applyUpdatedRule(updated);
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  };

  const handleProductPatch = async (sku, patch) => {
    setSavingSku(sku);
    setError("");
    try {
      await updateProductOverride(sku, patch);
      await refreshProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingSku(null);
    }
  };

  const handleVisibilityToggle = async (product) => {
    const { sku } = product;
    if (visibilitySaveRef.current.has(sku)) return;

    const nextVisible = !product.isVisible;
    visibilitySaveRef.current.add(sku);
    setError("");

    setProducts((prev) =>
      prev.map((p) =>
        p.sku === sku
          ? {
              ...p,
              isVisible: nextVisible,
              override: { ...(p.override || {}), isVisible: nextVisible },
            }
          : p
      )
    );

    try {
      await updateProductOverride(sku, { isVisible: nextVisible });
      await refreshProducts();
    } catch (err) {
      setProducts((prev) =>
        prev.map((p) => (p.sku === sku ? product : p))
      );
      setError(err.message);
    } finally {
      visibilitySaveRef.current.delete(sku);
    }
  };

  return (
    <div className="space-y-8 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Pricing & visibility</h1>
          <p className="text-sm text-slate-600 mt-1">
            Brand and line discounts apply automatically on the site, checkout, and Rangoli AI when a rule is{" "}
            <span className="font-medium text-slate-800">Active</span>.
          </p>
        </div>
        <button
          type="button"
          onClick={loadAll}
          className="inline-flex items-center gap-2 self-start rounded-lg border-2 border-slate-400 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {/* Brand / line rules */}
      <section className="rounded-xl border-2 border-slate-300 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-2">
          <Percent className="w-4 h-4 text-slate-600" />
          <h2 className="text-sm font-bold text-slate-900">Discount rules</h2>
        </div>

        <form onSubmit={handleCreateRule} className="p-5 border-b border-slate-100 bg-slate-50/80">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <label className="text-xs font-semibold text-slate-600 lg:col-span-2">
            Scope
            <select
              value={ruleForm.scope}
              onChange={(e) => setRuleForm((f) => ({ ...f, scope: e.target.value }))}
              className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-2 text-sm"
            >
              <option value="brand_line">Brand + line</option>
              <option value="brand">Whole brand</option>
            </select>
          </label>
          <label className="text-xs font-semibold text-slate-600 lg:col-span-3 min-w-0">
            Brand
            <BrandSearchField
              value={ruleForm.brand}
              onChange={(brand) => setRuleForm((f) => ({ ...f, brand }))}
              onSelect={(brand) => loadBrandLines(brand)}
            />
          </label>
          {ruleForm.scope === "brand_line" && (
            <label className="text-xs font-semibold text-slate-600 lg:col-span-3 min-w-0">
              Product line
              <select
                value={lineOptionKey(ruleForm.source_collection, ruleForm.product_type)}
                onChange={(e) => {
                  const picked = brandLines.find((l) => l.value === e.target.value);
                  setRuleForm((f) => ({
                    ...f,
                    source_collection: picked?.source_collection || "",
                    product_type: picked?.product_type || "",
                  }));
                }}
                disabled={!ruleForm.brand.trim() || linesLoading}
                className="mt-1 w-full min-w-0 rounded-lg border border-slate-300 px-2 py-2 text-sm disabled:bg-slate-100 disabled:text-slate-500"
              >
                <option value="">Select line…</option>
                {brandLines.map((l) => (
                  <option key={l.value} value={l.value}>
                    {l.label} ({l.count})
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[10px] leading-snug text-slate-500 font-normal">
                {linesLoading && "Loading lines…"}
                {!linesLoading && !ruleForm.brand.trim() && "Pick a brand first"}
                {!linesLoading && ruleForm.brand.trim() && brandLines.length === 0 && "No categories for this brand"}
                {!linesLoading && ruleForm.brand.trim() && brandLines.length > 0 && !ruleForm.source_collection &&
                  "Choose a category (aisle or pipe type)"}
              </p>
            </label>
          )}
            <label className="text-xs font-semibold text-slate-600 lg:col-span-1 min-w-0 max-w-[4.25rem]">
              Disc. %
              <input
                type="number"
                min={0}
                max={100}
                value={ruleForm.discountPercent}
                onChange={(e) => setRuleForm((f) => ({ ...f, discountPercent: e.target.value }))}
                className="mt-1 w-full max-w-[4.25rem] rounded-lg border border-slate-300 px-1.5 py-2 text-sm tabular-nums"
              />
            </label>
            <div
              className={`min-w-0 col-span-1 sm:col-span-2 ${
                ruleForm.scope === "brand_line" ? "lg:col-span-3" : "lg:col-span-6"
              }`}
            >
              <span className="block text-xs font-semibold text-slate-600">Label (optional)</span>
              <div className="mt-1 flex gap-2 items-stretch">
                <input
                  type="text"
                  value={ruleForm.label}
                  onChange={(e) => setRuleForm((f) => ({ ...f, label: e.target.value }))}
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  placeholder="Festive sale"
                />
                <button
                  type="submit"
                  className="shrink-0 flex items-center justify-center rounded-lg bg-slate-900 text-white text-xs font-semibold px-3 hover:bg-slate-800 whitespace-nowrap"
                >
                  Add rule
                </button>
              </div>
            </div>
          </div>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="px-5 py-3">Brand</th>
                <th className="px-3 py-3">Line</th>
                <th className="px-3 py-3">Discount</th>
                <th className="px-3 py-3">Active</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rules.length === 0 && !loading && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    No rules yet — e.g. Parryware faucets 35%, showers 20%.
                  </td>
                </tr>
              )}
              {rules.map((rule) => (
                <tr
                  key={rule.id}
                  className={`border-b border-slate-100 hover:bg-slate-50/50 ${
                    !rule.active ? "opacity-60" : ""
                  }`}
                >
                  <td className="px-5 py-3 font-medium text-slate-900">{rule.brand}</td>
                  <td className="px-3 py-3 text-slate-600">
                    {rule.scope === "brand" ? "All lines" : rule.lineLabel || rule.source_collection}
                  </td>
                  <td className="px-3 py-3">
                    <RuleDiscountInput rule={rule} onSave={handleRulePercentChange} />
                  </td>
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={rule.active}
                      aria-label={
                        rule.active
                          ? `${rule.brand} discount active`
                          : `${rule.brand} discount inactive — turn on to apply`
                      }
                      title={rule.active ? "Discount is live" : "Turn on to apply this discount"}
                      onClick={() => handleToggleRule(rule)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 transition-colors duration-150 ${
                        rule.active
                          ? "border-emerald-500 bg-emerald-500"
                          : "border-slate-300 bg-slate-200"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                          rule.active ? "translate-x-[1.35rem]" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                    {!rule.active && (
                      <p className="text-[10px] text-amber-700 mt-1 max-w-[5.5rem] leading-tight">
                        Off — not applied
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => setDeleteRuleId(rule.id)}
                      className="text-xs text-red-600 hover:underline"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Per-product overrides */}
      <section className="rounded-xl border-2 border-slate-300 bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tag className="w-4 h-4 text-slate-600" />
            <h2 className="text-sm font-bold text-slate-900">Product overrides</h2>
          </div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setSearchApplied(search.trim());
              setProductPage(1);
            }}
          >
            <div className="relative">
              <Search className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search SKU or name"
                className="pl-8 pr-3 py-2 text-sm rounded-lg border border-slate-300 w-56"
              />
            </div>
            <button type="submit" className="text-sm font-semibold px-3 py-2 rounded-lg border border-slate-300">
              Search
            </button>
          </form>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <th className="px-5 py-3">Product</th>
                <th className="px-3 py-3">List</th>
                <th className="px-3 py-3">Sale</th>
                <th className="px-3 py-3">SKU %</th>
                <th className="px-3 py-3">Fixed ₹</th>
                <th className="px-3 py-3">Visible</th>
                <th className="px-5 py-3">Reset</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-b border-slate-100 align-top">
                  <td className="px-5 py-3">
                    <div className="flex items-start gap-3 min-w-[12rem] max-w-[18rem]">
                      {p.images?.[0] ? (
                        <img
                          src={p.images[0]}
                          alt=""
                          className="h-10 w-10 shrink-0 rounded border border-slate-200 object-cover bg-slate-50"
                        />
                      ) : (
                        <span
                          className="h-10 w-10 shrink-0 rounded border border-dashed border-slate-200 bg-slate-50 flex items-center justify-center text-[10px] text-slate-400"
                          aria-hidden
                        >
                          —
                        </span>
                      )}
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900 line-clamp-2">{p.name}</p>
                        <p className="text-xs text-slate-500 mt-0.5">{p.sku} · {p.brand}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3 tabular-nums text-slate-600">{formatINR(p.listPrice)}</td>
                  <td className="px-3 py-3 tabular-nums font-semibold text-brand">
                    {formatINR(p.effectivePrice)}
                    {p.hasDiscount && (
                      <span className="block text-[10px] font-normal text-slate-500">
                        {p.discountPercent}% off
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      placeholder="—"
                      defaultValue={p.override?.discountPercent ?? ""}
                      disabled={savingSku === p.sku}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (v === "") return;
                        handleProductPatch(p.sku, {
                          discountPercent: Number(v),
                          salePrice: null,
                        });
                      }}
                      className="w-16 rounded border border-slate-300 px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <input
                      type="number"
                      min={0}
                      placeholder="—"
                      defaultValue={p.override?.salePrice ?? ""}
                      disabled={savingSku === p.sku}
                      onBlur={(e) => {
                        const v = e.target.value.trim();
                        if (v === "") return;
                        handleProductPatch(p.sku, { salePrice: Number(v) });
                      }}
                      className="w-24 rounded border border-slate-300 px-2 py-1 text-sm"
                    />
                  </td>
                  <td className="px-3 py-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={p.isVisible}
                      aria-label={p.isVisible ? "Product visible on site" : "Product hidden from site"}
                      onClick={() => handleVisibilityToggle(p)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 transition-colors duration-150 ${
                        p.isVisible
                          ? "border-emerald-500 bg-emerald-500"
                          : "border-slate-300 bg-slate-200"
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                          p.isVisible ? "translate-x-[1.35rem]" : "translate-x-0.5"
                        }`}
                      />
                    </button>
                  </td>
                  <td className="px-5 py-3">
                    {hasPriceOverride(p) && (
                      <button
                        type="button"
                        disabled={savingSku === p.sku}
                        onClick={() => handleProductPatch(p.sku, { clearOverride: true })}
                        className="text-xs font-semibold text-slate-600 hover:text-slate-900 hover:underline disabled:opacity-50"
                      >
                        Clear
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {pagination.pages > 1 && (
          <div className="flex justify-center gap-2 p-4 border-t border-slate-100">
            <button
              type="button"
              disabled={productPage <= 1}
              onClick={() => setProductPage((p) => p - 1)}
              className="text-sm px-3 py-1 rounded border border-slate-300 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm text-slate-600 self-center">
              Page {productPage} of {pagination.pages}
            </span>
            <button
              type="button"
              disabled={productPage >= pagination.pages}
              onClick={() => setProductPage((p) => p + 1)}
              className="text-sm px-3 py-1 rounded border border-slate-300 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        )}
      </section>

      <AdminConfirmDialog
        open={Boolean(deleteRuleId)}
        onOpenChange={(open) => { if (!open) setDeleteRuleId(null); }}
        title="Delete discount rule?"
        description="Products will fall back to other rules or list price."
        confirmLabel="Delete"
        destructive
        onConfirm={async () => {
          await deletePricingRule(deleteRuleId);
          setDeleteRuleId(null);
          await loadAll();
        }}
      />
    </div>
  );
}