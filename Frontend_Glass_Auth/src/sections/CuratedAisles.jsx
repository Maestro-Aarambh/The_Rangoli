import CategoryCard from "../components/CategoryCard";
import MobileSkewCarousel from "../components/mobile/MobileSkewCarousel";
import { Link } from "react-router-dom";

const categories = [
  {
    to: "/basins",
    image:
      " https://lh3.googleusercontent.com/aida-public/AB6AXuC7hSer0t94ZhMS_Sjwr62OxbZ8CpMBqNGEAap7jTpdF8LPLLAw60GAaCeEOmzwZyW04uHhhvVy64y7LdONKaYD0vbNO12WH3bsuxv13lGZ78FhzirdCvHa5NqilVkGFBTnLYzIQHQLBR0B6F7hR4C6EMn4hrp8VZWeLp3pseo_UB5qP7X9WVbbrIjGTA5MFwXmczkaiJazkCsRs3aYU4VQ9zEmKX6qeqaL9M751N62zogt-xvhA61q44mzo1XJl1VHs-sZ7uUCQLs",
    title: "Basins",
    outcome: "Wake up to a basin that fits your space — and your routine.",
  },
  {
    to: "/faucets",
    image:
      "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=800&auto=format&fit=crop",
    title: "Faucets",
    outcome: "Land on the finish and flow that completes the room, not just the spec sheet.",
  },
  {
    to: "/showers",
    image:
      "https://lh3.googleusercontent.com/aida-public/AB6AXuAGnGKoUbEaKAnsKnyO5VJkp4QJS-pxYJuBaAxaEP16cJchcDzYptpW_lUYs5WrdTLObp4yx4Wz7PUdPQWnr3D73yNjixeJ2qXiadBRVUrw8WgJlzt3WWze9hOIA1swaKYDveiP2NTiGqdS2iZCucBvbHXE-aRkb_c9jtBywqhfcwKy5t7eZZhfr5AVgDfdIRfZrDF13vcP0NE_9YGN12Hz2dsXTm--ceol5msyq5_TNA-HO76_YdzfWO54K3MwYLQsquivI9w3Mek",
    title: "Showers",
    outcome: "Walk out feeling reset — with pressure and coverage you can trust daily.",
  },
];

function CuratedAisles() {
  return (
    <section className="px-4 sm:px-6 lg:px-12 py-12 sm:py-16 lg:py-20 bg-surface flow-section border-b theme-bento-tray theme-spatial-stage">
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-8 sm:mb-10 theme-bento-header theme-spatial-layer">
        <div className="max-w-xl">
          <h2 className="font-display text-title sm:text-3xl lg:text-[32px] font-normal text-ink mb-3 flow-lead-wide">
            Choose the room you want to get right first
          </h2>
          <p className="text-body text-muted flow-lead">
            Each aisle is curated so you leave with a coordinated plan — not a pile of mismatched SKUs.
          </p>
          <span className="flow-eyeline" aria-hidden="true" />
        </div>

        <Link
          to="/faucets"
          className="contextual-reveal-host self-start lg:self-auto text-caption text-ink no-underline border-b border-brand pb-0.5 hover:text-brand transition shrink-0"
        >
          <span className="contextual-reveal inline-block">Start with faucets</span>
        </Link>
      </div>

      {/* Desktop grid */}
      <div className="hidden lg:grid theme-layout-aisles">
        {categories.map((cat, index) => (
          <div key={cat.title} className="theme-layout-aisle-card">
            <CategoryCard {...cat} priority={index < 3} />
          </div>
        ))}
      </div>

      {/* Mobile — one aisle per snap, with side margin */}
      <div className="lg:hidden mt-1 px-0.5">
        <MobileSkewCarousel>
          {categories.map((cat, index) => (
            <CategoryCard key={cat.title} {...cat} priority={index < 3} />
          ))}
        </MobileSkewCarousel>
      </div>
    </section>
  );
}

export default CuratedAisles;
