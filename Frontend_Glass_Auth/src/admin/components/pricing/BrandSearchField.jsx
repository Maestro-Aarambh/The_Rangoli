import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { searchPricingBrands } from "@/admin/api/pricingApi";

const MENU_MAX_HEIGHT = 192; // max-h-48

function useDropdownPosition(open, anchorRef) {
  const [style, setStyle] = useState(null);

  const updatePosition = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;

    const rect = anchor.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const spaceAbove = rect.top - 8;
    const openUp = spaceBelow < MENU_MAX_HEIGHT && spaceAbove > spaceBelow;
    const maxHeight = Math.min(
      MENU_MAX_HEIGHT,
      Math.max(120, openUp ? spaceAbove : spaceBelow),
    );

    setStyle({
      position: "fixed",
      left: rect.left,
      width: rect.width,
      top: openUp ? rect.top - maxHeight - 4 : rect.bottom + 4,
      maxHeight,
      zIndex: 9999,
    });
  }, [anchorRef]);

  useLayoutEffect(() => {
    if (!open) {
      setStyle(null);
      return;
    }
    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [open, updatePosition]);

  return style;
}

export default function BrandSearchField({ value, onChange, onSelect, disabled = false }) {
  const listId = useId();
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const menuStyle = useDropdownPosition(open, inputRef);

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
      const inWrap = wrapRef.current?.contains(e.target);
      const inMenu = document.getElementById(listId)?.contains(e.target);
      if (!inWrap && !inMenu) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [listId]);

  const pick = (brand) => {
    onChange(brand);
    onSelect?.(brand);
    setOpen(false);
  };

  const menu =
    open && menuStyle ? (
      <ul
        id={listId}
        role="listbox"
        style={menuStyle}
        className="overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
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
    ) : null;

  return (
    <div ref={wrapRef} className="relative mt-1">
      <input
        ref={inputRef}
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
      {typeof document !== "undefined" && menu ? createPortal(menu, document.body) : null}
    </div>
  );
}
