import { useEffect, useRef, useState } from "react";
import { Loader2, Send, X, EllipsisVertical, RotateCcw } from "lucide-react";
import { sendChatMessage } from "@/api/chat";
import ChatProductCards from "./ChatProductCards";

function formatMeta(meta) {
  if (!meta || Object.keys(meta).length === 0) return null;
  const parts = [];
  if (meta.query_type) parts.push(meta.query_type);
  if (meta.blocked) parts.push("blocked");
  if (meta.needs_clarification) parts.push("clarification");
  if (meta.retrieved_count) parts.push(`retrieved ${meta.retrieved_count}`);
  return parts.length ? parts.join(" · ") : null;
}

function apiHistory(messages) {
  return messages.map(({ role, content }) => ({ role, content }));
}

function PanelContent({
  history,
  loading,
  error,
  metaLabel,
  input,
  setInput,
  handleSubmit,
  handleClear,
  onClose,
  menuOpen,
  setMenuOpen,
  menuRef,
  inputRef,
  bottomRef,
}) {
  return (
    <>
      <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line bg-surface shrink-0">
        <div className="min-w-0">
          <p className="font-display text-lg leading-tight text-ink">Aqua</p>
          <p className="text-xs text-muted truncate">The Rangoli bathroom advisor</p>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Chat options"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="touch-target p-2 text-muted hover:text-ink hover:bg-canvas rounded transition ui-press focus-ring"
            >
              <EllipsisVertical className="w-4 h-4" strokeWidth={1.8} />
            </button>
            {menuOpen && (
              <div role="menu" className="overflow-menu elevation-popover right-0 min-w-[10rem]">
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleClear}
                  className="overflow-menu-item"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={1.8} />
                  Clear conversation
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="touch-target p-2 text-muted hover:text-ink hover:bg-canvas rounded transition ui-press focus-ring"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-3 space-y-3 bg-canvas">
        {history.length === 0 && !loading && (
          <div className="mobile-empty-state min-h-[40dvh] lg:min-h-0 lg:block lg:text-left">
            <p className="mobile-body text-muted mb-2 max-w-sm mx-auto lg:mx-0">
              Hi — I can help you pick basins, taps, showers, and more from our catalogue.
            </p>
            <p className="mobile-body-sm text-muted-light max-w-sm mx-auto lg:mx-0">
              Try: &ldquo;wall mount basin tap for a small bathroom&rdquo;
            </p>
          </div>
        )}

        {history.map((msg, i) => (
          <div key={`${msg.role}-${i}`}>
            <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[88%] px-3 py-2 mobile-body-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === "user"
                    ? "bg-ink text-white"
                    : "bg-surface border border-line text-ink"
                }`}
              >
                {msg.content}
              </div>
            </div>
            {msg.role === "assistant" && msg.products?.length > 0 && (
              <div className="flex justify-start">
                <ChatProductCards products={msg.products} />
              </div>
            )}
          </div>
        ))}

        {loading && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 px-3 py-2 mobile-body-sm text-muted bg-surface border border-line">
              <Loader2 className="w-4 h-4 animate-spin" />
              Thinking…
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {error && (
        <p className="status-error mx-3 mb-2 shrink-0" role="alert">
          {error}
        </p>
      )}

      {metaLabel && import.meta.env.DEV && (
        <p className="px-4 py-1 text-[10px] text-muted-light border-t border-line bg-surface shrink-0">
          {metaLabel}
        </p>
      )}

      <form onSubmit={handleSubmit} className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-surface shrink-0">
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
            rows={2}
            placeholder="Ask about products…"
            disabled={loading}
            className="flex-1 resize-none mobile-body-sm px-3 py-2 border border-line bg-canvas text-ink placeholder:text-muted-light focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/35 disabled:opacity-60 min-h-[44px]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="self-end shrink-0 touch-target w-11 h-11 bg-ink text-white flex items-center justify-center hover:bg-ink/90 disabled:opacity-40 disabled:pointer-events-none transition ui-press focus-ring"
          >
            <Send className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>
      </form>
    </>
  );
}

export default function ChatPanel({ open, onClose }) {
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastMeta, setLastMeta] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    } else {
      setMenuOpen(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, loading, open]);

  useEffect(() => {
    if (!menuOpen) return;
    const onDoc = (e) => {
      if (!menuRef.current?.contains(e.target)) setMenuOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const handleClear = () => {
    setHistory([]);
    setInput("");
    setError("");
    setLastMeta(null);
    setMenuOpen(false);
    inputRef.current?.focus();
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setError("");
    setInput("");
    setLoading(true);

    const prior = history;
    setHistory([...prior, { role: "user", content: text }]);

    try {
      const result = await sendChatMessage(text, apiHistory(prior));
      setHistory([
        ...prior,
        { role: "user", content: text },
        {
          role: "assistant",
          content: result.reply,
          products: result.products ?? [],
        },
      ]);
      setLastMeta(result.meta ?? null);
    } catch (err) {
      setError(err.message || "Could not reach Aqua. Is aqua-service running?");
      setHistory(prior);
      setInput(text);
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  const metaLabel = formatMeta(lastMeta);
  const shared = {
    history,
    loading,
    error,
    metaLabel,
    input,
    setInput,
    handleSubmit,
    handleClear,
    onClose,
    menuOpen,
    setMenuOpen,
    menuRef,
    inputRef,
    bottomRef,
  };

  return (
    <>
      <div
        role="dialog"
        aria-label="Aqua bathroom advisor chat"
        className="hidden lg:flex fixed bottom-24 right-6 z-50 w-96 h-[min(70vh,32rem)] bg-canvas border border-line elevation-popover flex-col"
      >
        <PanelContent {...shared} />
      </div>

      <div
        role="dialog"
        aria-label="Aqua bathroom advisor chat"
        className="lg:hidden fixed inset-0 z-[70] bg-canvas flex flex-col"
      >
        <PanelContent {...shared} />
      </div>
    </>
  );
}
