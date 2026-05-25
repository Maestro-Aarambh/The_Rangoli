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
      "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=2000&auto=format&fit=crop",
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
}
];
const viewAllClass = "text-[11px] uppercase tracking-[0.2em] text-black no-underline border-b border-black pb-0.5 hover:opacity-50 transition mt-2";

function CuratedAisles() {
  return (
    <section className="px-12 py-20 bg-white">

      {/* Header Row */}
      <div className="flex items-start justify-between mb-10">
        <div>
          <h2
            className="text-[32px] font-normal text-black mb-3"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Curated Aisles
          </h2>
          <p className="text-[13px] text-gray-500 max-w-sm leading-relaxed">
            Browse our architectural collections by category. Each piece is selected for
            its technical precision and aesthetic purity.
          </p>
        </div>

        <a href="#" className={viewAllClass}>
          View All Categories
        </a>
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-3 gap-5">
        {categories.map((cat) => (
          <CategoryCard key={cat.title} {...cat} />
        ))}
      </div>

    </section>
  );
}

export default CuratedAisles;