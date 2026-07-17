import { Loader2, Send, X, EllipsisVertical, RotateCcw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import ChatProductCards from "./ChatProductCards";
import ChatOrderCards from "./ChatOrderCards";
import ChatAboutProductWidget from "./ChatAboutProductWidget";
import SelectedProductChip from "./SelectedProductChip";
import { shouldShowAssistantText, shouldShowProductCards, shouldShowOrderCards, visibleAssistantContent, visibleUserContent, shouldRenderCardsFirst } from "@/lib/chatHistory";
import { handleChatInputKeyDown } from "@/lib/chatScroll";
import { Link } from "react-router-dom";

export default function ChatConversation({
  history,
  loading,
  error,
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
  variant = "overlay",
  emptyHint = "Try: “wall mount basin tap for a small bathroom”",
  starterPrompts = [],
  onSelectPrompt,
  pageTitle,
  pageEyebrow,
}) {
  const isEmbedded = variant === "embedded";
  const isPage = variant === "page";
  const isFullBleed = isPage || isEmbedded;

  const chatControls = (
    <div className="flex items-center gap-1 shrink-0">
      {history.length > 0 && (
        <button
          type="button"
          onClick={handleClear}
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-ink border border-line/40 bg-transparent hover:border-brand/40 transition ui-press"
          aria-label="Clear conversation"
        >
          <RotateCcw className="w-3.5 h-3.5 shrink-0" strokeWidth={1.8} />
          Clear
        </button>
      )}
      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-label="Chat options"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          className="p-2 text-muted hover:text-ink transition ui-press"
        >
          <EllipsisVertical className="w-4 h-4" strokeWidth={1.8} />
        </button>
        {menuOpen && (
          <div
            role="menu"
            className="absolute right-0 top-full mt-1 min-w-[11rem] py-1 z-[100] rounded-md border border-line bg-surface text-ink shadow-lg theme-dropdown elevation-popover"
          >
            <button
              type="button"
              role="menuitem"
              onClick={handleClear}
              className="w-full flex items-center gap-2 px-3 py-2.5 text-left text-sm text-ink bg-surface hover:bg-canvas transition"
            >
              <RotateCcw className="w-4 h-4 shrink-0" strokeWidth={1.8} />
              Clear conversation
            </button>
          </div>
        )}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close chat"
          className="p-2 text-muted hover:text-ink hover:bg-surface-alt transition ui-press"
        >
          <X className="w-4 h-4" strokeWidth={1.8} />
        </button>
      )}
    </div>
  );

  return (
    <div
      className={[
        "flex flex-col h-full min-h-0 overflow-hidden",
        isPage ? "aqua-page bg-canvas" : "",
      ].join(" ")}
      aria-label={isPage ? "Rangoli AI chat" : undefined}
    >
      {!isPage && (
      <header
        className={[
          "relative z-30 flex items-center justify-between gap-2 shrink-0 overflow-visible",
          "px-4 py-3 border-b border-line bg-surface",
          isEmbedded ? "rounded-t-xl" : "",
        ].join(" ")}
      >
        <div className="min-w-0 max-w-3xl mx-auto w-full flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-display text-lg leading-tight text-ink">Rangoli AI</p>
            <p className="text-xs text-muted truncate">
              {pageEyebrow ? `${pageEyebrow} · The Rangoli` : "The Rangoli AI advisor"}
            </p>
          </div>
          {chatControls}
        </div>
      </header>
      )}

      {!isPage && (
        <div className="shrink-0 px-4 sm:px-6 pt-2 bg-canvas border-b border-line/40 empty:hidden">
          <SelectedProductChip />
        </div>
      )}

      <div
        ref={messagesRef}
        className={[
          "flex-1 overflow-y-auto overflow-x-hidden overscroll-contain min-h-0",
          isPage ? "bg-canvas" : "bg-canvas px-4 sm:px-6 py-4 space-y-3",
        ].join(" ")}
      >
        <div className={isPage ? "max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-12 py-4 space-y-3 min-h-full flex flex-col" : "contents"}>
        {isPage && (
          <div
            className={[
              "shrink-0 flex gap-2",
              history.length > 0 ? "items-center justify-between pb-2" : "justify-end -mt-1 mb-1",
            ].join(" ")}
          >
            {history.length > 0 ? (
              <div className="min-w-0">
                <p className="font-display text-base leading-tight text-ink">Rangoli AI</p>
                <p className="text-[11px] text-muted truncate">
                  {pageEyebrow ? `${pageEyebrow} · The Rangoli` : "The Rangoli AI advisor"}
                </p>
              </div>
            ) : (
              <span className="sr-only">{pageTitle || "Rangoli AI"}</span>
            )}
            {chatControls}
          </div>
        )}
        {isPage && (
          <div className="shrink-0 empty:hidden">
            <SelectedProductChip />
          </div>
        )}
        <div className={isPage ? "flex-1 space-y-3" : "contents"}>
        {history.length === 0 && !loading && (
          <div className={`${isPage ? "py-6 sm:py-10" : isEmbedded ? "py-8 sm:py-12" : "py-8"}`}>
            {pageTitle && isPage && (
              <div className="mb-6 sm:mb-8">
                {pageEyebrow && (
                  <p className="text-[10px] uppercase tracking-[0.35em] text-brand mb-2">
                    {pageEyebrow}
                  </p>
                )}
                <h1 className="font-display text-3xl sm:text-4xl font-normal text-ink leading-tight">
                  {pageTitle}
                </h1>
                <p className="text-sm sm:text-[15px] text-muted mt-3 max-w-md leading-relaxed">
                  Ask about basins, taps, showers, and toilets — Rangoli AI searches our
                  catalogue and compares options for you.
                </p>
              </div>
            )}
            {pageTitle && isEmbedded && !isPage && (
              <div className="mb-6 sm:mb-8">
                {pageEyebrow && (
                  <p className="text-[10px] uppercase tracking-[0.35em] text-brand mb-2">
                    {pageEyebrow}
                  </p>
                )}
                <h1 className="font-display text-2xl sm:text-3xl font-normal text-ink leading-tight">
                  {pageTitle}
                </h1>
                <p className="text-sm text-muted mt-2 max-w-md leading-relaxed">
                  Ask about basins, taps, showers, and toilets — Rangoli AI searches our
                  catalogue and compares options for you.
                </p>
              </div>
            )}

            {!pageTitle && (
              <>
                <p className="text-body text-ink font-medium mb-1.5">
                  What are you looking for?
                </p>
                <p className="text-sm text-muted leading-relaxed mb-5 max-w-md">
                  Basins, taps, showers, toilets — ask in plain language.
                </p>
              </>
            )}

            {starterPrompts.length > 0 && onSelectPrompt ? (
              <div>
                <p className="text-[10px] uppercase tracking-[0.25em] text-muted-light mb-2.5">
                  Try asking
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-lg">
                  {starterPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => onSelectPrompt(prompt)}
                      className="aqua-starter-prompt text-left text-[13px] px-3 py-2.5 border border-line/30 text-muted hover:text-ink hover:border-brand/40 transition"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              !pageTitle && <p className="text-caption text-muted-light">{emptyHint}</p>
            )}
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
            <div className="flex justify-start w-full">
              <ChatProductCards products={msg.products} />
            </div>
          );

          const ordersBlock = showOrders && (
            <div className="flex justify-start w-full">
              <ChatOrderCards orders={msg.orders} />
            </div>
          );

          const textBlock = showText && (assistantText || msg.streaming) && (
            <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              {msg.role === "user" ? (
                <div className="max-w-[85%] sm:max-w-[75%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap bg-ink text-white">
                  {assistantText}
                </div>
              ) : (
                <div className="max-w-[85%] sm:max-w-[75%] px-3 py-2 text-sm leading-relaxed bg-surface border border-line text-ink theme-panel">
                  <ReactMarkdown
                    components={{
                      p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                      ul: ({ children }) => (
                        <ul className="mb-2 pl-4 space-y-1 list-disc last:mb-0">{children}</ul>
                      ),
                      ol: ({ children }) => (
                        <ol className="mb-2 pl-4 space-y-1 list-decimal last:mb-0">{children}</ol>
                      ),
                      li: ({ children }) => <li className="leading-snug">{children}</li>,
                      strong: ({ children }) => (
                        <strong className="font-semibold text-ink">{children}</strong>
                      ),
                      em: ({ children }) => <em className="italic">{children}</em>,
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
        </div>
      </div>

      {error && (
        <p className={[
          "status-error shrink-0",
          isPage ? "max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-12 mb-2" : "max-w-3xl mx-auto w-full px-4 sm:px-6 mb-2",
        ].join(" ")} role="alert">
          {error}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className={[
          "shrink-0",
          isPage
            ? "aqua-page-footer pb-[max(0.75rem,env(safe-area-inset-bottom))]"
            : "bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          isEmbedded && !isPage ? "rounded-b-xl" : "",
        ].join(" ")}
      >
        <div className={isPage ? "max-w-3xl mx-auto w-full px-4 sm:px-6 lg:px-12 pt-1" : ""}>
        <div className={[
          "flex items-end gap-1 aqua-composer",
          isPage
            ? "rounded-lg focus-within:ring-2 focus-within:ring-brand/25 transition-shadow"
            : "rounded-md border border-line/40 bg-canvas focus-within:border-line/70 focus-within:ring-2 focus-within:ring-brand/25 transition-shadow",
        ].join(" ")}>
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
            className="flex-1 resize-none border-0 bg-transparent text-sm px-3 py-2.5 text-ink placeholder:text-muted-light focus:outline-none focus:ring-0 disabled:opacity-60 min-h-[44px] overflow-y-hidden"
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
        {isPage && (
          <p className="text-[10px] text-muted-light/80 text-center mt-2">
            Showroom Mon–Sat 10:00–20:00 · Shivaji Marg, Lucknow ·{" "}
            <a href="tel:+917905994709" className="text-muted hover:text-ink no-underline">
              +91 7905994709
            </a>
          </p>
        )}
        </div>
      </form>
    </div>
  );
}
