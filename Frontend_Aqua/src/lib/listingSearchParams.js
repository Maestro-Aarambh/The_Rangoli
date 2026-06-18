const VALID_SORTS = ["price_asc", "price_desc", "name_asc"];

export function parseListingSearch(searchParams, filterConfig, priceRange = {}) {
  const sortParam = searchParams.get("sort");
  const sort = VALID_SORTS.includes(sortParam) ? sortParam : "price_asc";
  const filters = {};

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

  return { filters, sort };
}

export function serializeListingSearch({
  filters = {},
  sort = "price_asc",
  page = 1,
  filterConfig,
  priceRange = {},
}) {
  const entries = [];

  if (page > 1) entries.push(["page", String(page)]);
  if (sort && sort !== "price_asc") entries.push(["sort", sort]);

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

  return entries;
}
