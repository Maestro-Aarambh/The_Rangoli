import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import ResponsiveImage from "./ResponsiveImage";

function CategoryCard({ to, image, title, description, outcome, priority = false }) {
  const lead = outcome || description;

  return (
    <Link
      to={to}
      className="no-underline block focus-ring rounded-2xl contextual-reveal-host touch-pan-y"
    >
      <article className="relative overflow-hidden rounded-2xl cursor-pointer group elevation-card theme-aisle-card aisle-card-shell">
        <ResponsiveImage
          src={image}
          alt={title}
          preset="aisle"
          priority={priority}
          sizes="(max-width: 1024px) 100vw, 33vw"
          className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 ease-out lg:group-hover:scale-[1.03]"
        />

        <div className="aisle-card-scrim pointer-events-none" aria-hidden />

        <div className="absolute inset-x-0 bottom-0 z-[1] p-4 sm:p-6 theme-aisle-caption">
          <h3 className="font-display text-display text-xl sm:text-2xl lg:text-[28px] font-normal flow-to-media">
            {title}
          </h3>
          {lead && (
            <p className="text-body mt-2 flow-lead opacity-90">{lead}</p>
          )}
          <span className="contextual-reveal inline-flex items-center gap-1.5 text-caption mt-3 opacity-90">
            Shop this aisle
            <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.8} />
          </span>
        </div>
      </article>
    </Link>
  );
}

export default CategoryCard;
