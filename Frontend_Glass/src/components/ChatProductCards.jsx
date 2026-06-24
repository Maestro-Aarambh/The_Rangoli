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
      className="w-full h-full object-contain p-1"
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
      <div className="w-14 h-14 shrink-0 bg-canvas border border-line/60 overflow-hidden">
        <ProductThumb src={img} alt={p.name} />
      </div>
      <div className="min-w-0 flex-1 flex flex-col justify-center">
        {price && (
          <p className="text-price text-sm leading-none mb-1">{price}</p>
        )}
        <p className="text-[11px] text-ink leading-snug line-clamp-2">{p.name}</p>
        {p.sku && (
          <p className="text-[10px] text-muted-light mt-0.5">SKU {p.sku}</p>
        )}
      </div>
    </>
  );

  if (href) {
    return (
      <Link to={href} className="flex gap-2 min-w-0 flex-1 hover:opacity-90">
        {inner}
      </Link>
    );
  }

  return <div className="flex gap-2 min-w-0 flex-1">{inner}</div>;
}

function CartControl({ sku, product }) {
  const { getQty, addItem, updateQty } = useCart();
  const qty = getQty(sku);

  if (qty > 0) {
    return (
      <div className="self-center shrink-0 flex items-center gap-1 border border-line bg-canvas px-1 py-0.5">
        <button
          type="button"
          onClick={() => updateQty(sku, qty - 1)}
          className="p-1 text-muted hover:text-ink transition ui-press"
          aria-label="Decrease quantity"
        >
          <Minus className="w-3.5 h-3.5" strokeWidth={1.8} />
        </button>
        <span className="text-[11px] font-medium text-ink min-w-[2.5rem] text-center">
          {qty}
        </span>
        <button
          type="button"
          onClick={() => updateQty(sku, qty + 1)}
          className="p-1 text-muted hover:text-ink transition ui-press"
          aria-label="Increase quantity"
        >
          <Plus className="w-3.5 h-3.5" strokeWidth={1.8} />
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => addItem(product, { openDrawer: false })}
      className="self-center shrink-0 p-2 text-muted hover:text-ink hover:bg-canvas border border-line transition ui-press"
      aria-label={`Add ${product.name} to cart`}
      title="Add to cart"
    >
      <Plus className="w-4 h-4" strokeWidth={1.8} />
    </button>
  );
}

function ProductCard({ p }) {
  const href = categoryPath(p.category, p.id);
  const img = p.image || p.images?.[0] || FALLBACK_IMG;
  const price = formatPrice(p.price);
  const sku = p.sku ? String(p.sku).toUpperCase() : "";

  return (
    <div className="flex gap-2 border border-line bg-surface/80 p-2 hover:border-brand/40 transition-colors theme-panel h-full">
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

  const multi = products.length > 1;

  if (multi) {
    return (
      <>
        {/* Mobile — horizontal snap carousel */}
        <div
          className="lg:hidden mt-2 w-full max-w-[88%] flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 scrollbar-none overscroll-x-contain"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {products.map((p) => {
            const sku = p.sku ? String(p.sku).toUpperCase() : "";
            return (
              <div
                key={`${sku || p.id}-${p.name}`}
                className="snap-center shrink-0 w-[min(82vw,18rem)]"
              >
                <ProductCard p={p} />
              </div>
            );
          })}
        </div>

        {/* Desktop — vertical stack */}
        <div className="hidden lg:block mt-2 space-y-2 w-full max-w-[88%]">
          {products.map((p) => {
            const sku = p.sku ? String(p.sku).toUpperCase() : "";
            return <ProductCard key={`${sku || p.id}-${p.name}`} p={p} />;
          })}
        </div>
      </>
    );
  }

  return (
    <div className="mt-2 space-y-2 w-full max-w-[88%]">
      <ProductCard p={products[0]} />
    </div>
  );
}
