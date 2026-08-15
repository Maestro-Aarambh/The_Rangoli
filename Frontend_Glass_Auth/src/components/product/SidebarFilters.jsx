/**
 * src/components/product/SidebarFilters.jsx  — Generic filter sidebar
 *
 * Completely data-driven — the UI is built entirely from `filterConfig`,
 * an array of filter descriptor objects supplied by the parent page.
 * No hardcoded filter names or values exist here.
 *
 * ── shadcn/ui components used ───────────────────────────────────────────────
 *   <Button> (variant="ghost", size="sm")
 *     → Replaces the raw "Clear all" <button>.
 *       Provides accessible hover state and focus ring.
 *
 *   <Separator>
 *     → Thin horizontal divider between the filter header and filter blocks.
 *       Adds proper ARIA role="separator" semantics.
 *
 * filterConfig shape:
 *   [
 *     { id, label, type: "checkbox", field, options: string[] }
 *     { id, label, type: "pill",     field, options: string[] }
 *     { id, label, type: "toggle",   field }
 *     { id, label, type: "range",    field, min: number, max: number }
 *   ]
 *
 * Props:
 *   filterConfig   array    — filter descriptor array (from config/*.js)
 *   activeFilters  object   — current filter state { [filterId]: value }
 *   onChange       fn       — called with updated filters object on any change
 *
 * Debug:
 *   Each filter update logs the filter id and new value in DEV mode.
 *   hasActive computation logged when Clear all is clicked.
 */

import { useState, useEffect } from "react";
import { Button }    from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

// ── Root sidebar ──────────────────────────────────────────────────────────
function SidebarFilters({ filterConfig, activeFilters, onChange, className = "w-64 shrink-0 pr-8" }) {

  /** Update a single filter value by id */
  const update = (id, value, meta) => {
    if (import.meta.env.DEV) {
      console.log(`[SidebarFilters] filter "${id}" → `, value, meta ?? "");
    }
    onChange({ [id]: value }, meta);
  };

  /** Reset all filters at once */
  const clear = () => {
    if (!hasActive) return;
    onChange({});
  };

  const isFilterActive = (id, value) => {
    if (value === undefined || value === null || value === "") return false;
    if (Array.isArray(value) && value.length === 0) return false;

    if (id === "price" && Array.isArray(value)) {
      const priceFilter = filterConfig.find((f) => f.id === "price");
      const min = priceFilter?.min ?? 0;
      const max = priceFilter?.max ?? 0;
      if (value[0] === min && value[1] === max) return false;
    }

    return true;
  };

  const hasActive = Object.entries(activeFilters).some(([id, v]) =>
    isFilterActive(id, v)
  );

  return (
    <aside className={className}>

      {/* ── Filter header + Clear all ────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-caption text-ink/75 font-semibold">
          Filters
        </p>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={clear}
          disabled={!hasActive}
          title={hasActive ? "Clear all filters" : "No active filters"}
          className="h-auto p-0 text-caption text-brand hover:text-ink hover:bg-transparent disabled:text-inactive disabled:hover:text-inactive disabled:cursor-default"
        >
          Clear all
        </Button>
      </div>

      {/* ── shadcn Separator — replaces border-b utility div ─────────────── */}
      <Separator className="mb-8 filter-separator" />

      {/* ── Filter blocks — one per filterConfig entry ───────────────────── */}
      <div className="flex flex-col gap-8">
        {filterConfig.map((filter) => (
          <FilterBlock
            key={filter.id}
            filter={filter}
            value={activeFilters[filter.id]}
            onUpdate={(val, meta) =>
              update(filter.id, val, meta ? { filterId: filter.id, ...meta } : undefined)
            }
          />
        ))}
      </div>
    </aside>
  );
}

// ── FilterBlock — dispatches to the correct filter type ──────────────────
function FilterBlock({ filter, value, onUpdate }) {
  if (filter.type === "range") {
    if (!(filter.max > 0)) return null;
  } else if (filter.type !== "toggle" && !(filter.options?.length)) {
    return null;
  }

  return (
    <div>
      {/* Filter label (e.g. "Finish", "Price", "Mounting") */}
      <p className="text-[10px] uppercase tracking-[0.25em] text-ink mb-3 font-semibold">
        {filter.label}
      </p>

      {/* Render the appropriate filter control based on type */}
      {filter.type === "checkbox" && (
        <CheckboxFilter options={filter.options} value={value || []} onUpdate={onUpdate} />
      )}
      {filter.type === "pill" && (
        <PillFilter options={filter.options} value={value || []} onUpdate={onUpdate} />
      )}
      {filter.type === "toggle" && (
        <ToggleFilter label={filter.label} value={value || false} onUpdate={onUpdate} />
      )}
      {filter.type === "range" && (
        <RangeFilter min={filter.min} max={filter.max} value={value || [filter.min, filter.max]} onUpdate={onUpdate} />
      )}
    </div>
  );
}

