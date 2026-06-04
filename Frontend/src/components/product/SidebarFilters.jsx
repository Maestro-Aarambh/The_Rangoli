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

import { useState } from "react";
import { Button }    from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";

// ── Root sidebar ──────────────────────────────────────────────────────────
function SidebarFilters({ filterConfig, activeFilters, onChange }) {

  /** Update a single filter value by id */
  const update = (id, value) => {
    if (import.meta.env.DEV) {
      console.log(`[SidebarFilters] filter "${id}" → `, value);
    }
    onChange({ ...activeFilters, [id]: value });
  };

  /** Reset all filters at once */
  const clear = () => {
    console.log("[SidebarFilters] clearing all filters");
    onChange({});
  };

  /**
   * Determine if any filter is actively set.
   * Used to show / hide the "Clear all" button.
   * A filter is considered inactive when its value is:
   *   undefined | null | "" | [] (empty array)
   */
  const hasActive = Object.values(activeFilters).some(v =>
    v !== undefined && v !== null && v !== "" &&
    !(Array.isArray(v) && v.length === 0)
  );

  return (
    <aside className="w-64 shrink-0 pr-8">

      {/* ── Filter header + Clear all ────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-4">
        <p className="text-[10px] uppercase tracking-[0.3em] text-gray-600">
          Filters
        </p>

        {/* ── shadcn Button (ghost, sm) — replaces raw <button> ───────────
            Only visible when at least one filter is active (hasActive).
            variant="ghost" → no background, amber text to match brand accent. */}
        {hasActive && (
          <Button
            variant="ghost"
            size="sm"
            onClick={clear}
            className="h-auto p-0 text-[9px] uppercase tracking-[0.2em] text-amber-800 hover:text-black hover:bg-transparent"
          >
            Clear all
          </Button>
        )}
      </div>

      {/* ── shadcn Separator — replaces border-b utility div ─────────────── */}
      <Separator className="mb-8" />

      {/* ── Filter blocks — one per filterConfig entry ───────────────────── */}
      <div className="flex flex-col gap-8">
        {filterConfig.map((filter) => (
          <FilterBlock
            key={filter.id}
            filter={filter}
            value={activeFilters[filter.id]}
            onUpdate={(val) => update(filter.id, val)}
          />
        ))}
      </div>
    </aside>
  );
}

// ── FilterBlock — dispatches to the correct filter type ──────────────────
function FilterBlock({ filter, value, onUpdate }) {
  return (
    <div>
      {/* Filter label (e.g. "Finish", "Price", "Mounting") */}
      <p className="text-[10px] uppercase tracking-[0.25em] text-black mb-3 font-medium">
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
    const next = value.includes(option)
      ? value.filter(v => v !== option)   // deselect
      : [...value, option];               // select
    onUpdate(next);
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
                "w-3.5 h-3.5 border flex items-center justify-center transition shrink-0",
                value.includes(option)
                  ? "border-amber-800 bg-amber-800"           // selected
                  : "border-gray-300 group-hover:border-gray-600", // hover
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
                "text-[12px] tracking-wide transition",
                value.includes(option)
                  ? "text-amber-800"
                  : "text-gray-600 group-hover:text-black",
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
    const next = value.includes(option)
      ? value.filter(v => v !== option)
      : [...value, option];
    onUpdate(next);
  };

  return (
    <div className="flex flex-wrap gap-2">
      {options.map(option => (
        <button
          key={option}
          onClick={() => toggle(option)}
          className={[
            "text-[10px] uppercase tracking-[0.15em] px-3 py-1.5 border transition",
            value.includes(option)
              ? "border-amber-800 text-amber-800"
              : "border-gray-200 text-gray-500 hover:border-gray-500 hover:text-black",
          ].join(" ")}
        >
          {option}
        </button>
      ))}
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
      <div className={`relative w-9 h-5 rounded-full transition-colors duration-200 ${value ? "bg-amber-800" : "bg-gray-200"}`}>
        {/* Toggle thumb — slides right when active */}
        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-200 ${value ? "left-4.5" : "left-0.5"}`} />
      </div>

      {/* Label */}
      <span className={`text-[12px] tracking-wide transition ${value ? "text-amber-800" : "text-gray-500 group-hover:text-black"}`}>
        {label}
      </span>
    </button>
  );
}

// ── Range / price filter ─────────────────────────────────────────────────────
/**
 * Single-thumb price slider.
 * Min is fixed at filter.min; user drags the max value.
 * Local state (localMax) tracks the slider position for immediate feedback;
 * onUpdate propagates the committed value to ProductGrid.
 *
 * Accent colour set via Tailwind's accent-amber-900 utility.
 */
function RangeFilter({ min, max, value, onUpdate }) {
  const [localMax, setLocalMax] = useState(value[1]);

  const handleChange = (e) => {
    const val = Number(e.target.value);
    setLocalMax(val);
    onUpdate([min, val]); // propagate immediately for responsive filtering
  };

  return (
    <div>
      <input
        type="range"
        min={min}
        max={max}
        step={500}
        value={localMax}
        onChange={handleChange}
        className="w-full accent-amber-900 cursor-pointer"
        aria-label="Maximum price"
      />
      {/* Min / Max labels */}
      <div className="flex justify-between mt-2">
        <span className="text-[11px] text-gray-600">₹{min.toLocaleString("en-IN")}</span>
        <span className="text-[11px] text-gray-600">
          {localMax >= max
            ? `₹${max.toLocaleString("en-IN")}+`  // show "+" when at ceiling
            : `₹${localMax.toLocaleString("en-IN")}`
          }
        </span>
      </div>
    </div>
  );
}

export default SidebarFilters;
