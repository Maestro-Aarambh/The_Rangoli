import { useCallback, useEffect, useId, useRef, useState } from "react";
import { searchPricingBrands } from "@/admin/api/pricingApi";

export default function BrandSearchField({ value, onChange, onSelect, disabled = false }) {
  const listId = useId();
  const wrapRef = useRef(null);
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadBrands = useCallback(async (q) => {
    setLoading(true);
    try {
      const { brands } = await searchPricingBrands(q);
      setSuggestions(brands || []);
    } catch {
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      if (open) loadBrands(value);
    }, 200);
    return () => clearTimeout(t);
  }, [value, open, loadBrands]);

  useEffect(() => {
    function onDocClick(e) {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const pick = (brand) => {
    onChange(brand);
    onSelect?.(brand);
    setOpen(false);
  };

  return (
    <div ref={wrapRef} className="relative mt-1">
      <input
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        value={value}
        disabled={disabled}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setOpen(true);
          loadBrands(value);
        }}
        placeholder="Search brands…"
        className="w-full rounded-lg border border-slate-300 px-2 py-2 text-sm disabled:opacity-50"
        autoComplete="off"
      />
      {open && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-48 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
        >
          {loading && (
            <li className="px-3 py-2 text-xs text-slate-500">Loading brands…</li>
          )}
          {!loading && suggestions.length === 0 && (
            <li className="px-3 py-2 text-xs text-slate-500">
              {value.trim() ? "No matching brands in catalogue" : "No brands set on products yet"}
            </li>
          )}
          {!loading &&
            suggestions.map((brand) => (
              <li key={brand}>
                <button
                  type="button"
                  role="option"
                  aria-selected={brand === value}
                  className="w-full text-left px-3 py-2 text-sm hover:bg-slate-100 text-slate-800"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(brand)}
                >
                  {brand}
                </button>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}
