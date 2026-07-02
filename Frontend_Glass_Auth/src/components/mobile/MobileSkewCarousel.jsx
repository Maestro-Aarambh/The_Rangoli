import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

/**
 * Mobile horizontal carousel — one aisle card per viewport with snap scrolling.
 */
export default function MobileSkewCarousel({ children, className = "" }) {
  const ref = useRef(null);
  const items = Array.isArray(children) ? children : [children];
  const { scrollXProgress } = useScroll({ container: ref, axis: "x" });

  return (
    <div
      ref={ref}
      className={[
        "flex overflow-x-auto snap-x snap-mandatory",
        "gap-0 pb-3 scroll-smooth",
        "scrollbar-none overscroll-x-contain mobile-skew-carousel",
        className,
      ].join(" ")}
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      {items.map((child, i) => (
        <CarouselItem
          key={child?.key ?? i}
          index={i}
          total={items.length}
          scrollXProgress={scrollXProgress}
        >
          {child}
        </CarouselItem>
      ))}
    </div>
  );
}

function CarouselItem({ children, index, total, scrollXProgress }) {
  const center = total <= 1 ? 0.5 : index / (total - 1);
  const scale = useTransform(scrollXProgress, (p) => {
    const dist = Math.abs(p - center);
    return 1 - Math.min(0.04, dist * 0.1);
  });
  const opacity = useTransform(scrollXProgress, (p) => {
    const dist = Math.abs(p - center);
    return 1 - Math.min(0.18, dist * 0.35);
  });

  return (
    <motion.div
      style={{ scale, opacity }}
      className="snap-center shrink-0 grow-0 basis-full w-full box-border px-1"
    >
      {children}
    </motion.div>
  );
}
