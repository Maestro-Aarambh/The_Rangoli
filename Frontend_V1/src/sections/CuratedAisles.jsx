import CategoryCard from "../components/CategoryCard";

const categories = [
  {
    to: "/basins",
    image:
      " https://lh3.googleusercontent.com/aida-public/AB6AXuC7hSer0t94ZhMS_Sjwr62OxbZ8CpMBqNGEAap7jTpdF8LPLLAw60GAaCeEOmzwZyW04uHhhvVy64y7LdONKaYD0vbNO12WH3bsuxv13lGZ78FhzirdCvHa5NqilVkGFBTnLYzIQHQLBR0B6F7hR4C6EMn4hrp8VZWeLp3pseo_UB5qP7X9WVbbrIjGTA5MFwXmczkaiJazkCsRs3aYU4VQ9zEmKX6qeqaL9M751N62zogt-xvhA61q44mzo1XJl1VHs-sZ7uUCQLs",
    count: 48,
    title: "Basins",
    description: "Premium ceramic and designer basins.",
  },
  {
    to: "/faucets",
    image:
      "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=800&auto=format&fit=crop",
    count: 124,
    title: "Faucets",
    description:
      "Luxury faucets with modern finishes and precision flow.",
  },
  {
    to: "/showers",
    image:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAGnGKoUbEaKAnsKnyO5VJkp4QJS-pxYJuBaAxaEP16cJchcDzYptpW_lUYs5WrdTLObp4yx4Wz7PUdPQWnr3D73yNjixeJ2qXiadBRVUrw8WgJlzt3WWze9hOIA1swaKYDveiP2NTiGqdS2iZCucBvbHXE-aRkb_c9jtBywqhfcwKy5t7eZZhfr5AVgDfdIRfZrDF13vcP0NE_9YGN12Hz2dsXTm--ceol5msyq5_TNA-HO76_YdzfWO54K3MwYLQsquivI9w3Mek",
    count: 32,
    title: "Showers",
    description:
      "Modern shower systems and premium fittings.",
  },
];

const viewAllClass =
  "text-[11px] uppercase tracking-[0.2em] text-ink no-underline border-b border-brand pb-0.5 hover:text-brand transition mt-2 inline-block";

function CuratedAisles() {
  return (
    <section className="px-4 sm:px-6 lg:px-12 py-12 sm:py-16 lg:py-20 bg-surface">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-8 sm:mb-10">
        <div>
          <h2
            className="font-display text-2xl sm:text-3xl lg:text-[32px] font-normal text-ink mb-3"
          >
            Curated Aisles
          </h2>
          <p className="text-[13px] text-muted max-w-sm leading-relaxed">
            Browse our architectural collections by category. Each piece is selected for
            its technical precision and aesthetic purity.
          </p>
        </div>

        <a href="#" className={viewAllClass}>
          View All Categories
        </a>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
        {categories.map((cat, index) => (
          <CategoryCard key={cat.title} {...cat} priority={index < 3} />
        ))}
      </div>
    </section>
  );
}

export default CuratedAisles;
