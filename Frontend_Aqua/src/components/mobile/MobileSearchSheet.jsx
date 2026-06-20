import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Loader2 } from "lucide-react";
import { searchProducts } from "@/api/products";
import { useMobileShell } from "@/context/MobileShellContext";
import MobileBottomSheet from "./MobileBottomSheet";
import EmptySearchState from "./EmptySearchState";
import ResponsiveImage from "../ResponsiveImage";
import useDebouncedValue from "@/hooks/useDebouncedValue";

const SEARCH_DEBOUNCE_MS = 400;
const SEARCH_MIN_LEN = 2;

const PAGE_SIZE = 12;

function SearchRow({ product, onSelect }) {
  const img = product.images?.[0];
  return (
    <button
      type="button"
      onClick={() => onSelect(product)}
      className="w-full flex items-center gap-3 py-3 border-b border-line text-left bg-transparent mobile-group"
    >
      <div className="w-14 h-14 shrink-0 bg-surface border border-line/60 overflow-hidden">
        {img ? (
          <ResponsiveImage src={img} alt="" preset="thumb" className="w-full h-full object-contain p-1" />
        ) : (
          <div className="w-full h-full bg-surface" />
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-price text-base leading-none mb-1">
          ₹{product.price?.toLocaleString("en-IN")}
        </p>
        <p className="mobile-body-sm text-ink line-clamp-2">{product.name}</p>
      </div>
    </button>
  );
}

export default function MobileSearchSheet() {
  const { searchOpen, closeSearch } = useMobileShell();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const inputRef = useRef(null);
  const navigate = useNavigate();
  const debouncedQ = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);

  useEffect(() => {
    if (searchOpen) {
      setTimeout(() => inputRef.current?.focus(), 120);
    } else {
      setQuery("");
      setResults([]);
      setTotal(0);
      setError(null);
    }
  }, [searchOpen]);

  useEffect(() => {
    const trimmed = debouncedQ.trim();

    if (!trimmed || trimmed.length < SEARCH_MIN_LEN) {
      setResults([]);
      setTotal(0);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);

    searchProducts(trimmed, PAGE_SIZE, 1, { signal: controller.signal })
      .then((res) => {
        setResults(res.data || []);
        setTotal(res.total || 0);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setError("Search unavailable. Is the catalogue API running?");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedQ]);

  const handleSelect = useCallback(
    (product) => {
      closeSearch();
      navigate(`/${product.category}/${product._id}`);
    },
    [closeSearch, navigate]
  );

  const trimmed = query.trim();
  const showEmpty = trimmed && !loading && !error && results.length === 0;

  return (
    <MobileBottomSheet
      open={searchOpen}
      onClose={closeSearch}
      title="Search"
      fullScreen
      ariaLabel="Product search"
    >
      <div className="flex flex-col min-h-[60dvh] -mt-2">
        <label className="sr-only" htmlFor="mobile-search-input">
          Search products
        </label>
        <div className="flex items-center gap-2 border border-line bg-surface px-3 py-2 mb-4">
          <Search className="w-5 h-5 text-muted shrink-0" strokeWidth={1.8} />
          <input
            id="mobile-search-input"
            ref={inputRef}
            type="search"
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Basins, chrome taps, rain showers…"
            className="flex-1 mobile-body bg-transparent outline-none text-ink placeholder:text-muted-light min-h-[44px]"
            autoComplete="off"
          />
          {loading && <Loader2 className="w-5 h-5 text-muted animate-spin shrink-0" />}
        </div>

        {error && <p className="status-error mb-4">{error}</p>}

        {!trimmed && (
          <div className="mobile-empty-state flex-1">
            <p className="mobile-body text-muted max-w-xs">
              Search the full catalogue. Results link straight to product pages.
            </p>
          </div>
        )}

        {showEmpty && (
          <EmptySearchState
            query={trimmed}
            onClear={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
            onTryQuery={(q) => setQuery(q)}
          />
        )}

        {results.length > 0 && (
          <div className="mobile-stack flex-1">
            <p className="text-caption text-muted">
              {total} result{total === 1 ? "" : "s"}
            </p>
            {results.map((product) => (
              <SearchRow key={product._id} product={product} onSelect={handleSelect} />
            ))}
          </div>
        )}
      </div>
    </MobileBottomSheet>
  );
}
