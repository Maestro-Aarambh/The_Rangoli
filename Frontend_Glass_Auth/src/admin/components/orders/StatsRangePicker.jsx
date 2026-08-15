import {
  STATS_RANGE_LABELS,
  CALENDAR_MONTHS,
  getStatsYearOptions,
} from "@/admin/lib/format";

const OPTIONS = [
  { value: "7d", label: STATS_RANGE_LABELS["7d"] },
  { value: "month", label: STATS_RANGE_LABELS.month },
  { value: "all", label: STATS_RANGE_LABELS.all },
];

const selectClass =
  "rounded-lg border-2 border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-800 shadow-sm focus:outline-none focus:border-slate-500";

export default function StatsRangePicker({
  value,
  monthPart,
  year,
  onChange,
  onMonthPartChange,
  onYearChange,
  disabled,
}) {
  const years = getStatsYearOptions();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <div
        className="inline-flex rounded-lg border-2 border-slate-300 bg-white p-0.5 shadow-sm"
        role="tablist"
        aria-label="Stats period"
      >
        {OPTIONS.map((option) => {
          const active = value === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={active}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={[
                "rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap",
                active
                  ? "bg-slate-800 text-white"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
                disabled ? "opacity-60 cursor-not-allowed" : "",
              ].join(" ")}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {value === "month" && (
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
            <span className="sr-only">Month</span>
            <select
              value={monthPart}
              disabled={disabled}
              onChange={(e) => onMonthPartChange(e.target.value)}
              className={selectClass}
            >
              {CALENDAR_MONTHS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-700">
            <span className="sr-only">Year</span>
            <select
              value={year}
              disabled={disabled}
              onChange={(e) => onYearChange(Number(e.target.value))}
              className={selectClass}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
    </div>
  );
}
