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
import useDebouncedValue from "@/hooks/useDebouncedValue";
import { Button } from "@/components/ui/button";
import { useMobileOverlay } from "@/context/MobileOverlayContext";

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

function SearchBar({ onClose, mobileExpanded = false, onMobileExpandedChange }) {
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
  const isMobileShell = mobileExpanded;

  useMobileOverlay(mobileExpanded);

  const clearSearch = useCallback(() => {
    setQuery("");
  }, []);

  const updateDropdownPos = useCallback(() => {
    if (!containerRef.current) return;
    const nav = document.querySelector("nav");
    const navBottom = nav?.getBoundingClientRect().bottom ?? 72;
    const rect = containerRef.current.getBoundingClientRect();
    setDropdownPos({
      top: mobileExpanded ? rect.bottom + 8 : navBottom,
      left: mobileExpanded ? 16 : undefined,
      right: mobileExpanded ? 16 : Math.max(16, window.innerWidth - rect.right - 32),
    });
  }, [mobileExpanded]);

  const closeMobileSearch = useCallback(() => {
    clearSearch();
    onMobileExpandedChange?.(false);
    onClose?.();
  }, [clearSearch, onClose, onMobileExpandedChange]);

  // Escape clears the query (or closes modal search when onClose is provided).
  useEffect(() => {
    const handler = (e) => {
      if (e.key !== "Escape") return;
      if (query.trim()) {
        clearSearch();
        return;
      }
      if (mobileExpanded) {
        closeMobileSearch();
        return;
      }
      onClose?.();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose, query, clearSearch, mobileExpanded, closeMobileSearch]);

  useEffect(() => {
    if (!mobileExpanded) return undefined;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(timer);
  }, [mobileExpanded]);

  // Outside click dismisses results by clearing the query.
  useEffect(() => {
    const handler = (e) => {
      const insideInput = containerRef.current?.contains(e.target);
      const insideDropdown = dropdownRef.current?.contains(e.target);
      if (!insideInput && !insideDropdown && query.trim()) {
        clearSearch();
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [query, clearSearch]);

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
    const q = query.trim();
    clearSearch();
    onMobileExpandedChange?.(false);
    onClose?.();
    const activeCategories = breakdown.filter(b => b.total > 0);
    if (activeCategories.length === 1) {
      navigate(`/${activeCategories[0].category}?search=${encodeURIComponent(q)}`);
    } else {
      navigate(`/search?q=${encodeURIComponent(q)}`);
    }
  };

  const handleResultClick = (product) => {
    clearSearch();
    onMobileExpandedChange?.(false);
    onClose?.();
    navigate(`/${product.category}/${product._id}`);
  };

  const fieldShellClass = isMobileShell
    ? "relative flex items-center gap-2 bg-white border border-line px-3 py-2 w-full min-w-0"
    : "relative hidden lg:flex items-center gap-1 bg-white border border-line px-2 py-1 w-[168px] xl:w-[192px] shrink-0";

  return (
    <div
      ref={containerRef}
      className={fieldShellClass}
    >
      <Search className="w-3.5 h-3.5 text-gray-400 shrink-0" strokeWidth={1.8} />

      <input
        ref={inputRef}
        type="text"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search…"
        className={`flex-1 min-w-0 w-0 tracking-wide outline-none bg-transparent text-ink placeholder:text-gray-400 ${
          isMobileShell ? "text-sm" : "text-[11px]"
        }`}
      />

      {loading
        ? <Loader2 className="w-3.5 h-3.5 text-gray-400 animate-spin shrink-0" />
        : query && (
          <button onClick={() => setQuery("")} className="text-gray-400 hover:text-ink shrink-0">
            <X className="w-3.5 h-3.5" strokeWidth={1.8} />
          </button>
        )
      }

      {/* Dropdown — portaled below navbar */}
      {showDropdown && dropdownPos && createPortal(
        <div
          ref={dropdownRef}
          style={{
            top: dropdownPos.top,
            left: dropdownPos.left,
            right: dropdownPos.right,
          }}
          className="fixed w-[min(860px,calc(100dvw-2rem))] bg-white border border-gray-200 shadow-xl z-40 flex flex-col"
        >
          <div ref={scrollRef} className="overflow-y-auto overscroll-contain max-h-[440px] p-3">
            {error && (
              <p className="text-[11px] text-red-400 p-2">{error}</p>
            )}

            {!error && !loading && results.length === 0 && (
              <p className="text-[11px] text-gray-400 p-2 uppercase tracking-[0.15em]">
                No results for "{query}"
              </p>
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

function MobileSearchLauncher() {
  const [mobileExpanded, setMobileExpanded] = useState(false);

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="lg:hidden ui-press shrink-0"
        aria-label="Search products"
        title="Search"
        onClick={() => setMobileExpanded(true)}
      >
        <Search className="w-5 h-5" strokeWidth={1.8} />
      </Button>

      {mobileExpanded && createPortal(
        <>
          <button
            type="button"
            className="fixed inset-0 z-40 bg-black/20 lg:hidden"
            aria-label="Close search"
            onClick={() => setMobileExpanded(false)}
          />
          <div className="fixed inset-x-0 top-[4.5rem] z-50 px-3 py-2 lg:hidden theme-panel-strong border-b border-line">
            <div className="flex items-center gap-2">
              <SearchBar
                mobileExpanded
                onMobileExpandedChange={setMobileExpanded}
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="ui-press shrink-0"
                aria-label="Close search"
                onClick={() => setMobileExpanded(false)}
              >
                <X className="w-5 h-5" strokeWidth={1.8} />
              </Button>
            </div>
          </div>
        </>,
        document.body
      )}
    </>
  );
}

SearchBar.MobileLauncher = MobileSearchLauncher;

export default SearchBar;