// ── Checkbox filter ────────────────────────────────────────────────────────
/**
 * Multi-select list with custom amber checkboxes.
 * value is an array of selected option strings.
 * toggle() adds or removes an option from the selection.
 */
function CheckboxFilter({ options, value, onUpdate }) {
  const toggle = (option) => {
    const added = !value.includes(option);
    const next = added
      ? [...value, option]
      : value.filter((v) => v !== option);
    onUpdate(next, { value: option, added });
  };

  return (
    <ul className="flex flex-col gap-2.5 list-none p-0 m-0">
      {options.map(option => (
        <li key={option}>
          <label className="flex items-center gap-2.5 cursor-pointer group">

            {/* Custom checkbox box — amber when selected, grey border when not */}
            <div
              onClick={() => toggle(option)}
              className={[
                "w-3.5 h-3.5 flex items-center justify-center transition shrink-0 filter-checkbox",
                value.includes(option) ? "filter-checkbox--checked" : "",
              ].join(" ")}
            >
              {/* Checkmark SVG — visible only when selected */}
              {value.includes(option) && (
                <svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </div>

            {/* Option label */}
            <span
              onClick={() => toggle(option)}
              className={[
                "text-[12px] tracking-wide font-medium transition",
                value.includes(option)
                  ? "text-brand font-semibold"
                  : "text-ink/80 group-hover:text-ink",
              ].join(" ")}
            >
              {option}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

// ── Pill filter ─────────────────────────────────────────────────────────────
/**
 * Horizontal pill buttons — each toggles inclusion in the selection array.
 * Typically used for finishes, materials, or short-label options.
 */
function PillFilter({ options, value, onUpdate }) {
  const toggle = (option) => {
    const added = !value.includes(option);
    const next = added
      ? [...value, option]
      : value.filter((v) => v !== option);
    onUpdate(next, { value: option, added });
  };

  const hasSelection = value.length > 0;

  return (
    <div className={["filter-pill-field", hasSelection ? "filter-pill-field--active" : ""].join(" ")}>
      <div className="filter-pill-backdrop" aria-hidden="true" />
      <div className="filter-pill-row">
        {options.map(option => (
          <button
            key={option}
            type="button"
            onClick={() => toggle(option)}
            aria-pressed={value.includes(option)}
            className={[
              "text-[10px] uppercase tracking-[0.15em] px-3 py-1.5 filter-pill ui-press",
              value.includes(option) ? "filter-pill--active" : "",
            ].join(" ")}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Toggle filter ────────────────────────────────────────────────────────────
/**
 * Boolean on/off toggle.
 * Used for binary filters like "isMixer" or "inStock".
 * Custom track + thumb implementation (not shadcn Switch) to keep
 * the amber brand colour without overriding shadcn token defaults.
 */
function ToggleFilter({ label, value, onUpdate }) {
  return (
    <button
      onClick={() => onUpdate(!value)}
      className="flex items-center gap-3 group"
      aria-pressed={value}  // accessible pressed state
    >
      {/* Toggle track */}
      <div className={`relative w-9 h-5 rounded-full transition-colors duration-200 ${value ? "bg-brand" : "filter-toggle-track"}`}>
        {/* Toggle thumb — slides right when active */}
        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-200 ${value ? "left-4.5" : "left-0.5"}`} />
      </div>

      {/* Label */}
      <span className={`text-[12px] tracking-wide font-medium transition ${value ? "text-brand font-semibold" : "text-ink/80 group-hover:text-ink"}`}>
        {label}
      </span>
    </button>
  );
}

// ── Range / price filter ─────────────────────────────────────────────────────
/**
 * Dual-thumb price range slider.
 * Lower handle sets min, upper handle sets max.
 * Propagates [minVal, maxVal] to ProductGrid → minPrice / maxPrice API params.
 */
function priceStep(min, max) {
  const span = Math.max(max - min, 1);
  if (span <= 2_000) return 50;
  if (span <= 10_000) return 100;
  if (span <= 50_000) return 500;
  return 1_000;
}

function snapToStep(value, min, max, step) {
  const clamped = Math.max(min, Math.min(max, value));
  const snapped = min + Math.round((clamped - min) / step) * step;
  return Math.max(min, Math.min(max, snapped));
}

function RangeFilter({ min, max, value, onUpdate }) {
  const catalogMax = max > min ? max : min;
  const step = priceStep(min, catalogMax);
  const span = Math.max(catalogMax - min, step);

  const [localMin, setLocalMin] = useState(value[0] ?? min);
  const [localMax, setLocalMax] = useState(value[1] ?? catalogMax);
  const [activeThumb, setActiveThumb] = useState(null);

  useEffect(() => {
    setLocalMin(value[0] ?? min);
    setLocalMax(value[1] ?? catalogMax);
  }, [value, min, catalogMax]);

  const toPercent = (val) => {
    if (span <= 0) return 0;
    return Math.min(100, Math.max(0, ((val - min) / span) * 100));
  };

  const labelStyle = (percent) => {
    if (percent <= 10) return { left: `${percent}%`, transform: "translateX(0)" };
    if (percent >= 90) return { left: `${percent}%`, transform: "translateX(-100%)" };
    return { left: `${percent}%`, transform: "translateX(-50%)" };
  };

  const commitRange = (nextMin, nextMax) => {
    let orderedMin = snapToStep(Math.min(nextMin, nextMax), min, catalogMax, step);
    let orderedMax = snapToStep(Math.max(nextMin, nextMax), min, catalogMax, step);
    if (orderedMax >= catalogMax - step / 2) orderedMax = catalogMax;
    if (orderedMin <= min + step / 2) orderedMin = min;
    setLocalMin(orderedMin);
    setLocalMax(orderedMax);
    onUpdate([orderedMin, orderedMax]);
  };

  const handleMinChange = (e) => {
    const raw = Number(e.target.value);
    if (raw > localMax) {
      // Cross-over: min thumb passed max — swap roles so the slider stays usable
      commitRange(localMax, raw);
    } else {
      commitRange(raw, localMax);
    }
  };

  const handleMaxChange = (e) => {
    const raw = Number(e.target.value);
    if (raw < localMin) {
      // Cross-over: max thumb passed min — swap roles so the slider stays usable
      commitRange(raw, localMin);
    } else {
      commitRange(localMin, raw);
    }
  };

  const minZ = activeThumb === "min" ? "z-40" : "z-20";
  const maxZ = activeThumb === "max" ? "z-40" : "z-30";

  const rangeInputClass =
    "absolute inset-0 w-full h-5 appearance-none bg-transparent pointer-events-none " +
    "[&::-webkit-slider-runnable-track]:h-1 [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-transparent " +
    "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:appearance-none " +
    "[&::-webkit-slider-thumb]:size-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-brand-dark " +
    "[&::-webkit-slider-thumb]:border-0 [&::-webkit-slider-thumb]:cursor-pointer [&::-webkit-slider-thumb]:-mt-[5px] " +
    "[&::-moz-range-track]:h-1 [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-transparent " +
    "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:appearance-none " +
    "[&::-moz-range-thumb]:size-3.5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-brand-dark " +
    "[&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:cursor-pointer";

  return (
    <div>
      <div className="relative h-5">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full filter-range-track" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-brand-dark"
          style={{
            left: `${toPercent(localMin)}%`,
            right: `${100 - toPercent(localMax)}%`,
          }}
        />
        <input
          type="range"
          min={min}
          max={catalogMax}
          step={step}
          value={localMin}
          onChange={handleMinChange}
          onPointerDown={() => setActiveThumb("min")}
          onPointerUp={() => setActiveThumb(null)}
          onPointerCancel={() => setActiveThumb(null)}
          className={`${rangeInputClass} ${minZ}`}
          aria-label="Minimum price"
        />
        <input
          type="range"
          min={min}
          max={catalogMax}
          step={step}
          value={localMax}
          onChange={handleMaxChange}
          onPointerDown={() => setActiveThumb("max")}
          onPointerUp={() => setActiveThumb(null)}
          onPointerCancel={() => setActiveThumb(null)}
          className={`${rangeInputClass} ${maxZ}`}
          aria-label="Maximum price"
        />
      </div>

      <div className="relative mt-2 h-4">
        <span
          className="absolute text-[11px] text-ink/75 font-medium whitespace-nowrap"
          style={labelStyle(toPercent(localMin))}
        >
          ₹{localMin.toLocaleString("en-IN")}
        </span>
        <span
          className="absolute text-[11px] text-ink/75 font-medium whitespace-nowrap"
          style={labelStyle(toPercent(localMax))}
        >
          {localMax >= catalogMax
            ? `₹${catalogMax.toLocaleString("en-IN")}+`
            : `₹${localMax.toLocaleString("en-IN")}`}
        </span>
      </div>
    </div>
  );
}

export default SidebarFilters;
