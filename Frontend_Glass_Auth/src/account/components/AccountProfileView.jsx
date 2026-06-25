import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  LogOut,
  Mail,
  MapPin,
  Package,
  Pencil,
  Phone,
  User,
  X,
} from "lucide-react";
import { changePhone, sendOtp, updateProfile } from "@/api/authApi";
import { initials, formatDateShort } from "@/admin/lib/format";

const INPUT_CLASS =
  "mt-1.5 w-full px-3 py-2.5 text-sm border-[1.5px] border-line-dark bg-canvas text-ink " +
  "focus:outline-none focus-visible:border-brand/60 focus-visible:ring-2 focus-visible:ring-brand/25";

function emptyLabel(value) {
  const trimmed = String(value || "").trim();
  if (!trimmed) {
    return <span className="text-muted italic">Not provided</span>;
  }
  return <span className="text-ink">{trimmed}</span>;
}

function ProfileField({ icon: Icon, label, children }) {
  return (
    <div className="flex gap-3 py-3.5 border-b border-line last:border-0">
      <div className="shrink-0 w-9 h-9 rounded border border-line bg-canvas flex items-center justify-center text-muted">
        <Icon className="w-4 h-4" strokeWidth={1.8} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">
          {label}
        </p>
        <div className="mt-1 text-sm leading-relaxed break-words">{children}</div>
      </div>
    </div>
  );
}

