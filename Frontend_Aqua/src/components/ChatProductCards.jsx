import { Link } from "react-router-dom";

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
      loading="eager"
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

export default function ChatProductCards({ products }) {
  if (!products?.length) return null;

  return (
    <div className="mt-2 space-y-2 w-full max-w-[88%]">
      {products.map((p) => {
        const href = categoryPath(p.category, p.id);
        const img = p.image || p.images?.[0] || FALLBACK_IMG;
        const price = formatPrice(p.price);

        const card = (
          <div className="flex gap-2 border border-line bg-canvas p-2 hover:border-brand/40 transition-colors elevation-card">
            <div className="w-14 h-14 shrink-0 bg-surface border border-line/60 overflow-hidden">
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
          </div>
        );

        if (href) {
          return (
            <Link key={`${p.sku || p.id}-${p.name}`} to={href} className="block focus-ring">
              {card}
            </Link>
          );
        }

        return <div key={`${p.sku || p.id}-${p.name}`}>{card}</div>;
      })}
    </div>
  );
}
