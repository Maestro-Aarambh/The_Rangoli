/** Max characters accepted for catalog search queries. */
export const SEARCH_QUERY_MAX_LEN = 100;

/** Escape user input before building a RegExp (prevents ReDoS via metacharacters). */
export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildSearchRegex(query) {
  return new RegExp(escapeRegex(query), 'i');
}
