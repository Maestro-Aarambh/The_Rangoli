import { lazy } from "react";
import { isChunkLoadError } from "@/components/RouteErrorBoundary";

const REFRESH_FLAG = "rangoli_chunk_refresh";

/**
 * Like React.lazy, but on stale-chunk / MIME HTML failures:
 * reload once (sessionStorage guard) so the browser picks up the new index + assets.
 */
export function lazyWithRetry(factory) {
  return lazy(async () => {
    try {
      const mod = await factory();
      try {
        sessionStorage.removeItem(REFRESH_FLAG);
      } catch {
        /* ignore */
      }
      return mod;
    } catch (err) {
      const already = (() => {
        try {
          return sessionStorage.getItem(REFRESH_FLAG) === "1";
        } catch {
          return false;
        }
      })();

      if (isChunkLoadError(err) && !already) {
        try {
          sessionStorage.setItem(REFRESH_FLAG, "1");
        } catch {
          /* ignore */
        }
        window.location.reload();
        // Keep Suspense pending until reload completes
        return new Promise(() => {});
      }

      throw err;
    }
  });
}
