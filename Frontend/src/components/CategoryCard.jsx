import { Link } from "react-router-dom";

function CategoryCard({ to, image, count, title, description }) {
  return (
    <Link to={to} className="no-underline">
      <div className="relative rounded-2xl overflow-hidden cursor-pointer group">

        {/* Image */}
        <img
          src={image}
          alt={title}
          className="w-full h-105 object-cover transition-transform duration-500 group-hover:scale-105"
        />

        {/* Dark gradient at bottom */}
        <div className="absolute inset-0 bg-linear-to-t from-black/70 via-black/10 to-transparent" />

        {/* Text overlay */}
        <div className="absolute bottom-0 left-0 p-6 text-white">
          <p className="text-[10px] uppercase tracking-[0.25em] text-white/70 mb-1">
            {count} Models
          </p>
          <h3
            className="text-[28px] font-normal leading-tight"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            {title}
          </h3>
          {description && (
            <p className="text-[12px] text-white/75 mt-2 max-w-55 leading-relaxed">
              {description}
            </p>
          )}
        </div>

      </div>
    </Link>
  );
}

export default CategoryCard;