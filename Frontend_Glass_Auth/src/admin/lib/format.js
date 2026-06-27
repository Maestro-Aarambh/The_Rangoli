const INR = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

export function formatINR(amount) {
  if (amount == null || Number.isNaN(Number(amount))) return "—";
  return INR.format(Number(amount));
}

export function formatDateTime(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  });
}

export function formatDateShort(iso) {
  if (!iso) return "—";
  const d = new Date(iso.includes("T") ? iso : `${iso}T12:00:00`);
  return d.toLocaleDateString("en-IN", {
    month: "short",
    day: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export function formatMonthShort(ym) {
  if (!ym) return "—";
  const d = new Date(`${ym}-01T12:00:00`);
  return d.toLocaleDateString("en-IN", {
    month: "short",
    year: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export function formatMonthLong(ym) {
  if (!ym) return "—";
  const d = new Date(`${ym}-01T12:00:00`);
  return d.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
}

export const STATS_YEAR_START = 2026;

export const CALENDAR_MONTHS = [
  { value: "01", label: "January" },
  { value: "02", label: "February" },
  { value: "03", label: "March" },
  { value: "04", label: "April" },
  { value: "05", label: "May" },
  { value: "06", label: "June" },
  { value: "07", label: "July" },
  { value: "08", label: "August" },
  { value: "09", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

export function currentMonthKeyIST() {
  return new Date().toLocaleDateString("en-CA", {
    year: "numeric",
    month: "2-digit",
    timeZone: "Asia/Kolkata",
  });
}

export function currentYearIST() {
  return Number(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
    }).format(new Date())
  );
}

export function currentMonthPartIST() {
  return currentMonthKeyIST().split("-")[1];
}

export function getStatsYearOptions() {
  const end = currentYearIST();
  const years = [];
  for (let year = STATS_YEAR_START; year <= end; year += 1) {
    years.push(year);
  }
  return years.length ? years : [STATS_YEAR_START];
}

export function joinMonthKey(year, month) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function splitMonthKey(ym) {
  if (ym && /^\d{4}-(0[1-9]|1[0-2])$/.test(ym)) {
    const [year, month] = ym.split("-");
    return { year, month };
  }
  const [year, month] = currentMonthKeyIST().split("-");
  return { year, month };
}

export function defaultMonthYearIST() {
  return splitMonthKey(currentMonthKeyIST());
}

export const STATS_RANGE_LABELS = {
  "7d": "Last 7 days",
  month: "By month",
  all: "All time",
};

export function statsRangeSummary(range, month) {
  if (range === "month" && month) return formatMonthLong(month);
  return STATS_RANGE_LABELS[range]?.toLowerCase() ?? "last 7 days";
}

export function formatOrderRef(uuid) {
  if (!uuid) return "";
  const short = uuid.split("-")[0]?.toUpperCase();
  return short ? `#${short}` : "";
}

/** Compact UUID for tables — first segment only, with ellipsis hint. */
export function formatOrderRefCompact(uuid) {
  if (!uuid) return "—";
  const head = uuid.split("-")[0];
  return head ? `${head}…` : "—";
}

export function formatOrderUuid(uuid) {
  if (!uuid) return "—";
  return uuid;
}

export function initials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("") || "?";
}
