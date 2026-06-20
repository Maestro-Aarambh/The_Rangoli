/**
 * src/components/SearchBar.jsx
 *
 * Inline search with infinite-scroll card-grid dropdown.
 * Loads 12 at a time as user scrolls. "View More" fixed at bottom.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { Search, X, Loader2 } from "lucide-react";
import { searchProducts } from "@/api/products";
import ResponsiveImage from "./ResponsiveImage";
import { suggestSearchAlternatives } from "@/lib/searchSuggestions";
import useDebouncedValue from "@/hooks/useDebouncedValue";

const SEARCH_DEBOUNCE_MS = 400;
const SEARCH_MIN_LEN = 2;

const PAGE_SIZE = 12;

function SearchResultCard({ product, onClick }) {
  const [imgFailed, setImgFailed] = useState(false);
  const imgSrc = product.images?.[0];
  const showImage = imgSrc && !imgFailed;

  return (
    <button
      onClick={onClick}
      className="text-left group flex flex-col min-w-0"
    >
      <div className="aspect-square bg-gray-50 overflow-hidden mb-1.5 border border-line/60">
        {showImage ? (
          <ResponsiveImage
            src={imgSrc}
            alt={product.name}
            preset="search"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-contain p-2 transition-transform duration-200 group-hover:scale-105"
          />
        ) : (
          <div className="w-full h-full bg-gray-100" />
        )}
      </div>
      <p className="text-[10px] text-ink leading-tight line-clamp-2">{product.name}</p>
      <p className="text-[10px] text-neutral-700 mt-0.5 font-medium">
        ₹{product.price?.toLocaleString("en-IN")}
      </p>
    </button>
  );
}

function SearchBar({ onClose }) {
  const [query,     setQuery]     = useState("");
  const [results,   setResults]   = useState([]);
  const [total,     setTotal]     = useState(0);
  const [breakdown, setBreakdown] = useState([]);
  const [page,      setPage]      = useState(1);
  const [loading,   setLoading]   = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error,     setError]     = useState(null);

  const inputRef      = useRef(null);
  const containerRef  = useRef(null);
  const dropdownRef   = useRef(null);
  const scrollRef     = useRef(null);
  const [dropdownPos, setDropdownPos] = useState(null);
  const navigate      = useNavigate();
  const debouncedQ = useDebouncedValue(query, SEARCH_DEBOUNCE_MS);

  const updateDropdownPos = useCallback(() => {
    if (!containerRef.current) return;
    const nav = document.querySelector("nav");
    const navBottom = nav?.getBoundingClientRect().bottom ?? 72;
    const rect = containerRef.current.getBoundingClientRect();
    setDropdownPos({
      top: navBottom,
      right: Math.max(16, window.innerWidth - rect.right - 32),
    });
  }, []);

  useEffect(() => { inputRef.current?.focus(); }, []);

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => {
      const insideInput = containerRef.current?.contains(e.target);
      const insideDropdown = dropdownRef.current?.contains(e.target);
      if (!insideInput && !insideDropdown) onClose();
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [onClose]);

  // Reset and fetch page 1 on new query (debounced)
  useEffect(() => {
    const trimmed = debouncedQ.trim();

    if (!trimmed || trimmed.length < SEARCH_MIN_LEN) {
      setResults([]);
      setTotal(0);
      setBreakdown([]);
      setPage(1);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setPage(1);

    searchProducts(trimmed, PAGE_SIZE, 1, { signal: controller.signal })
      .then((res) => {
        setResults(res.data || []);
        setTotal(res.total || 0);
        setBreakdown(res.breakdown || []);
      })
      .catch((err) => {
        if (err.name === "AbortError") return;
        setError("Something went wrong.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [debouncedQ]);

  // Load more when user scrolls to bottom
  const loadMore = useCallback(async () => {
    if (loadingMore || loading) return;
    if (results.length >= total) return;

    const nextPage = page + 1;
    setLoadingMore(true);

    try {
      const res = await searchProducts(debouncedQ, PAGE_SIZE, nextPage);
      setResults(prev => [...prev, ...(res.data || [])]);
      setPage(nextPage);
    } catch {
      // silently fail — user can scroll again
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, loading, results.length, total, page, debouncedQ]);

  const showDropdown = query.trim().length > 0;

  // Pin dropdown below the navbar (not overlapping it)
  useEffect(() => {
    if (!showDropdown) {
      setDropdownPos(null);
      return;
    }

    updateDropdownPos();
    window.addEventListener("resize", updateDropdownPos);
    window.addEventListener("scroll", updateDropdownPos, true);
    return () => {
      window.removeEventListener("resize", updateDropdownPos);
      window.removeEventListener("scroll", updateDropdownPos, true);
    };
  }, [showDropdown, updateDropdownPos]);

  // Scroll listener + prevent scroll chaining to the page
  useEffect(() => {
    if (!showDropdown) return;
    const el = scrollRef.current;
    if (!el) return;

    const onScroll = () => {
      const nearBottom = el.scrollTop + el.clientHeight >= el.scrollHeight - 80;
      if (nearBottom) loadMore();
    };

    const onWheel = (e) => {
      const { scrollTop, scrollHeight, clientHeight } = el;
      const atTop = scrollTop <= 0;
      const atBottom = scrollTop + clientHeight >= scrollHeight - 1;

      if ((e.deltaY < 0 && atTop) || (e.deltaY > 0 && atBottom)) {
        e.preventDefault();
      }
    };

    el.addEventListener("scroll", onScroll);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("scroll", onScroll);
      el.removeEventListener("wheel", onWheel);
    };
  }, [loadMore, showDropdown, dropdownPos, results.length]);

  // Smart "View More" navigation
  const handleViewMore = () => {
    onClose();
    const activeCategories = breakdown.filter(b => b.total > 0);
    if (activeCategories.length === 1) {
      navigate(`/${activeCategories[0].category}?search=${encodeURIComponent(query.trim())}`);
    } else {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`);
    }
  };

  const handleResultClick = (product) => {
    onClose();
    navigate(`/${product.category}/${product._id}`);
  };

  return (
    <div
      ref={containerRef}
      className="relative flex items-center gap-2 bg-white border-b border-ink px-3 py-1.5 w-[340px]"
    >
      <Search className="w-4 h-4 text-gray-400 shrink-0" strokeWidth={1.8} />

      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search products…"
        className="flex-1 text-[12px] tracking-wide outline-none bg-transparent text-ink placeholder:text-gray-400"
      />

      {loading
        ? <Loader2 className="w-4 h-4 text-gray-400 animate-spin shrink-0" />
        : query && (
          <button onClick={() => setQuery("")} className="text-gray-400 hover:text-ink">
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        )
      }

      {/* Dropdown — portaled below navbar */}
      {showDropdown && dropdownPos && createPortal(
        <div
          ref={dropdownRef}
          style={{ top: dropdownPos.top, right: dropdownPos.right }}
          className="fixed w-[min(860px,calc(100dvw-2rem))] bg-white border border-gray-200 shadow-xl z-40 flex flex-col"
        >
          <div ref={scrollRef} className="overflow-y-auto overscroll-contain max-h-[440px] p-3">
            {error && (
              <p className="text-[11px] text-red-400 p-2">{error}</p>
            )}

            {!error && !loading && results.length === 0 && (
              <div className="p-4 text-center">
                <p className="text-caption text-muted mb-2">No results for</p>
                <p className="text-sm font-semibold text-ink mb-3">&ldquo;{query}&rdquo;</p>
                <ul className="list-none p-0 m-0 mb-4 space-y-1">
                  {suggestSearchAlternatives(query).map((s) => (
                    <li key={s.label + (s.to || s.query)}>
                      {s.to ? (
                        <a href={s.to} className="text-xs text-brand" onClick={(e) => { e.preventDefault(); onClose(); navigate(s.to); }}>
                          {s.label}
                        </a>
                      ) : (
                        <button type="button" className="text-xs text-brand bg-transparent border-0" onClick={() => setQuery(s.query)}>
                          {s.label}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="text-[10px] uppercase tracking-[0.15em] text-muted hover:text-ink"
                >
                  Clear search
                </button>
              </div>
            )}

            {results.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {results.map((product) => (
                  <SearchResultCard
                    key={product._id}
                    product={product}
                    onClick={() => handleResultClick(product)}
                  />
                ))}
              </div>
            )}

            {loadingMore && (
              <div className="flex justify-center py-3">
                <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />
              </div>
            )}
          </div>

          {total > 0 && (
            <button
              onClick={handleViewMore}
              className="w-full px-4 py-3 text-[10px] uppercase tracking-[0.2em] text-white bg-ink hover:bg-ink/90 transition-colors text-center border-t border-line/60 shrink-0"
            >
              View More
            </button>
          )}
        </div>,
        document.body
      )}
    </div>
  );
}

export default SearchBar;