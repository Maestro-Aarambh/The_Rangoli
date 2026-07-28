import { Link } from "react-router-dom";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useCatalog } from "@/context/CatalogContext";
import { prefetchRoute } from "@/lib/prefetchRoute";

const ITEMS_PER_COLUMN = 4;

function chunkItems(items, size) {
  const columns = [];
  for (let i = 0; i < items.length; i += size) {
    columns.push(items.slice(i, i + size));
  }
  return columns;
}

const columnVariants = {
  hidden: { opacity: 0, x: -18 },
  visible: (i) => ({
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.32,
      delay: i * 0.06,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
  exit: { opacity: 0, x: -12, transition: { duration: 0.2 } },
};

const itemVariants = {
  hidden: { opacity: 0, x: -10 },
  visible: (i) => ({
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.28,
      delay: 0.04 + i * 0.04,
      ease: [0.22, 1, 0.36, 1],
    },
  }),
};

/**
 * Portaled below the navbar so backdrop-filter / overflow on <nav> cannot clip it.
 */
function MegaMenu({ open, onMouseEnter, onMouseLeave, onNavigate }) {
  const { navCategories } = useCatalog();
  const columns = chunkItems(navCategories, ITEMS_PER_COLUMN);

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="mega-menu-anchor hidden lg:block fixed left-1/2 top-[4.5rem] z-[60] -translate-x-1/2 w-max max-w-[calc(100vw-2rem)]"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <div
        className={[
          "mega-menu-shell theme-dropdown elevation-popover w-max min-w-64 max-w-full px-8 py-8",
          open ? "mega-menu-shell--open" : "mega-menu-shell--idle",
        ].join(" ")}
        role="menu"
        aria-hidden={!open}
      >
        <p className="text-caption text-brand mb-4">Find your fit</p>

        <div className="mega-menu-track">
          <AnimatePresence initial={false}>
            {open &&
              columns.map((columnItems, colIndex) => (
                <motion.ul
                  key={colIndex}
                  custom={colIndex}
                  variants={columnVariants}
                  initial="hidden"
                  animate="visible"
                  exit="exit"
                  className="mega-menu-column flex flex-col gap-3 list-none p-0 m-0"
                  role="none"
                >
                  {columnItems.map((item, itemIndex) => (
                    <motion.li
                      key={item.to}
                      custom={colIndex * ITEMS_PER_COLUMN + itemIndex}
                      variants={itemVariants}
                      initial="hidden"
                      animate="visible"
                      role="none"
                    >
                      <Link
                        to={item.to}
                        className="mega-menu-link"
                        role="menuitem"
                        onClick={onNavigate}
                        onMouseEnter={() => prefetchRoute(item.to)}
                        onFocus={() => prefetchRoute(item.to)}
                      >
                        <span className="block text-[11px] uppercase tracking-[0.15em] text-ink font-medium whitespace-nowrap">
                          {item.label}
                        </span>
                        {item.outcome && (
                          <span className="block text-[10px] text-muted leading-snug mt-1 normal-case tracking-normal max-w-[14rem]">
                            {item.outcome}
                          </span>
                        )}
                      </Link>
                    </motion.li>
                  ))}
                </motion.ul>
              ))}
          </AnimatePresence>
        </div>

        {!navCategories.length && open && (
          <p className="text-sm text-muted">No product categories configured yet.</p>
        )}
      </div>
    </div>,
    document.body,
  );
}

export default MegaMenu;
