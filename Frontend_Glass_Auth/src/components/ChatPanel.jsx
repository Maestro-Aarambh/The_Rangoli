import { useEffect } from "react";
import { Loader2, Send, X, EllipsisVertical, RotateCcw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import ChatProductCards from "./ChatProductCards";
import ChatOrderCards from "./ChatOrderCards";
import ChatAboutProductWidget from "./ChatAboutProductWidget";
import SelectedProductChip from "./SelectedProductChip";
import MobileSheet from "@/components/mobile/MobileSheet";
import useChatSession from "@/hooks/useChatSession";
import { shouldShowAssistantText, shouldShowProductCards, shouldShowOrderCards, visibleAssistantContent, visibleUserContent, shouldRenderCardsFirst } from "@/lib/chatHistory";
import { handleChatInputKeyDown } from "@/lib/chatScroll";
import { Link } from "react-router-dom";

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
  selectedProduct,
}) {
  return (
    <>
      <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line bg-surface shrink-0">
        <div className="min-w-0">
          <p className="font-display text-lg leading-tight text-ink">Rangoli AI</p>
          <p className="text-xs text-muted truncate">The Rangoli advisor</p>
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

      <div className="shrink-0 px-4 pt-2 bg-canvas border-b border-line/40 empty:hidden">
        <SelectedProductChip />
      </div>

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
          const showOrders = shouldShowOrderCards(msg);
          const cardsFirst = shouldRenderCardsFirst(msg);
          const assistantText =
            msg.role === "assistant"
              ? visibleAssistantContent(msg.content)
              : visibleUserContent(msg.content);

          const cardsBlock = showCards && (
            <div className="flex justify-start">
              <ChatProductCards products={msg.products} />
            </div>
          );

          const ordersBlock = showOrders && (
            <div className="flex justify-start">
              <ChatOrderCards orders={msg.orders} />
            </div>
          );

          const textBlock = showText && (assistantText || msg.streaming) && (
            <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "user" ? (
                <div className="max-w-[88%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap bg-ink text-white">
                  {assistantText}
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
                      a: ({ href, children }) => {
                        if (href?.startsWith("/")) {
                          return (
                            <Link to={href} className="text-brand underline underline-offset-2 hover:text-ink">
                              {children}
                            </Link>
                          );
                        }
                        return (
                          <a
                            href={href}
                            className="text-brand underline underline-offset-2 hover:text-ink"
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            {children}
                          </a>
                        );
                      },
                    }}
                  >
                    {assistantText}
                  </ReactMarkdown>
                </div>
              )}
            </div>
          );

          const aboutBlock = msg.role === "user" && msg.aboutProduct && (
            <ChatAboutProductWidget product={msg.aboutProduct} />
          );

          return (
          <div key={`${msg.role}-${i}`} className="space-y-1.5">
            {cardsFirst && cardsBlock}
            {aboutBlock}
            {textBlock}
            {ordersBlock}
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
        className="p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-canvas shrink-0"
      >
        <div className="flex items-end gap-1 border border-line bg-surface focus-within:ring-2 focus-within:ring-brand/35 transition-shadow">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) =>
              handleChatInputKeyDown(e, { messagesRef, onSubmit: handleSubmit })
            }
            rows={2}
            placeholder={
              selectedProduct?.name
                ? `Ask about ${selectedProduct.name}…`
                : selectedProduct?.sku
                  ? `Ask about ${selectedProduct.sku}…`
                  : "Ask about products…"
            }
            disabled={loading}
            className="flex-1 resize-none border-0 bg-transparent text-sm px-3 py-2 text-ink placeholder:text-muted-light focus:outline-none focus:ring-0 disabled:opacity-60 min-h-[44px] overflow-y-hidden"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="shrink-0 m-1.5 w-9 h-9 bg-ink text-white flex items-center justify-center hover:bg-ink/90 disabled:opacity-40 disabled:pointer-events-none transition ui-press"
          >
            <Send className="w-4 h-4" strokeWidth={1.8} />
          </button>
        </div>
      </form>
    </>
  );
}

export default function ChatPanel({ open, onClose }) {
  const session = useChatSession({ active: open });
  const { lastMeta, ...shared } = session;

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
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const metaLabel = formatMeta(lastMeta);
  const panelProps = {
    ...shared,
    metaLabel,
    onClose,
  };

  return (
    <>
      {open && (
        <div className="hidden lg:block fixed inset-0 z-40">
          <button
            type="button"
            aria-label="Close chat"
            className="absolute inset-0 bg-ink/25 backdrop-blur-[1px] cursor-default"
            onClick={onClose}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Rangoli AI advisor chat"
            className="fixed bottom-24 right-6 z-50 w-[min(24rem,calc(100vw-3rem))] h-[min(70vh,32rem)] overflow-hidden bg-canvas border border-line elevation-popover flex flex-col theme-panel"
            onMouseDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
          >
            <PanelContent {...panelProps} />
          </div>
        </div>
      )}

      <MobileSheet
        open={open}
        onClose={onClose}
        side="bottom"
        fullScreen={false}
        showHandle
        panelClassName="bg-canvas theme-panel min-h-[min(70dvh,32rem)] max-h-[92dvh]"
      >
        <PanelContent {...panelProps} />
      </MobileSheet>
    </>
  );
}
