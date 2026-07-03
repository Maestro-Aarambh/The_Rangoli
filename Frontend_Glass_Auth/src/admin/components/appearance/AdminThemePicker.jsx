import { useState } from "react";
import { Loader2 } from "lucide-react";
import { ThemeSwatch, useTheme } from "@/theme";

/** Admin-only storefront theme picker — saves site-wide via API. */
export default function AdminThemePicker() {
  const { theme, setTheme, themes, syncing } = useTheme();
  const [pending, setPending] = useState(null);
  const [error, setError] = useState("");

  const handleSelect = async (id) => {
    if (id === theme || pending) return;
    setError("");
    setPending(id);
    try {
      await setTheme(id);
    } catch (err) {
      setError(err.message || "Could not save theme.");
    } finally {
      setPending(null);
    }
  };

  return (
    <div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {themes.map((t) => {
          const active = theme === t.id;
          const loading = pending === t.id || (syncing && active);
          return (
            <button
              key={t.id}
              type="button"
              disabled={Boolean(pending)}
              aria-pressed={active}
              onClick={() => handleSelect(t.id)}
              className={[
                "rounded-xl border-2 p-4 text-left transition-colors",
                active
                  ? "border-slate-900 bg-slate-50"
                  : "border-slate-200 bg-white hover:border-slate-400 hover:bg-slate-50",
                pending && !loading ? "opacity-60" : "",
              ].join(" ")}
            >
              <div className="flex items-start gap-3">
                <ThemeSwatch colors={t.swatch} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="block text-sm font-semibold text-slate-900">{t.label}</span>
                    {loading && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" aria-hidden />
                    )}
                  </span>
                  <span className="block text-xs text-slate-500 mt-1">{t.hint}</span>
                </span>
              </div>
            </button>
          );
        })}
      </div>
      {error && (
        <p className="mt-4 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
