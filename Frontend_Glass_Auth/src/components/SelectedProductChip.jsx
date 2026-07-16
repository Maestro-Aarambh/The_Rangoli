import { X } from "lucide-react";
import { useChat } from "@/context/ChatContext";

/** Chip above the composer when a product card is selected. */
export default function SelectedProductChip() {
  const { selectedProduct, clearSelectedProduct } = useChat();
  if (!selectedProduct?.sku) return null;

  const label = selectedProduct.name?.trim()
    ? selectedProduct.name.trim()
    : selectedProduct.sku;

  return (
    <div className="mb-2 min-w-0 space-y-1.5">
      <div className="flex items-center gap-2 min-w-0">
        <div
          className="inline-flex items-center gap-1.5 max-w-full min-w-0 rounded-full border border-brand/35 bg-brand/5 pl-2.5 pr-1 py-1 text-xs text-ink"
          role="status"
          aria-label={`Selected product ${label}`}
        >
          <span className="text-muted shrink-0">Selected:</span>
          <span className="font-medium truncate">{label}</span>
          <span className="text-muted font-mono shrink-0 tracking-tight">
            {selectedProduct.sku}
          </span>
          <button
            type="button"
            onClick={clearSelectedProduct}
            className="shrink-0 p-1 rounded-full text-muted hover:text-ink hover:bg-surface transition"
            aria-label="Clear selected product"
            title="Clear selection"
          >
            <X className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        </div>
      </div>
      <p className="text-[11px] text-muted px-0.5">
        Try: “what will this look like in a bathroom?”
      </p>
    </div>
  );
}
