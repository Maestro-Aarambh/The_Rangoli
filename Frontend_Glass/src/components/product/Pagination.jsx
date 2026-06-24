/**
 * Pagination — page controls for product listing grids.
 */

import MagneticPagerDots from "@/components/mobile/MagneticPagerDots";

function getPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  const siblingCount = 1;
  const leftSibling  = Math.max(currentPage - siblingCount, 1);
  const rightSibling = Math.min(currentPage + siblingCount, totalPages);

  const showLeftDots  = leftSibling > 2;
  const showRightDots = rightSibling < totalPages - 1;

  if (!showLeftDots && showRightDots) {
    const leftRange = [1, 2, 3, 4, 5].filter((p) => p <= totalPages);
    return [...leftRange, "...", totalPages];
  }

  if (showLeftDots && !showRightDots) {
    const rightRange = [totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages]
      .filter((p) => p >= 1);
    return [1, "...", ...rightRange];
  }

  if (showLeftDots && showRightDots) {
    const middleRange = [];
    for (let p = leftSibling; p <= rightSibling; p++) middleRange.push(p);
    return [1, "...", ...middleRange, "...", totalPages];
  }

  return Array.from({ length: totalPages }, (_, i) => i + 1);
}

const inactiveBtn =
  "bg-canvas border border-line text-muted " +
  "hover:border-brand hover:text-brand transition-colors";

const inactivePage =
  "bg-canvas border border-line text-muted " +
  "hover:border-brand hover:text-brand transition-colors";

const activePage =
  "border border-brand bg-brand text-canvas " +
  "hover:bg-brand-dark hover:text-canvas focus-visible:outline-none";

function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;

  const pages = getPageNumbers(currentPage, totalPages);
  const useMagneticDots = totalPages <= 9;

  return (
    <div className="mt-8 sm:mt-12 max-w-full px-1">
      {useMagneticDots && (
        <div className="lg:hidden">
          <MagneticPagerDots
            current={currentPage}
            total={totalPages}
            onSelect={onPageChange}
          />
        </div>
      )}

      <div
        className={`flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 text-muted max-w-full ${
          useMagneticDots ? "hidden lg:flex" : "flex"
        }`}
      >
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className={`min-h-11 px-2.5 sm:px-3 py-2 text-[9px] sm:text-[10px] uppercase tracking-[0.15em] sm:tracking-[0.2em] ${inactiveBtn}
          disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        Prev
      </button>

      {pages.map((p, i) =>
        p === "..." ? (
          <span
            key={`dots-${i}`}
            className="w-8 text-center text-[11px] text-muted-light"
          >
            ...
          </span>
        ) : (
          <button
            type="button"
            key={p}
            onClick={() => onPageChange(p)}
            className={`min-w-9 min-h-9 w-9 h-9 sm:w-8 sm:h-8 text-[10px] sm:text-[11px] font-medium ${
              p === currentPage ? activePage : inactivePage
            }`}
          >
            {p}
          </button>
        )
      )}

      <button
        type="button"
        onClick={() => onPageChange(currentPage + 1)}
        disabled={currentPage === totalPages}
        className={`min-h-11 px-2.5 sm:px-3 py-2 text-[9px] sm:text-[10px] uppercase tracking-[0.15em] sm:tracking-[0.2em] ${inactiveBtn}
          disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        Next
      </button>
      </div>

      {useMagneticDots && (
        <div className="lg:hidden flex items-center justify-center gap-4 mt-2">
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={currentPage === 1}
            className={`min-h-10 px-4 py-2 text-[10px] uppercase tracking-[0.15em] ${inactiveBtn}
              disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            Prev
          </button>
          <span className="text-[11px] text-muted tabular-nums">
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={currentPage === totalPages}
            className={`min-h-10 px-4 py-2 text-[10px] uppercase tracking-[0.15em] ${inactiveBtn}
              disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            Next
          </button>
        </div>
      )}
    </div>
  );
}

export default Pagination;
