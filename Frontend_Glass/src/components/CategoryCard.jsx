import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import ResponsiveImage from "./ResponsiveImage";

function CategoryCard({ to, image, count, title, description, outcome, priority = false }) {
  const lead = outcome || description;

  return (
    <Link to={to} className="no-underline block focus-ring rounded-2xl contextual-reveal-host h-full">
      <div className="relative rounded-2xl overflow-hidden cursor-pointer group elevation-card theme-aisle-card h-full">
        <ResponsiveImage
          src={image}
          alt={title}
          preset="hero"
          priority={priority}
          className="w-full h-56 sm:h-72 lg:h-105 object-cover transition-transform duration-500 group-hover:scale-105"
        />

        <div className="absolute inset-0 hero-gradient-bottom pointer-events-none" />

        <div className="absolute bottom-0 left-0 p-4 sm:p-6 text-white theme-aisle-caption">
          <p className="text-caption text-white/70 mb-2">{count} ways to get it right</p>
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
