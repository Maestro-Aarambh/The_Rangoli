const CATEGORY_HINTS = [
  { keywords: ["tap", "faucet", "mixer", "spout"], label: "Browse faucets", to: "/faucets" },
  { keywords: ["basin", "sink", "wash"], label: "Browse basins", to: "/basins" },
  { keywords: ["shower", "rain", "head"], label: "Browse showers", to: "/showers" },
  { keywords: ["wc", "toilet", "sanitary"], label: "Browse sanitaryware", to: "/sanitaryware" },
  { keywords: ["chrome", "matte", "gold", "finish"], label: "Filter by finish on a category page", to: "/faucets" },
];

export function suggestSearchAlternatives(query) {
  const q = query.toLowerCase().trim();
  if (!q) return [];

  const matched = [];
  for (const hint of CATEGORY_HINTS) {
    if (hint.keywords.some((kw) => q.includes(kw) || kw.includes(q))) {
      matched.push({ label: hint.label, to: hint.to });
    }
  }

  if (matched.length === 0 && q.length > 3) {
    const trimmed = q.replace(/\s+(tap|taps|set|sets)$/i, "").trim();
    if (trimmed !== q) {
      matched.push({ label: `Try "${trimmed}"`, query: trimmed });
    }
  }

  return matched.slice(0, 3);
}
