import { useEffect, useRef, useState } from "react";
import { Loader2, Send, X, EllipsisVertical, RotateCcw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import { sendChatMessage } from "@/api/chat";
import ChatProductCards from "./ChatProductCards";
import MobileSheet from "@/components/mobile/MobileSheet";
import { useCart } from "@/context/CartContext";
import { apiHistory, assistantMessageFromApi, shouldShowAssistantText, shouldShowProductCards, visibleAssistantContent, shouldRenderCardsFirst } from "@/lib/chatHistory";
import { handleChatInputKeyDown, scrollMessagesToBottom } from "@/lib/chatScroll";

function formatMeta(meta) {
  if (!meta || Object.keys(meta).length === 0) return null;
  const parts = [];
  if (meta.query_type) parts.push(meta.query_type);
  if (meta.blocked) parts.push("blocked");
  if (meta.needs_clarification) parts.push("clarification");
  if (meta.retrieved_count) parts.push(`retrieved ${meta.retrieved_count}`);
  return parts.length ? parts.join(" · ") : null;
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
  messagesRef,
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
              className="p-2 text-muted hover:text-ink hover:bg-canvas transition ui-press"
            >
              <EllipsisVertical className="w-4 h-4" strokeWidth={1.8} />
            </button>
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1 min-w-[10rem] theme-dropdown elevation-popover py-1 z-10"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleClear}
                  className="w-full flex items-center gap-2 px-3 py-2 text-left text-xs text-ink hover:bg-canvas transition"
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
            className="p-2 text-muted hover:text-ink hover:bg-canvas transition ui-press"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>
      </header>

      <div
        ref={messagesRef}
        className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-3 space-y-3 bg-canvas min-h-0"
      >
        {history.length === 0 && !loading && (
          <div className="py-8 text-center lg:text-left">
            <p className="text-body text-muted mb-2 max-w-sm mx-auto lg:mx-0">
              Hi — I can help you pick basins, taps, showers, and more from our catalogue.
            </p>
            <p className="text-caption text-muted-light max-w-sm mx-auto lg:mx-0">
              Try: &ldquo;wall mount basin tap for a small bathroom&rdquo;
            </p>
          </div>
        )}

        {history.map((msg, i) => {
          const showText = shouldShowAssistantText(msg);
          const showCards = shouldShowProductCards(msg);
          const cardsFirst = shouldRenderCardsFirst(msg);
          const assistantText =
            msg.role === "assistant" ? visibleAssistantContent(msg.content) : msg.content;

          const cardsBlock = showCards && (
            <div className="flex justify-start">
              <ChatProductCards products={msg.products} />
            </div>
          );

          const textBlock = showText && assistantText && (
            <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "user" ? (
                <div className="max-w-[88%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap bg-ink text-white">
                  {msg.content}
                </div>
              ) : (
                <div className="max-w-[88%] px-3 py-2 text-sm leading-relaxed bg-surface border border-line text-ink theme-panel">
                  <ReactMarkdown
                    components={{
                      p:      ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                      ul:     ({ children }) => <ul className="mb-2 pl-4 space-y-0.5 list-disc">{children}</ul>,
                      ol:     ({ children }) => <ol className="mb-2 pl-4 space-y-0.5 list-decimal">{children}</ol>,
                      li:     ({ children }) => <li className="leading-snug">{children}</li>,
                      strong: ({ children }) => <strong className="font-semibold text-ink">{children}</strong>,
                      em:     ({ children }) => <em className="italic">{children}</em>,
                      h3:     ({ children }) => <p className="font-semibold mb-1">{children}</p>,
                      h4:     ({ children }) => <p className="font-semibold mb-1">{children}</p>,
                      code:   ({ children }) => <span className="font-mono text-xs">{children}</span>,
                    }}
                  >
                    {assistantText}
                  </ReactMarkdown>
                </div>
              )}
            </div>
          );

          return (
          <div key={`${msg.role}-${i}`}>
            {cardsFirst && cardsBlock}
            {textBlock}
            {!cardsFirst && cardsBlock}
          </div>
          );
        })}

        {loading && (
          <div className="flex justify-start">
            <div className="inline-flex items-center gap-2 px-3 py-2 text-sm text-muted bg-surface border border-line theme-panel">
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

      <form
        onSubmit={handleSubmit}
        className="border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-surface shrink-0"
      >
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) =>
              handleChatInputKeyDown(e, { messagesRef, onSubmit: handleSubmit })
            }
            rows={2}
            placeholder="Ask about products…"
            disabled={loading}
            className="flex-1 resize-none text-sm px-3 py-2 border border-line bg-canvas text-ink placeholder:text-muted-light focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/35 disabled:opacity-60 min-h-[44px]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="self-end shrink-0 w-11 h-11 bg-ink text-white flex items-center justify-center hover:bg-ink/90 disabled:opacity-40 disabled:pointer-events-none transition ui-press"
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
  const messagesRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const { addItem, getQty } = useCart();

  useEffect(() => {
    if (open) inputRef.current?.focus();
    else setMenuOpen(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const mq = window.matchMedia("(min-width: 1024px)");
    if (!mq.matches) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const container = messagesRef.current;
    if (container) scrollMessagesToBottom(container, "smooth");
  }, [history, loading, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (!["PageUp", "PageDown", "Home", "End"].includes(e.key)) return;
      const container = messagesRef.current;
      const chatRoot = container?.closest('[aria-label="Aqua bathroom advisor chat"]');
      if (!chatRoot || !container) return;
      const focused = document.activeElement;
      if (!chatRoot.contains(focused) && !chatRoot.contains(e.target)) return;

      e.preventDefault();
      e.stopPropagation();

      if (e.key === "Home") {
        container.scrollTop = 0;
      } else if (e.key === "End") {
        scrollMessagesToBottom(container, "smooth");
      } else {
        const delta =
          e.key === "PageUp"
            ? -container.clientHeight * 0.85
            : container.clientHeight * 0.85;
        container.scrollBy({ top: delta, behavior: "smooth" });
      }
    };
    document.addEventListener("keydown", onKey, { capture: true });
    return () => document.removeEventListener("keydown", onKey, { capture: true });
  }, [open]);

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

      if (result.action?.type === "ADD_TO_CART" && result.action?.product) {
        const sku = result.action.product.sku || result.action.product.productCode;
        const alreadyInCart = getQty(sku) > 0;
        addItem(result.action.product, { openDrawer: !alreadyInCart });
      }

      setHistory([
        ...prior,
        { role: "user", content: text },
        {
          role: "assistant",
          ...assistantMessageFromApi(result),
        },
      ]);
      setLastMeta(result.meta ?? null);
    } catch (err) {
      setError(
        err.message ||
          "Could not reach Aqua. Start aqua-service: cd aqua-service && python main.py"
      );
      setHistory(prior);
      setInput(text);
    } finally {
      setLoading(false);
    }
  };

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
    messagesRef,
  };

  return (
    <>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Aqua bathroom advisor chat"
          className="hidden lg:flex fixed bottom-24 right-6 z-50 w-[min(24rem,calc(100vw-3rem))] h-[min(70vh,32rem)] overflow-hidden bg-canvas border border-line elevation-popover flex-col theme-panel"
        >
          <PanelContent {...shared} />
        </div>
      )}

      <MobileSheet
        open={open}
        onClose={onClose}
        side="bottom"
        fullScreen
        showHandle
        panelClassName="bg-canvas theme-panel"
      >
        <PanelContent {...shared} />
      </MobileSheet>
    </>
  );
}
