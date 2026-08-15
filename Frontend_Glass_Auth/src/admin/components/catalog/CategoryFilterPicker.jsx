import { Plus, Trash2 } from "lucide-react";
import { FILTER_PRESETS } from "@/admin/lib/catalogCategoryForm";

const CUSTOM_FILTER_TYPES = [
  { value: "checkbox", label: "Checkbox list" },
  { value: "pill", label: "Button chips" },
  { value: "range", label: "Price / number range" },
];

export default function CategoryFilterPicker({
  selectedKeys,
  customFilters,
  onTogglePreset,
  onCustomChange,
  onAddCustom,
  onRemoveCustom,
}) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium text-slate-800">What can customers filter by?</p>
        <p className="text-xs text-slate-500 mt-0.5">
          Tick the options that appear in the sidebar on the product listing page.
        </p>
        <div className="mt-3 grid sm:grid-cols-2 gap-2">
          {FILTER_PRESETS.map((preset) => (
            <label
              key={preset.key}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
            >
              <input
                type="checkbox"
                checked={selectedKeys.includes(preset.key)}
                onChange={() => onTogglePreset(preset.key)}
              />
              <span>{preset.label}</span>
            </label>
          ))}
        </div>
      </div>

      {customFilters.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Extra filters</p>
          {customFilters.map((row, index) => (
            <div key={index} className="flex flex-wrap gap-2 items-center">
              <input
                value={row.label}
                onChange={(e) => onCustomChange(index, { label: e.target.value })}
                placeholder="Filter name, e.g. Frame colour"
                className="flex-1 min-w-[10rem] border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <select
                value={row.type}
                onChange={(e) => onCustomChange(index, { type: e.target.value })}
                className="border border-slate-300 rounded-lg px-3 py-2 text-sm"
              >
                {CUSTOM_FILTER_TYPES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onRemoveCustom(index)}
                className="p-2 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50"
                aria-label="Remove filter"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={onAddCustom}
        className="inline-flex items-center gap-1.5 text-sm text-slate-700 hover:text-slate-900"
      >
        <Plus className="w-4 h-4" />
        Add another filter
      </button>
    </div>
  );
}
