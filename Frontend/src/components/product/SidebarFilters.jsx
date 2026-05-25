import { useState } from "react";

/**
 * SidebarFilters — completely generic, driven by filterConfig.
 *
 * filterConfig is an array of filter descriptor objects:
 * [
 *   { id, label, type: 'checkbox', field, options: [] }
 *   { id, label, type: 'pill',     field, options: [] }
 *   { id, label, type: 'toggle',   field }
 *   { id, label, type: 'range',    field, min, max }
 * ]
 *
 * Props:
 *   filterConfig   array    — config array (from faucetFilters.js etc.)
 *   activeFilters  object   — current filter state { [filterId]: value }
 *   onChange       fn       — called with updated filters object
 */
function SidebarFilters({ filterConfig, activeFilters, onChange }) {

  const update = (id, value) => {
    onChange({ ...activeFilters, [id]: value });
  };

  const clear = () => onChange({});

  const hasActive = Object.values(activeFilters).some(v =>
    v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && v.length === 0)
  );

  return (
    <aside className="w-64 shrink-0 pr-8">

      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <p className="text-[10px] uppercase tracking-[0.3em] text-gray-400">Filters</p>
        {hasActive && (
          <button
            onClick={clear}
            className="text-[9px] uppercase tracking-[0.2em] text-amber-600 hover:text-black transition"
          >
            Clear all
          </button>
        )}
      </div>

      {/* Render each filter block */}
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

// ── Individual filter block ────────────────────────────────────────────────────

function FilterBlock({ filter, value, onUpdate }) {
  return (
    <div>
      <p className="text-[10px] uppercase tracking-[0.25em] text-black mb-3 font-medium">
        {filter.label}
      </p>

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

// ── Checkbox filter ───────────────────────────────────────────────────────────

function CheckboxFilter({ options, value, onUpdate }) {
  const toggle = (option) => {
    const next = value.includes(option)
      ? value.filter(v => v !== option)
      : [...value, option];
    onUpdate(next);
  };

  return (
    <ul className="flex flex-col gap-2.5 list-none p-0 m-0">
      {options.map(option => (
        <li key={option}>
          <label className="flex items-center gap-2.5 cursor-pointer group">
            <div
              onClick={() => toggle(option)}
              className={`w-3.5 h-3.5 border flex items-center justify-center transition shrink-0 ${
                value.includes(option)
                  ? "border-amber-600 bg-amber-600"
                  : "border-gray-300 group-hover:border-gray-600"
              }`}
            >
              {value.includes(option) && (
                <svg xmlns="http://www.w3.org/2000/svg" width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </div>
            <span
              onClick={() => toggle(option)}
              className={`text-[12px] tracking-wide transition ${
                value.includes(option) ? "text-amber-600" : "text-gray-600 group-hover:text-black"
              }`}
            >
              {option}
            </span>
          </label>
        </li>
      ))}
    </ul>
  );
}

// ── Pill filter ───────────────────────────────────────────────────────────────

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
          className={`text-[10px] uppercase tracking-[0.15em] px-3 py-1.5 border transition ${
            value.includes(option)
              ? "border-amber-600 text-amber-600"
              : "border-gray-200 text-gray-500 hover:border-gray-500 hover:text-black"
          }`}
        >
          {option}
        </button>
      ))}
    </div>
  );
}

// ── Toggle filter ─────────────────────────────────────────────────────────────

function ToggleFilter({ label, value, onUpdate }) {
  return (
    <button
      onClick={() => onUpdate(!value)}
      className="flex items-center gap-3 group"
    >
      {/* Track */}
      <div className={`relative w-9 h-5 rounded-full transition-colors duration-200 ${value ? "bg-amber-600" : "bg-gray-200"}`}>
        {/* Thumb */}
        <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-200 ${value ? "left-4.5" : "left-0.5"}`} />
      </div>
      <span className={`text-[12px] tracking-wide transition ${value ? "text-amber-600" : "text-gray-500 group-hover:text-black"}`}>
        {label}
      </span>
    </button>
  );
}

// ── Range / price filter ──────────────────────────────────────────────────────

function RangeFilter({ min, max, value, onUpdate }) {
  const [localMax, setLocalMax] = useState(value[1]);

  const handleChange = (e) => {
    const val = Number(e.target.value);
    setLocalMax(val);
    onUpdate([min, val]);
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
        className="w-full accent-amber-600 cursor-pointer"
      />
      <div className="flex justify-between mt-2">
        <span className="text-[11px] text-gray-400">₹{min.toLocaleString("en-IN")}</span>
        <span className="text-[11px] text-gray-600">
          {localMax >= max ? `₹${max.toLocaleString("en-IN")}+` : `₹${localMax.toLocaleString("en-IN")}`}
        </span>
      </div>
    </div>
  );
}

export default SidebarFilters;
