import { motion } from "framer-motion";
import { springSoft } from "@/lib/motionPresets";

/**
 * Fluid pagination indicator — morphing active dot (magnetic feel).
 */
export default function MagneticPagerDots({ current, total, onSelect }) {
  if (total <= 1) return null;

  return (
    <div
      className="flex items-center justify-center gap-1.5 py-2"
      role="tablist"
      aria-label="Pagination"
    >
      {Array.from({ length: total }, (_, i) => {
        const page = i + 1;
        const active = page === current;
        return (
          <button
            key={page}
            type="button"
            role="tab"
            aria-selected={active}
            aria-label={`Page ${page}`}
            onClick={() => onSelect?.(page)}
            className="relative h-2.5 flex items-center justify-center p-0 border-0 bg-transparent"
          >
            <motion.span
              layout
              transition={springSoft}
              className={`block rounded-full ${
                active ? "h-2.5 w-7 bg-brand" : "h-2 w-2 bg-line hover:bg-muted"
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
