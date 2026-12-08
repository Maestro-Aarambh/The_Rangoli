import { useMemo, useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import {
  bulkUploadProductsCsv,
  downloadBulkCsvTemplate,
} from "@/admin/api/productsApi";

const REQUIRED = new Set(["sku", "name", "brand", "price"]);

function formatColumnLabel(col) {
  return col.replace(/_/g, " ");
}

export default function BulkCsvUploadSection({ sourceCollections = [], bulkCsvColumns = {}, onComplete }) {
  const [aisle, setAisle] = useState(sourceCollections[0]?.value || "faucets");
  const [file, setFile] = useState(null);
  const [note, setNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const columns = useMemo(
    () => bulkCsvColumns[aisle] || [],
    [bulkCsvColumns, aisle]
  );

  const handleDownloadTemplate = async () => {
    setError("");
    try {
      await downloadBulkCsvTemplate(aisle);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setError("Choose a CSV file first.");
      return;
    }
    setUploading(true);
    setError("");
    setResult(null);
    try {
      const res = await bulkUploadProductsCsv(aisle, file, note);
      setResult(res);
      setFile(null);
      e.target.reset?.();
      onComplete?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="rounded-xl border-2 border-slate-300 bg-white p-6 shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5" strokeWidth={1.8} />
            Bulk upload (CSV)
          </h2>
        </div>
      </div>

      <form onSubmit={handleUpload} className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="block text-sm">
            <span className="font-semibold text-slate-700">Category aisle</span>
            <select
              value={aisle}
              onChange={(e) => {
                setAisle(e.target.value);
                setFile(null);
                setResult(null);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {sourceCollections.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </label>
          <label className="block text-sm md:col-span-2">
            <span className="font-semibold text-slate-700">Upload note (optional)</span>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. March catalogue import"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
        </div>

        {columns.length > 0 && (
          <div className="rounded-lg border border-slate-200 bg-slate-50/80 px-4 py-3">
            <p className="text-xs font-semibold text-slate-600 mb-2">
              CSV columns for {sourceCollections.find((c) => c.value === aisle)?.label || aisle}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {columns.map((col) => (
                <span
                  key={col}
                  className={`text-[11px] px-2 py-0.5 rounded-full border ${
                    REQUIRED.has(col)
                      ? "border-slate-800 bg-slate-900 text-white font-semibold"
                      : "border-slate-300 bg-white text-slate-600"
                  }`}
                >
                  {formatColumnLabel(col)}
                  {REQUIRED.has(col) ? " *" : ""}
                </span>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-2">
              Use comma-separated URLs in the images column.
              {aisle !== "pipes" && " Finish defaults to Chrome if omitted."}
              {" "}Existing SKUs in the CSV are updated; new SKUs are created.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-end gap-3">
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            Download template
          </button>
          <label className="flex-1 min-w-[200px] text-sm">
            <span className="font-semibold text-slate-700 flex items-center gap-1">
              <Upload className="w-4 h-4" /> CSV file
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="mt-1 block w-full text-sm"
            />
          </label>
          <button
            type="submit"
            disabled={uploading || !file}
            className="rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {uploading ? "Uploading…" : "Upload CSV"}
          </button>
        </div>
      </form>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      {result && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 space-y-2">
          <p className="font-semibold">{result.message}</p>
          {result.failed > 0 && (
            <ul className="text-xs space-y-1 max-h-32 overflow-y-auto">
              {result.results
                ?.filter((r) => !r.ok)
                .map((r) => (
                  <li key={`${r.line}-${r.sku}`}>
                    Line {r.line} · {r.sku}: {r.ragError || r.ragStatus}
                  </li>
                ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
