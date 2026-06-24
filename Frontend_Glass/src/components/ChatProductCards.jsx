import { Link } from "react-router-dom";
import { Minus, Plus } from "lucide-react";
import { useCart } from "@/context/CartContext";

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=400&auto=format&fit=crop";

function formatPrice(price) {
  if (price == null || Number.isNaN(Number(price))) return "";
  return `₹${Number(price).toLocaleString("en-IN")}`;
}

function categoryPath(category, id) {
  if (!category || !id) return null;
  return `/${category}/${id}`;
}

function ProductThumb({ src, alt }) {
  return (
    <img
      src={src || FALLBACK_IMG}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="w-full h-full object-contain p-0.5"
      onError={(e) => {
        if (e.currentTarget.src !== FALLBACK_IMG) {
          e.currentTarget.src = FALLBACK_IMG;
        }
      }}
    />
  );
}

function CardBody({ p, img, price, href }) {
  const inner = (
    <>
      <div className="w-10 h-10 shrink-0 bg-canvas border border-line/60 overflow-hidden rounded-sm">
        <ProductThumb src={img} alt={p.name} />
      </div>
      <div className="min-w-0 flex-1">
        {price && (
          <p className="text-[11px] font-semibold text-ink leading-none mb-0.5">{price}</p>
        )}
        <p className="text-[10px] text-ink leading-snug line-clamp-2">{p.name}</p>
        {p.sku && (
          <p className="text-[9px] text-muted-light mt-0.5 truncate">SKU {p.sku}</p>
        )}
      </div>
    </>
  );

  if (href) {
    return (
      <Link to={href} className="flex gap-2 min-w-0 flex-1 hover:opacity-90 items-center">
        {inner}
      </Link>
    );
  }

  return <div className="flex gap-2 min-w-0 flex-1 items-center">{inner}</div>;
}

function CartControl({ sku, product }) {
  const { getQty, addItem, updateQty } = useCart();
  const qty = getQty(sku);

  if (qty > 0) {
    return (
      <div className="shrink-0 flex items-center gap-0.5 border border-line bg-canvas rounded-sm px-0.5">
        <button
          type="button"
          onClick={() => updateQty(sku, qty - 1)}
          className="p-0.5 text-muted hover:text-ink transition ui-press"
          aria-label="Decrease quantity"
        >
          <Minus className="w-3 h-3" strokeWidth={1.8} />
        </button>
        <span className="text-[10px] font-medium text-ink min-w-[1.25rem] text-center">
          {qty}
        </span>
        <button
          type="button"
          onClick={() => updateQty(sku, qty + 1)}
          className="p-0.5 text-muted hover:text-ink transition ui-press"
          aria-label="Increase quantity"
        >
          <Plus className="w-3 h-3" strokeWidth={1.8} />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => addItem(product, { openDrawer: false })}
      className="shrink-0 p-1 text-muted hover:text-ink hover:bg-canvas border border-line rounded-sm transition ui-press"
      aria-label={`Add ${product.name} to cart`}
      title="Add to cart"
    >
      <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
    </button>
  );
}

function ProductCard({ p }) {
  const href = categoryPath(p.category, p.id);
  const img = p.image || p.images?.[0] || FALLBACK_IMG;
  const price = formatPrice(p.price);
  const sku = p.sku ? String(p.sku).toUpperCase() : "";

  return (
    <div className="flex items-center gap-1.5 border border-line bg-surface px-2 py-1.5 hover:border-brand/40 transition-colors theme-panel w-[15.5rem] max-w-full shrink-0">
      <CardBody p={p} img={img} price={price} href={href} />
      {sku && (
        <CartControl
          sku={sku}
          product={{
            sku,
            name: p.name,
            price: p.price,
            image: img,
            category: p.category,
          }}
        />
      )}
    </div>
  );
}

export default function ChatProductCards({ products }) {
  if (!products?.length) return null;

  return (
    <div
      className="mt-1.5 flex gap-2 overflow-x-auto pb-0.5 scrollbar-none overscroll-x-contain max-w-full"
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      {products.map((p) => {
        const sku = p.sku ? String(p.sku).toUpperCase() : "";
        return <ProductCard key={`${sku || p.id}-${p.name}`} p={p} />;
      })}
    </div>
  );
}
