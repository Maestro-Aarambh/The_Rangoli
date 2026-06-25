import { SEARCH_DEBOUNCE_MS } from '../util/search.util.js';

/**
 * Coalesce rapid /search requests per client IP.
 * Only the latest request in a burst is executed; earlier ones get an empty 200.
 */
export function searchDebounce(handler, waitMs = SEARCH_DEBOUNCE_MS) {
  const buckets = new Map();

  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || 'unknown';
    let bucket = buckets.get(key);

    if (!bucket) {
      bucket = { queue: [], timer: null };
      buckets.set(key, bucket);
    }

    bucket.queue.push({ req, res, next });

    if (bucket.timer) clearTimeout(bucket.timer);

    bucket.timer = setTimeout(async () => {
      const queued = bucket.queue;
      bucket.queue = [];
      bucket.timer = null;

      if (queued.length === 0) return;

      const stale = queued.slice(0, -1);
      const latest = queued[queued.length - 1];

      for (const item of stale) {
        if (!item.res.headersSent) {
          item.res.status(200).json({ data: [], total: 0, breakdown: [], debounced: true });
        }
      }

      try {
        await handler(latest.req, latest.res, latest.next);
      } catch (err) {
        latest.next(err);
      }
    }, waitMs);
  };
}