export default function AccountProfileView({ user, isAdmin, signIn, signOut }) {
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [changingPhone, setChangingPhone] = useState(false);
  const [phoneStep, setPhoneStep] = useState("phone");
  const [newPhone, setNewPhone] = useState("");
  const [phoneOtp, setPhoneOtp] = useState("");
  const [phoneLoading, setPhoneLoading] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [form, setForm] = useState({
    name: user?.name || "",
    email: user?.email || "",
    address: user?.address || "",
  });

  useEffect(() => {
    setForm({
      name: user?.name || "",
      email: user?.email || "",
      address: user?.address || "",
    });
  }, [user]);

  const setField = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    setSuccess("");
  };

  const handleCancel = () => {
    setForm({
      name: user?.name || "",
      email: user?.email || "",
      address: user?.address || "",
    });
    setError("");
    setSuccess("");
    setEditing(false);
  };

  const resetPhoneChange = () => {
    setChangingPhone(false);
    setPhoneStep("phone");
    setNewPhone("");
    setPhoneOtp("");
    setPhoneError("");
    setPhoneLoading(false);
  };

  const handleSendPhoneOtp = async (e) => {
    e.preventDefault();
    setPhoneLoading(true);
    setPhoneError("");
    try {
      await sendOtp(newPhone);
      setPhoneStep("otp");
    } catch (err) {
      setPhoneError(err.message);
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleConfirmPhoneChange = async (e) => {
    e.preventDefault();
    setPhoneLoading(true);
    setPhoneError("");
    try {
      await changePhone({ phone: newPhone, otp: phoneOtp });
      await signOut();
      navigate("/login", {
        replace: true,
        state: {
          phoneChanged: true,
          phone: newPhone,
          message:
            "Your phone number was updated. Sign in with your new number to continue.",
        },
      });
    } catch (err) {
      setPhoneError(err.message);
    } finally {
      setPhoneLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");
    try {
      const result = await updateProfile({
        name: form.name.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
      });
      signIn(result.user);
      setEditing(false);
      setSuccess("Profile saved.");
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const memberSince = user?.createdAt
    ? formatDateShort(user.createdAt)
    : null;

  return (
    <div className="min-h-screen bg-canvas pt-[4.5rem]">
      <main className="max-w-lg mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <p className="text-[10px] uppercase tracking-[0.35em] text-brand mb-4">
          Account
        </p>

        <article className="theme-panel border border-line bg-surface overflow-hidden">
          <div className="p-5 sm:p-6">
            <div className="flex items-start gap-4">
              <div
                className="shrink-0 w-14 h-14 rounded-full border border-line bg-canvas flex items-center justify-center font-display text-xl text-ink"
                aria-hidden
              >
                {initials(user?.name)}
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="font-display text-2xl sm:text-3xl text-ink leading-tight">
                  {user?.name}
                </h1>
                <p className="text-sm text-muted mt-1">{user?.phone}</p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  {user?.isVerified && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide border border-line bg-canvas text-ink">
                      <CheckCircle2 className="w-3 h-3 text-brand" />
                      Verified
                    </span>
                  )}
                  {memberSince && (
                    <span className="text-xs text-muted">
                      Member since {memberSince}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-line">
            <div className="flex items-center justify-between gap-3 px-5 py-4 bg-canvas/40">
              <div>
                <h2 className="text-sm font-semibold text-ink">Profile details</h2>
                {!isAdmin && (
                  <p className="text-xs text-muted mt-0.5">
                    Used for quotes and order updates.
                  </p>
                )}
              </div>
              {!editing && !changingPhone ? (
                <button
                  type="button"
                  onClick={() => {
                    setError("");
                    setSuccess("");
                    setEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-line bg-surface text-ink hover:border-brand/40 transition ui-press shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" strokeWidth={1.8} />
                  Edit
                </button>
              ) : changingPhone ? (
                <button
                  type="button"
                  onClick={resetPhoneChange}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-line bg-surface text-muted hover:text-ink transition ui-press shrink-0"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.8} />
                  Cancel
                </button>
              ) : editing ? (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-line bg-surface text-muted hover:text-ink transition ui-press shrink-0"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.8} />
                  Cancel
                </button>
              ) : null}
            </div>

            {!isAdmin && changingPhone ? (
              <div className="px-5 pb-5 border-t border-line space-y-4">
                <div className="mt-4 rounded border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-950 flex gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.8} />
                  <p>
                    Changing your mobile number will <strong>sign you out</strong>.
                    You must sign in again with the new number via OTP.
                  </p>
                </div>

                {phoneStep === "phone" ? (
                  <form onSubmit={handleSendPhoneOtp} className="space-y-4">
                    <label className="block">
                      <span className="text-xs font-medium text-muted uppercase tracking-wide">
                        New mobile number
                      </span>
                      <input
                        type="tel"
                        inputMode="numeric"
                        autoComplete="tel"
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        placeholder="10-digit mobile number"
                        className={INPUT_CLASS}
                        required
                      />
                    </label>
                    {phoneError && (
                      <p className="text-sm text-red-600" role="alert">{phoneError}</p>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={resetPhoneChange}
                        className="flex-1 px-4 py-2.5 text-sm border border-line bg-surface hover:border-brand/40 transition ui-press"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={phoneLoading || !newPhone.trim()}
                        className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-ink text-white hover:bg-ink/90 disabled:opacity-50 transition ui-press"
                      >
                        {phoneLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                        Send OTP
                      </button>
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleConfirmPhoneChange} className="space-y-4">
                    <p className="text-sm text-muted">
                      Code sent to{" "}
                      <span className="text-ink font-medium">{newPhone}</span>
                      {" · "}
                      <button
                        type="button"
                        className="text-brand hover:underline"
                        onClick={() => {
                          setPhoneStep("phone");
                          setPhoneOtp("");
                          setPhoneError("");
                        }}
                      >
                        Change number
                      </button>
                    </p>
                    <label className="block">
                      <span className="text-xs font-medium text-muted uppercase tracking-wide">
                        OTP
                      </span>
                      <input
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        value={phoneOtp}
                        onChange={(e) => setPhoneOtp(e.target.value)}
                        placeholder="6-digit code"
                        className={`${INPUT_CLASS} tracking-widest`}
                        required
                      />
                    </label>
                    {phoneError && (
                      <p className="text-sm text-red-600" role="alert">{phoneError}</p>
                    )}
                    <button
                      type="submit"
                      disabled={phoneLoading || !phoneOtp.trim()}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-ink text-white hover:bg-ink/90 disabled:opacity-50 transition ui-press"
                    >
                      {phoneLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                      Confirm &amp; sign out
                    </button>
                  </form>
                )}
              </div>
            ) : editing ? (
              <form onSubmit={handleSave} className="px-5 pb-5 space-y-4 border-t border-line">
                <label className="block pt-4">
                  <span className="text-xs font-medium text-muted uppercase tracking-wide">
                    Full name
                  </span>
                  <input
                    type="text"
                    value={form.name}
                    onChange={setField("name")}
                    className={INPUT_CLASS}
                    required
                  />
                </label>

                <div>
                  <span className="text-xs font-medium text-muted uppercase tracking-wide">
                    Mobile number
                  </span>
                  <p className="mt-1.5 px-3 py-2.5 text-sm border border-line bg-canvas/60 text-muted">
                    {user?.phone}
                  </p>
                  <p className="text-[11px] text-muted mt-1">
                    {isAdmin
                      ? "Phone is your sign-in ID and cannot be changed here."
                      : "Use &ldquo;Change number&rdquo; below to update your sign-in phone."}
                  </p>
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-muted uppercase tracking-wide">
                    Email
                  </span>
                  <input
                    type="email"
                    value={form.email}
                    onChange={setField("email")}
                    placeholder="you@example.com"
                    className={INPUT_CLASS}
                    autoComplete="email"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-muted uppercase tracking-wide">
                    Delivery address
                  </span>
                  <textarea
                    value={form.address}
                    onChange={setField("address")}
                    rows={3}
                    placeholder="House no., street, city, pin code"
                    className={`${INPUT_CLASS} resize-y min-h-[5.5rem]`}
                    autoComplete="street-address"
                  />
                </label>

                {error && (
                  <p className="text-sm text-red-600" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={saving || !form.name.trim()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-ink text-white hover:bg-ink/90 disabled:opacity-50 transition ui-press"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save changes
                </button>
              </form>
            ) : (
              <div className="px-5 py-1 border-t border-line">
                <ProfileField icon={User} label="Full name">
                  {user?.name}
                </ProfileField>
                <ProfileField icon={Phone} label="Mobile number">
                  <div className="flex items-start justify-between gap-3">
                    <span>{user?.phone}</span>
                    {!isAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(false);
                          setError("");
                          setSuccess("");
                          setChangingPhone(true);
                          setPhoneStep("phone");
                          setNewPhone("");
                          setPhoneOtp("");
                          setPhoneError("");
                        }}
                        className="shrink-0 text-xs font-medium text-brand hover:underline"
                      >
                        Change number
                      </button>
                    )}
                  </div>
                </ProfileField>
                <ProfileField icon={Mail} label="Email">
                  {emptyLabel(user?.email)}
                </ProfileField>
                <ProfileField icon={MapPin} label="Delivery address">
                  {emptyLabel(user?.address)}
                </ProfileField>
              </div>
            )}

            {success && !editing && (
              <p className="px-5 pb-4 text-sm text-brand border-t border-line pt-3" role="status">
                {success}
              </p>
            )}
          </div>

          {!isAdmin && (
            <Link
              to="/my-orders"
              className="flex items-center gap-3 px-5 py-4 border-t border-line hover:bg-canvas/50 transition ui-press"
            >
              <span className="w-9 h-9 rounded border border-line bg-canvas flex items-center justify-center text-muted shrink-0">
                <Package className="w-4 h-4" strokeWidth={1.8} />
              </span>
              <span>
                <span className="block text-sm font-medium text-ink">My orders</span>
                <span className="block text-xs text-muted mt-0.5">Track quote requests</span>
              </span>
            </Link>
          )}

          <button
            type="button"
            onClick={() => signOut()}
            className="w-full flex items-center gap-3 px-5 py-4 border-t border-line hover:bg-canvas/50 transition ui-press text-left"
          >
            <span className="w-9 h-9 rounded border border-line bg-canvas flex items-center justify-center text-muted shrink-0">
              <LogOut className="w-4 h-4" strokeWidth={1.8} />
            </span>
            <span>
              <span className="block text-sm font-medium text-ink">Sign out</span>
              <span className="block text-xs text-muted mt-0.5">End this session</span>
            </span>
          </button>
        </article>

        <p className="text-center text-sm text-muted mt-6">
          <Link to="/" className="text-ink hover:underline">
            Back to storefront
          </Link>
        </p>
      </main>
    </div>
  );
}
