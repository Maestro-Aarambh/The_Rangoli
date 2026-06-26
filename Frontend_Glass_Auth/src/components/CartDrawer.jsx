/**
 * src/components/CartDrawer.jsx
 *
 * Cart drawer with:
 *  - Product list + qty controls
 *  - Quote form (name, phone, email, address, notes)
 *  - POST /api/enquiry → saves to MongoDB + sends vendor email
 */

import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  X, Plus, Minus, Trash2, ShoppingCart,
  ChevronRight, Loader2, CheckCircle,
} from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import MobileSheet from "@/components/mobile/MobileSheet";
import SwipeToConfirm from "@/components/mobile/SwipeToConfirm";
import { springSheet } from "@/lib/motionPresets";

import { apiRequest } from "@/api/http";

async function postEnquiry(payload) {
  return apiRequest("/enquiry", { method: "POST", body: payload });
}

// ── CartItem ─────────────────────────────────────────────────────────────────

function CartItem({ item }) {
  const { removeItem, updateQty } = useCart();
  return (
    <div className="flex gap-3 py-4 border-b border-line last:border-0">
      <div className="w-16 h-16 flex-shrink-0 rounded overflow-hidden border border-line bg-surface-alt">
        {item.image ? (
          <img
            src={item.image}
            alt={item.name}
            className="w-full h-full object-contain p-1"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-muted">
            <ShoppingCart className="w-5 h-5" />
          </div>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-ink leading-tight truncate">
          {item.name}
        </p>
        <p className="text-xs text-muted mt-0.5">SKU {item.sku}</p>
        <p className="text-sm font-semibold text-ink mt-1">
          ₹{((item.price || 0) * item.qty).toLocaleString("en-IN")}
        </p>

        <div className="flex items-center gap-2 mt-2">
          <button
            onClick={() => updateQty(item.sku, item.qty - 1)}
            className="w-6 h-6 rounded border border-line flex items-center justify-center text-muted hover:text-ink hover:border-ink transition-colors"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="text-sm w-4 text-center text-ink">{item.qty}</span>
          <button
            onClick={() => updateQty(item.sku, item.qty + 1)}
            className="w-6 h-6 rounded border border-line flex items-center justify-center text-muted hover:text-ink hover:border-ink transition-colors"
          >
            <Plus className="w-3 h-3" />
          </button>
          <button
            onClick={() => removeItem(item.sku)}
            className="ml-auto text-muted hover:text-red-500 transition-colors"
            aria-label="Remove item"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

function ProfileDetail({ label, value, missing }) {
  return (
    <div className="flex justify-between gap-3 text-sm py-1.5">
      <span className="text-muted shrink-0">{label}</span>
      <span className={`text-right break-words ${missing ? "italic text-muted" : "text-ink"}`}>
        {value}
      </span>
    </div>
  );
}

function Field({ label, id, type = "text", required, value, onChange, textarea }) {
  const cls =
    "w-full mt-1 px-3 py-2 text-sm border border-line rounded bg-canvas text-ink " +
    "placeholder:text-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/35";
  return (
    <div>
      <label htmlFor={id} className="text-xs font-medium text-muted uppercase tracking-wide">
        {label}
        {required && <span className="text-red-400 ml-0.5">*</span>}
      </label>
      {textarea ? (
        <textarea
          id={id}
          rows={3}
          value={value}
          onChange={onChange}
          placeholder={`${label}…`}
          className={`${cls} resize-none`}
          required={required}
        />
      ) : (
        <input
          id={id}
          type={type}
          value={value}
          onChange={onChange}
          placeholder={label}
          className={cls}
          required={required}
        />
      )}
    </div>
  );
}

// ── Main drawer ───────────────────────────────────────────────────────────────

const EMPTY_FORM = { address: "", notes: "" };

function CartDrawerBody({
  step,
  setStep,
  items,
  total,
  itemCount,
  form,
  set,
  error,
  submitting,
  handleSubmit,
  handleClose,
  user,
  isAuthenticated,
  isAdmin,
  onRequestQuote,
  submittedOrderUuid,
}) {
  return (
    <>
      <div className="flex items-center justify-between px-5 py-4 border-b border-line flex-shrink-0">
        <div>
          <h2 className="text-base font-semibold text-ink">
            {step === "done" ? "Request Sent" : step === "form" ? "Your Details" : "Cart"}
          </h2>
          {step === "cart" && (
            <p className="text-xs text-muted mt-0.5">
              {itemCount === 0 ? "Empty" : `${itemCount} item${itemCount !== 1 ? "s" : ""}`}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="p-1.5 rounded hover:bg-surface-alt transition-colors text-muted hover:text-ink"
          aria-label="Close cart"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {step === "cart" && (
        <>
          <div className="flex-1 overflow-y-auto px-5 py-2 min-h-0">
            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center py-16">
                <ShoppingCart className="w-10 h-10 text-muted mb-3" />
                <p className="text-sm text-muted">Your cart is empty.</p>
                <p className="text-xs text-muted mt-1">
                  Ask Aqua to help you find the right products.
                </p>
              </div>
            ) : (
              items.map((item) => <CartItem key={item.sku} item={item} />)
            )}
          </div>

          {items.length > 0 && (
            <div className="flex-shrink-0 border-t border-line px-5 py-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted">Estimated Total</span>
                <span className="text-base font-semibold text-ink">
                  ₹{total.toLocaleString("en-IN")}
                </span>
              </div>

              <button
                type="button"
                onClick={onRequestQuote}
                disabled={isAdmin}
                className="w-full py-2.5 rounded bg-ink text-white text-sm font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {!isAuthenticated
                  ? "Sign in to request quote"
                  : isAdmin
                    ? "Quotes are for customer accounts"
                    : "Request Quote"}
                <ChevronRight className="w-4 h-4" />
              </button>

              {isAdmin && (
                <p className="text-xs text-muted text-center leading-relaxed">
                  Signed in as admin — browse the catalogue or open the orders dashboard.
                </p>
              )}

              <button
                type="button"
                onClick={handleClose}
                className="w-full py-2.5 rounded border border-line text-sm font-medium text-ink hover:bg-surface-alt transition-colors"
              >
                Continue Shopping
              </button>

              <p className="text-xs text-muted text-center leading-relaxed">
                Prices shown are indicative. Our team will confirm before invoicing.
              </p>
            </div>
          )}

          {items.length === 0 && (
            <div className="flex-shrink-0 border-t border-line px-5 py-4">
              <button
                type="button"
                onClick={handleClose}
                className="w-full py-2.5 rounded border border-line text-sm font-medium text-ink hover:bg-surface-alt transition-colors"
              >
                Continue Shopping
              </button>
            </div>
          )}
        </>
      )}

      {step === "form" && (
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 min-h-0">
            <p className="text-xs text-muted leading-relaxed">
              Your saved profile will be used for this quote request.
              {" "}
              <Link to="/login" onClick={handleClose} className="text-brand hover:underline">
                Update profile
              </Link>
            </p>

            <div className="rounded border border-line bg-canvas px-3 py-3 space-y-0.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted mb-2">
                From your account
              </p>
              <ProfileDetail label="Name" value={user?.name || "—"} />
              <ProfileDetail label="Phone" value={user?.phone || "—"} />
              <ProfileDetail
                label="Email"
                value={user?.email?.trim() || "Not provided"}
                missing={!user?.email?.trim()}
              />
              {user?.address?.trim() ? (
                <ProfileDetail label="Address" value={user.address} />
              ) : null}
            </div>

            {!user?.address?.trim() && (
              <Field
                label="Delivery address"
                id="address"
                value={form.address}
                onChange={set("address")}
                textarea
                required
              />
            )}

            <Field
              label="Notes (optional)"
              id="notes"
              value={form.notes}
              onChange={set("notes")}
              textarea
            />

            {error && (
              <p className="text-xs text-red-500 bg-red-50 border border-red-200 rounded px-3 py-2">
                {error}
              </p>
            )}
          </div>

          <div className="flex-shrink-0 border-t border-line px-5 py-4 space-y-3">
            <div className="lg:hidden">
              <SwipeToConfirm
                label="Slide to submit quote"
                fallbackLabel="Tap to submit instead"
                onConfirm={() => handleSubmit({ preventDefault: () => {} })}
                disabled={submitting}
                busy={submitting}
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="hidden lg:flex w-full py-2.5 rounded bg-ink text-white text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity items-center justify-center gap-2"
            >
              {submitting ? (
                <><Loader2 className="w-4 h-4 animate-spin" /> Sending…</>
              ) : (
                "Submit Request"
              )}
            </button>

            <button
              type="button"
              onClick={() => setStep("cart")}
              className="w-full py-2 text-xs text-muted hover:text-ink transition-colors"
            >
              ← Back to cart
            </button>
          </div>
        </form>
      )}

      {step === "done" && (
        <div className="flex-1 flex flex-col items-center justify-center text-center px-8 gap-4">
          <CheckCircle className="w-12 h-12 text-green-500" />
          <div>
            <p className="text-base font-semibold text-ink">Request sent!</p>
            <p className="text-sm text-muted mt-2 leading-relaxed">
              Our team will reach out to you shortly to confirm pricing and availability.
            </p>
            {submittedOrderUuid && (
              <p className="text-xs text-muted mt-3 font-mono">
                Reference: {submittedOrderUuid.split("-")[0]?.toUpperCase()}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="mt-4 px-6 py-2 rounded border border-line text-sm text-ink hover:bg-surface-alt transition-colors"
          >
            Continue browsing
          </button>
          {!isAdmin && (
            <Link
              to="/my-orders"
              onClick={handleClose}
              className="text-sm text-brand hover:underline"
            >
              View my orders
            </Link>
          )}
        </div>
      )}
    </>
  );
}

export default function CartDrawer() {
  const navigate = useNavigate();
  const { items, total, itemCount, clearCart, closeCart, drawerOpen, openCart } = useCart();
  const { user, isAuthenticated, isAdmin, refreshMe } = useAuth();
  const [step, setStep]         = useState("cart");
  const [form, setForm]         = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError]       = useState("");
  const [submittedOrderUuid, setSubmittedOrderUuid] = useState("");

  useEffect(() => {
    if (isAdmin && drawerOpen) {
      closeCart();
    }
  }, [isAdmin, drawerOpen, closeCart]);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  useEffect(() => {
    if (!isAuthenticated) return;
    if (sessionStorage.getItem("resumeCartCheckout") === "1") {
      sessionStorage.removeItem("resumeCartCheckout");
      openCart();
      setStep("form");
      setForm({
        address: user?.address || "",
        notes: "",
      });
    }
  }, [isAuthenticated, openCart, user?.address]);

  const handleRequestQuote = async () => {
    if (!isAuthenticated) {
      sessionStorage.setItem("resumeCartCheckout", "1");
      closeCart();
      navigate("/login", { state: { from: "cart" } });
      return;
    }
    if (isAdmin) {
      setError("Admin accounts cannot request quotes. Use the orders dashboard.");
      return;
    }
    const fresh = await refreshMe();
    const profile = fresh || user;
    setForm({ address: profile?.address || "", notes: "" });
    setStep("form");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      setError("Please sign in with OTP before submitting.");
      return;
    }
    if (!user?.address?.trim() && !form.address.trim()) {
      setError("Please add a delivery address in your profile or below.");
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const result = await postEnquiry({
        address: user?.address?.trim() ? undefined : form.address.trim(),
        notes: form.notes,
        items: items.map((i) => ({
          sku:        i.sku,
          name:       i.name,
          price:      i.price,
          qty:        i.qty,
          category:   i.category || "",
          image:      i.image || "",
          productId:  i.productId || "",
        })),
      });
      setSubmittedOrderUuid(result.uuid || "");
      await refreshMe();
      setStep("done");
      clearCart();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    closeCart();
    setTimeout(() => { setStep("cart"); setForm(EMPTY_FORM); setError(""); setSubmittedOrderUuid(""); }, 300);
  };

  const bodyProps = {
    step,
    setStep,
    items,
    total,
    itemCount,
    form,
    set,
    error,
    submitting,
    handleSubmit,
    handleClose,
    user,
    isAuthenticated,
    isAdmin,
    onRequestQuote: handleRequestQuote,
    submittedOrderUuid,
  };

  if (isAdmin) {
    return null;
  }

  return (
    <>
      {/* Mobile — bottom sheet, swipe down to dismiss */}
      <MobileSheet
        open={drawerOpen}
        onClose={handleClose}
        side="bottom"
        className="lg:hidden"
        panelClassName="theme-panel-strong border-t border-line"
      >
        <CartDrawerBody {...bodyProps} />
      </MobileSheet>

      {/* Desktop — right panel with spring enter */}
      <AnimatePresence>
        {drawerOpen && (
          <div className="hidden lg:block">
            <motion.button
              type="button"
              aria-label="Close cart"
              className="fixed inset-0 bg-black/30 z-40 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={handleClose}
            />
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={springSheet}
              className="fixed right-0 top-0 h-full w-full max-w-sm z-50 flex flex-col theme-panel-strong border-l border-line shadow-2xl"
            >
              <CartDrawerBody {...bodyProps} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}