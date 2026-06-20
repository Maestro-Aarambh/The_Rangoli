import { Link } from "react-router-dom";
import { Search, X } from "lucide-react";
import { suggestSearchAlternatives } from "@/lib/searchSuggestions";

export default function EmptySearchState({ query, onClear, onTryQuery }) {
  const suggestions = suggestSearchAlternatives(query);

  return (
    <div className="mobile-empty-state">
      <Search className="w-8 h-8 text-muted mb-3" strokeWidth={1.5} aria-hidden="true" />
      <p className="text-caption text-muted mb-2">No results for</p>
      <p className="mobile-empty-state__query">&ldquo;{query}&rdquo;</p>
      <p className="mobile-empty-state__hint">
        Check spelling or browse a category below.
      </p>

      {suggestions.length > 0 && (
        <ul className="list-none p-0 m-0 mt-4 w-full max-w-xs space-y-2">
          {suggestions.map((s) => (
            <li key={s.label + (s.to || s.query)}>
              {s.to ? (
                <Link
                  to={s.to}
                  className="block mobile-body-sm text-brand no-underline py-2 border-b border-line"
                  onClick={onClear}
                >
                  {s.label}
                </Link>
              ) : (
                <button
                  type="button"
                  className="block w-full text-left mobile-body-sm text-brand py-2 border-b border-line bg-transparent border-x-0 border-t-0"
                  onClick={() => onTryQuery?.(s.query)}
                >
                  {s.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="mobile-empty-state__actions">
        <button
          type="button"
          onClick={onClear}
          className="touch-target w-full flex items-center justify-center gap-2 bg-ink text-white mobile-body-sm font-medium ui-press focus-ring"
        >
          <X className="w-4 h-4" strokeWidth={1.8} />
          Clear search
        </button>
        <Link
          to="/browse"
          onClick={onClear}
          className="touch-target w-full flex items-center justify-center mobile-body-sm text-ink border border-line no-underline ui-press focus-ring"
        >
          Browse categories
        </Link>
      </div>
    </div>
  );
}
