import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { sendOtp, verifyOtp } from "@/api/authApi";
import { useAuth } from "@/context/AuthContext";
import AccountProfileView from "@/account/components/AccountProfileView";

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, user, isAuthenticated, isAdmin, signOut } = useAuth();

  const [step, setStep] = useState("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [isNewUser, setIsNewUser] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [phoneChangeNotice, setPhoneChangeNotice] = useState("");

  useEffect(() => {
    if (location.state?.phoneChanged) {
      if (location.state.phone) {
        setPhone(location.state.phone);
      }
      if (location.state.message) {
        setPhoneChangeNotice(location.state.message);
      }
      navigate(location.pathname, { replace: true, state: {} });
    }
  }, [location.pathname, location.state, navigate]);

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await sendOtp(phone);
      setIsNewUser(Boolean(result.isNewUser));
      setStep("otp");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const result = await verifyOtp({
        phone,
        otp,
        name: isNewUser ? name : undefined,
      });
      signIn(result.user);
      const from = location.state?.from;
      if (from === "cart") {
        sessionStorage.setItem("resumeCartCheckout", "1");
        navigate("/", { replace: true });
      } else if (typeof from === "string" && from.startsWith("/")) {
        navigate(from, { replace: true });
      } else {
        navigate("/", { replace: true });
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (isAuthenticated && user) {
    return (
      <AccountProfileView
        user={user}
        isAdmin={isAdmin}
        signIn={signIn}
        signOut={signOut}
      />
    );
  }

  return (
    <div className="min-h-screen bg-canvas pt-[4.5rem]">
      <main className="max-w-md mx-auto px-4 sm:px-6 py-10">
        <p className="text-[10px] uppercase tracking-[0.35em] text-brand mb-2">
          Account
        </p>
        <h1 className="font-display text-3xl text-ink mb-2">Sign in</h1>
        <p className="text-sm text-muted mb-8 leading-relaxed">
          Use your mobile number. We&apos;ll send a one-time code via SMS.
        </p>

        {phoneChangeNotice && (
          <p
            className="mb-6 text-sm text-ink border border-brand/30 bg-canvas px-3 py-2.5 leading-relaxed"
            role="status"
          >
            {phoneChangeNotice}
          </p>
        )}

        {step === "phone" ? (
          <form onSubmit={handleSendOtp} className="theme-panel border border-line bg-surface p-5 space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-muted uppercase tracking-wide">
                Mobile number
              </span>
              <input
                type="tel"
                inputMode="numeric"
                autoComplete="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
                className="mt-1.5 w-full px-3 py-2.5 text-sm border-[1.5px] border-line-dark bg-canvas text-ink focus:outline-none focus-visible:border-brand/60 focus-visible:ring-2 focus-visible:ring-brand/25"
                required
              />
            </label>
            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
            <button
              type="submit"
              disabled={loading || !phone.trim()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-ink text-white hover:bg-ink/90 disabled:opacity-50 transition ui-press"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Send OTP
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="theme-panel border border-line bg-surface p-5 space-y-4">
            <p className="text-sm text-muted">
              Code sent to <span className="text-ink font-medium">{phone}</span>
              {" · "}
              <button
                type="button"
                className="text-brand hover:underline"
                onClick={() => { setStep("phone"); setOtp(""); setError(""); }}
              >
                Change number
              </button>
            </p>

            {isNewUser && (
              <label className="block">
                <span className="text-xs font-medium text-muted uppercase tracking-wide">
                  Your name
                </span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Name for your account"
                  className="mt-1.5 w-full px-3 py-2.5 text-sm border-[1.5px] border-line-dark bg-canvas text-ink focus:outline-none focus-visible:border-brand/60 focus-visible:ring-2 focus-visible:ring-brand/25"
                  required
                />
              </label>
            )}

            <label className="block">
              <span className="text-xs font-medium text-muted uppercase tracking-wide">
                OTP
              </span>
              <input
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="6-digit code"
                className="mt-1.5 w-full px-3 py-2.5 text-sm border-[1.5px] border-line-dark bg-canvas text-ink tracking-widest focus:outline-none focus-visible:border-brand/60 focus-visible:ring-2 focus-visible:ring-brand/25"
                required
              />
            </label>

            {error && <p className="text-sm text-red-600" role="alert">{error}</p>}

            <button
              type="submit"
              disabled={loading || !otp.trim() || (isNewUser && !name.trim())}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-ink text-white hover:bg-ink/90 disabled:opacity-50 transition ui-press"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              Verify &amp; continue
            </button>
          </form>
        )}

        <p className="text-center text-sm text-muted mt-6">
          <Link to="/" className="text-ink hover:underline">
            Back to storefront
          </Link>
        </p>
      </main>
    </div>
  );
}
