import { Link } from "react-router-dom";
import { ChevronRight, Minus, Plus } from "lucide-react";
import PriceDisplay from "@/components/product/PriceDisplay";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useChat } from "@/context/ChatContext";

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=400&auto=format&fit=crop";

function categoryPath(category, id) {
  if (!category || !id) return null;
  return `/${category}/${id}`;
}

function ProductThumb({ src, alt }) {
  return (
    <img
      src={src || FALLBACK_IMG}
      alt={alt}
      width={160}
      height={160}
      loading="lazy"
      decoding="async"
      className="w-full h-full object-contain p-1.5"
      onError={(e) => {
        if (e.currentTarget.src !== FALLBACK_IMG) {
          e.currentTarget.src = FALLBACK_IMG;
        }
      }}
    />
  );
}

function CartControl({ sku, product }) {
  const { isAdmin, canAssistCustomers } = useAuth();
  const { getQty, addItem, updateQty } = useCart();

  const showCart = !isAdmin || canAssistCustomers;
  if (!showCart) return null;

  const qty = getQty(sku);

  if (qty > 0) {
    return (
      <div className="flex items-center gap-1 border border-line bg-surface rounded px-1 py-0.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            updateQty(sku, qty - 1);
          }}
          className="p-1 text-muted hover:text-ink transition ui-press rounded"
          aria-label="Decrease quantity"
        >
          <Minus className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
        <span className="text-xs font-medium text-ink min-w-[1.25rem] text-center tabular-nums">
          {qty}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            updateQty(sku, qty + 1);
          }}
          className="p-1 text-muted hover:text-ink transition ui-press rounded"
          aria-label="Increase quantity"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        addItem(product, { openDrawer: false });
      }}
      className="flex items-center justify-center w-9 h-9 text-muted hover:text-ink hover:bg-surface border border-line rounded transition ui-press"
      aria-label={`Add ${product.name} to cart`}
      title="Add to cart"
    >
      <Plus className="w-4 h-4" strokeWidth={2} />
    </button>
  );
}

function ProductCard({ p }) {
  const { selectedProduct, selectProduct } = useChat();
  const href = categoryPath(p.category, p.id);
  const img = p.image || p.images?.[0] || FALLBACK_IMG;
  const sku = p.sku ? String(p.sku).toUpperCase() : "";
  const meta = [p.brand, p.finish].filter(Boolean).join(" · ");
  const isSelected = Boolean(
    sku && selectedProduct?.sku && String(selectedProduct.sku).toUpperCase() === sku
  );

  const productPayload = {
    _id: p.id,
    sku,
    name: p.name,
    price: p.effectivePrice ?? p.price,
    listPrice: p.listPrice ?? p.price,
    effectivePrice: p.effectivePrice ?? p.price,
    hasDiscount: p.hasDiscount,
    image: img,
    category: p.category,
  };

  const handleSelect = () => {
    if (!sku) return;
    selectProduct(p);
  };

  const details = (
    <>
      <div className="w-[4.5rem] h-[4.5rem] sm:w-20 sm:h-20 shrink-0 bg-gray-50 border border-line/50 overflow-hidden">
        <ProductThumb src={img} alt={p.name} />
      </div>
      <div className="min-w-0 flex-1 flex flex-col justify-center gap-1 py-0.5">
        <p className="text-[13px] sm:text-sm font-medium text-ink leading-snug line-clamp-2">
          {p.name}
        </p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {(p.effectivePrice != null || p.price != null) && (
            <PriceDisplay
              price={p.effectivePrice ?? p.price}
              listPrice={p.listPrice}
              effectivePrice={p.effectivePrice ?? p.price}
              hasDiscount={p.hasDiscount}
              size="sm"
            />
          )}
          {sku && (
            <span className="text-[11px] text-muted font-mono tracking-tight">{sku}</span>
          )}
        </div>
        {meta && (
          <p className="text-[11px] text-muted truncate">{meta}</p>
        )}
        {isSelected && (
          <p className="text-[10px] font-semibold uppercase tracking-wide text-brand">
            Selected — ask below
          </p>
        )}
      </div>
    </>
  );

  return (
    <article
      className={[
        "group flex w-full max-w-md items-stretch border bg-surface overflow-hidden transition-all theme-panel",
        isSelected
          ? "border-brand shadow-sm ring-1 ring-brand/30"
          : "border-line hover:border-brand/45 hover:shadow-sm",
      ].join(" ")}
    >
      <button
        type="button"
        onClick={handleSelect}
        disabled={!sku}
        aria-pressed={isSelected}
        aria-label={
          isSelected
            ? `Deselect ${p.name}`
            : `Select ${p.name} to ask follow-up questions`
        }
        title={sku ? "Tap to select — then ask about this product" : undefined}
        className="flex flex-1 items-center gap-3 min-w-0 px-3 py-3 text-left hover:bg-canvas/50 transition-colors disabled:cursor-default"
      >
        {details}
      </button>
      {href && (
        <Link
          to={href}
          onClick={(e) => e.stopPropagation()}
          className="shrink-0 flex items-center px-2 border-l border-line/70 text-muted hover:text-brand hover:bg-canvas/50 transition-colors"
          aria-label={`Open ${p.name} product page`}
          title="Open product page"
        >
          <ChevronRight className="w-4 h-4" strokeWidth={2} />
        </Link>
      )}
      {sku && (
        <div className="shrink-0 flex items-center px-2.5 border-l border-line/70 bg-canvas/40">
          <CartControl sku={sku} product={productPayload} />
        </div>
      )}
    </article>
  );
}

export default function ChatProductCards({ products }) {
  if (!products?.length) return null;

  return (
    <div className="mt-2 flex flex-col gap-2.5 w-full max-w-full">
      {products.map((p) => {
        const sku = p.sku ? String(p.sku).toUpperCase() : "";
        return <ProductCard key={`${sku || p.id}-${p.name}`} p={p} />;
      })}
    </div>
  );
}
