const VALID_SORTS = ["random", "price_asc", "price_desc", "name_asc"];
const DEFAULT_SORT = "random";

export function getListingSeed(category) {
  if (typeof sessionStorage === "undefined") return "0";
  const key = `rangoli_listing_seed_${category}`;
  let seed = sessionStorage.getItem(key);
  if (!seed) {
    seed = String(Math.floor(Math.random() * 2147483646) + 1);
    sessionStorage.setItem(key, seed);
  }
  return seed;
}

/** New shuffle when the user picks Featured again. */
export function refreshListingSeed(category) {
  if (typeof sessionStorage === "undefined") return "0";
  const key = `rangoli_listing_seed_${category}`;
  const seed = String(Math.floor(Math.random() * 2147483646) + 1);
  sessionStorage.setItem(key, seed);
  return seed;
}

export function encodeFilterOrderToken(id, value) {
  return `${id}:${value}`;
}

export function parseFilterOrder(searchParams) {
  return searchParams
    .getAll("filterOrder")
    .map((token) => {
      const i = token.indexOf(":");
      if (i <= 0) return null;
      const id = token.slice(0, i);
      const value = token.slice(i + 1);
      if (!id || !value) return null;
      return { id, value };
    })
    .filter(Boolean);
}

export function parseListingSearch(searchParams, filterConfig, priceRange = {}) {
  const sortParam = searchParams.get("sort");
  const sort = VALID_SORTS.includes(sortParam) ? sortParam : DEFAULT_SORT;
  const filters = {};
  const filterOrder = parseFilterOrder(searchParams);

  for (const f of filterConfig) {
    if (f.type === "range" && f.id === "price") {
      const minP = searchParams.get("minPrice");
      const maxP = searchParams.get("maxPrice");
      if (minP != null || maxP != null) {
        filters.price = [
          minP != null ? Number(minP) : (priceRange.min ?? 0),
          maxP != null ? Number(maxP) : (priceRange.max ?? 0),
        ];
      }
      continue;
    }

    if (f.type === "toggle") {
      if (searchParams.get(f.id) === "true") filters[f.id] = true;
      continue;
    }

    const values = searchParams
      .getAll(f.id)
      .flatMap((v) => v.split(",").map((s) => s.trim()))
      .filter(Boolean);
    if (values.length) filters[f.id] = values;
  }

  return { filters, sort, filterOrder };
}

export function serializeListingSearch({
  filters = {},
  sort = DEFAULT_SORT,
  page = 1,
  filterConfig,
  priceRange = {},
  filterOrder = [],
}) {
  const entries = [];

  if (page > 1) entries.push(["page", String(page)]);
  if (sort && sort !== DEFAULT_SORT) entries.push(["sort", sort]);

  for (const f of filterConfig) {
    if (f.type === "range" && f.id === "price") {
      const val = filters.price;
      if (!Array.isArray(val)) continue;

      const catMin = priceRange.min ?? 0;
      const catMax = priceRange.max ?? 0;
      if (val[0] > catMin) entries.push(["minPrice", String(val[0])]);
      if (catMax > 0 && val[1] < catMax) entries.push(["maxPrice", String(val[1])]);
      continue;
    }

    const val = filters[f.id];
    if (Array.isArray(val) && val.length) {
      val.forEach((v) => entries.push([f.id, v]));
    } else if (val === true) {
      entries.push([f.id, "true"]);
    }
  }

  for (const entry of filterOrder) {
    const token =
      typeof entry === "string"
        ? entry
        : encodeFilterOrderToken(entry.id, entry.value);
    entries.push(["filterOrder", token]);
  }

  return entries;
}

/** Keep filterOrder in sync when filters change without toggle metadata. */
export function syncFilterOrder(filterOrder, filters, filterConfig) {
  const active = new Set();

  for (const f of filterConfig) {
    if (f.type === "range" || f.type === "toggle") continue;
    const val = filters[f.id];
    if (!Array.isArray(val)) continue;
    val.forEach((v) => active.add(encodeFilterOrderToken(f.id, v)));
  }

  return filterOrder
    .map((entry) =>
      typeof entry === "string"
        ? entry
        : encodeFilterOrderToken(entry.id, entry.value)
    )
    .filter((token) => active.has(token));
}

export function applyFilterToggle(filterOrder, { filterId, value, added }) {
  const token = encodeFilterOrderToken(filterId, value);
  const without = filterOrder.filter(
    (entry) =>
      (typeof entry === "string" ? entry : encodeFilterOrderToken(entry.id, entry.value)) !==
      token
  );
  return added ? [...without, token] : without;
}
