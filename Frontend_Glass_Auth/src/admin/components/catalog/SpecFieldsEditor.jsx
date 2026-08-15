import { Plus, Trash2 } from "lucide-react";
import { SPEC_FIELD_SUGGESTIONS } from "@/admin/lib/catalogCategoryForm";

export default function SpecFieldsEditor({ labels, onChange }) {
  const addRow = (value = "") => {
    onChange([...labels, value]);
  };

  const updateRow = (index, value) => {
    onChange(labels.map((item, i) => (i === index ? value : item)));
  };

  const removeRow = (index) => {
    onChange(labels.filter((_, i) => i !== index));
  };

  const unusedSuggestions = SPEC_FIELD_SUGGESTIONS.filter(
    (suggestion) => !labels.some((label) => label.toLowerCase() === suggestion.toLowerCase()),
  );

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-medium text-slate-800">Product details for your team</p>
        <p className="text-xs text-slate-500 mt-0.5">
          When adding products in Admin → Products, staff will fill in these fields (e.g. shape, size).
        </p>
      </div>

      {labels.length === 0 ? (
        <p className="text-sm text-slate-500 italic">No extra fields yet — add common ones below or type your own.</p>
      ) : (
        <ul className="space-y-2">
          {labels.map((label, index) => (
            <li key={index} className="flex gap-2">
              <input
                value={label}
                onChange={(e) => updateRow(index, e.target.value)}
                placeholder="e.g. Mounting type"
                className="flex-1 border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
              <button
                type="button"
                onClick={() => removeRow(index)}
                className="p-2 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50"
                aria-label="Remove field"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap gap-2">
        {unusedSuggestions.slice(0, 6).map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            onClick={() => addRow(suggestion)}
            className="text-xs px-2.5 py-1 rounded-full border border-slate-200 text-slate-600 hover:bg-slate-50"
          >
            + {suggestion}
          </button>
        ))}
        <button
          type="button"
          onClick={() => addRow("")}
          className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full border border-dashed border-slate-300 text-slate-600 hover:bg-slate-50"
        >
          <Plus className="w-3 h-3" />
          Custom field
        </button>
      </div>
    </div>
  );
}
