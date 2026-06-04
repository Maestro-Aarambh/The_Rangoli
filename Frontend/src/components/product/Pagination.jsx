/**
 * Pagination — page controls for product listing grids.
 */

function getPageNumbers(currentPage, totalPages) {
  const first = [1, 2, 3];
  const last = [totalPages - 1, totalPages];
  const mid = [currentPage];

  const all = new Set([...first, ...last, ...mid].filter(p => p >= 1 && p <= totalPages));
  const sorted = [...all].sort((a, b) => a - b);

  const result = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
      result.push("...");
    }
    result.push(sorted[i]);
  }
  return result;
}

const inactiveBtn =
  "bg-white border border-neutral-600 text-neutral-800 " +
  "hover:border-black hover:text-black transition-colors";

const inactivePage =
  "bg-white border border-neutral-600 text-neutral-800 " +
  "hover:border-black hover:text-black transition-colors";

const activePage =
  "border border-black bg-black text-white " +
  "hover:bg-black hover:text-white focus-visible:outline-none";

function Pagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;

  const pages = getPageNumbers(currentPage, totalPages);

  return (
    <div className="flex items-center justify-center gap-1 mt-12 text-neutral-800">
      <button
        type="button"
        onClick={() => onPageChange(currentPage - 1)}
        disabled={currentPage === 1}
        className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] ${inactiveBtn}
          disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        Prev
      </button>

      {pages.map((p, i) =>
        p === "..." ? (
          <span
            key={`dots-${i}`}
            className="w-8 text-center text-[11px] text-neutral-700"
          >
            ...
          </span>
        ) : (
          <button
            type="button"
            key={p}
            onClick={() => onPageChange(p)}
            className={`w-8 h-8 text-[11px] font-medium ${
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
        className={`px-3 py-1.5 text-[10px] uppercase tracking-[0.2em] ${inactiveBtn}
          disabled:opacity-40 disabled:cursor-not-allowed`}
      >
        Next
      </button>
    </div>
  );
}

export default Pagination;
