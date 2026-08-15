/**
 * Showroom step — find existing customer or verify walk-in via OTP (no login cookie).
 */

import { useEffect, useState } from "react";
import { Loader2, Search, UserPlus } from "lucide-react";
import {
  searchCustomers,
  sendCustomerOtp,
  verifyCustomerOtp,
} from "@/api/assistedApi";

function CustomerRow({ customer, onSelect, disabled }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(customer)}
      className="w-full text-left rounded border border-line px-3 py-2.5 hover:bg-surface-alt transition-colors disabled:opacity-50"
    >
      <p className="text-sm font-medium text-ink">{customer.name}</p>
      <p className="text-xs text-muted mt-0.5">{customer.phone}</p>
      {customer.email ? (
        <p className="text-xs text-muted truncate">{customer.email}</p>
      ) : null}
    </button>
  );
}

export default function AssistedCustomerStep({ onSelect, onBack }) {
  const [mode, setMode] = useState("search");
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);

  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [otpStep, setOtpStep] = useState("phone");
  const [isNewUser, setIsNewUser] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (mode !== "search") return;
    const q = search.trim();
    if (q.length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      setError("");
      try {
        const data = await searchCustomers(q);
        setResults(data.customers || []);
      } catch (err) {
        setError(err.message);
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [search, mode]);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await sendCustomerOtp(phone);
      setIsNewUser(Boolean(data.isNewUser));
      setOtpStep("otp");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await verifyCustomerOtp({
        phone,
        otp,
        name: isNewUser ? name : undefined,
      });
      onSelect(data.customer);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const inputCls =
    "w-full mt-1 px-3 py-2 text-sm border border-line rounded bg-canvas text-ink " +
    "placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/35";

  return (
    <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 min-h-0">
        <p className="text-xs text-muted leading-relaxed">
          Search for an existing customer or verify a walk-in with OTP on their phone.
          Your staff session stays signed in.
        </p>

        <div className="flex rounded border border-line overflow-hidden text-xs font-medium">
          <button
            type="button"
            onClick={() => { setMode("search"); setError(""); }}
            className={`flex-1 py-2 flex items-center justify-center gap-1.5 transition-colors ${
              mode === "search" ? "bg-ink text-white" : "text-muted hover:bg-surface-alt"
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            Find customer
          </button>
          <button
            type="button"
            onClick={() => { setMode("new"); setError(""); setOtpStep("phone"); }}
            className={`flex-1 py-2 flex items-center justify-center gap-1.5 transition-colors ${
              mode === "new" ? "bg-ink text-white" : "text-muted hover:bg-surface-alt"
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            New walk-in
          </button>
        </div>

        {mode === "search" && (
          <div className="space-y-3">
            <label className="block">
              <span className="text-xs font-medium text-muted uppercase tracking-wide">
                Search by name, phone, or email
              </span>
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Start typing…"
                className={inputCls}
                autoFocus
              />
            </label>

            {searching && (
              <p className="text-xs text-muted flex items-center gap-2">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Searching…
              </p>
            )}

            {!searching && search.trim().length >= 2 && results.length === 0 && (
              <p className="text-xs text-muted">No customers found. Try the New walk-in tab.</p>
            )}

            <div className="space-y-2">
              {results.map((customer) => (
                <CustomerRow
                  key={customer.id}
                  customer={customer}
                  onSelect={onSelect}
                  disabled={loading}
                />
              ))}
            </div>
          </div>
        )}

        {mode === "new" && otpStep === "phone" && (
          <form onSubmit={handleSendOtp} className="space-y-3">
            <label className="block">
              <span className="text-xs font-medium text-muted uppercase tracking-wide">
                Customer mobile number
              </span>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className={inputCls}
                required
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded bg-ink text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send OTP to customer"}
            </button>
          </form>
        )}

        {mode === "new" && otpStep === "otp" && (
          <form onSubmit={handleVerifyOtp} className="space-y-3">
            <p className="text-xs text-muted">
              OTP sent to {phone}. Ask the customer for the code — they are not logged in on this device.
            </p>
            {isNewUser && (
              <label className="block">
                <span className="text-xs font-medium text-muted uppercase tracking-wide">
                  Customer name
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full name"
                  className={inputCls}
                  required
                />
              </label>
            )}
            <label className="block">
              <span className="text-xs font-medium text-muted uppercase tracking-wide">
                One-time code
              </span>
              <input
                type="text"
                inputMode="numeric"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit OTP"
                className={inputCls}
                required
              />
            </label>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded bg-ink text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify customer"}
            </button>
            <button
              type="button"
              onClick={() => setOtpStep("phone")}
              className="w-full py-2 text-xs text-muted hover:text-ink"
            >
              ← Change number
            </button>
          </form>
        )}

        {error && (
          <p className="text-xs text-red-500 bg-red-50 border border-red-200 rounded px-3 py-2">
            {error}
          </p>
        )}
      </div>

      <div className="flex-shrink-0 border-t border-line px-5 py-4">
        <button
          type="button"
          onClick={onBack}
          className="w-full py-2 text-xs text-muted hover:text-ink transition-colors"
        >
          ← Back to cart
        </button>
      </div>
    </div>
  );
}
