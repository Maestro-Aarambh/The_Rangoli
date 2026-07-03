import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import ResponsiveImage from "./ResponsiveImage";

function CategoryCard({ to, image, title, description, outcome, priority = false }) {
  const lead = outcome || description;

  return (
    <Link to={to} className="no-underline block focus-ring rounded-2xl contextual-reveal-host">
      <div className="relative rounded-2xl overflow-hidden cursor-pointer group elevation-card theme-aisle-card">
        <div className="relative w-full aspect-[5/4] sm:aspect-[16/10] lg:aspect-auto lg:h-105">
          <ResponsiveImage
            src={image}
            alt={title}
            preset="aisle"
            priority={priority}
            sizes="(max-width: 1024px) 100vw, 33vw"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 ease-out lg:group-hover:scale-105"
          />
        </div>

        <div className="absolute inset-0 hero-gradient-bottom pointer-events-none" />

        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-6 text-white theme-aisle-caption">
          <h3 className="font-display text-display text-xl sm:text-2xl lg:text-[28px] font-normal flow-to-media">
            {title}
          </h3>
          {lead && (
            <p className="text-body text-white/85 mt-2 flow-lead">{lead}</p>
          )}
          <span className="contextual-reveal inline-flex items-center gap-1.5 text-caption text-white/90 mt-3">
            Shop this aisle
            <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.8} />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default CategoryCard;
