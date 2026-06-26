import { Loader2, Send, X, EllipsisVertical, RotateCcw } from "lucide-react";
import ChatProductCards from "./ChatProductCards";
import { shouldShowAssistantText, shouldShowProductCards, visibleAssistantContent, shouldRenderCardsFirst } from "@/lib/chatHistory";
import { handleChatInputKeyDown } from "@/lib/chatScroll";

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

  return (
    <div
      className="flex flex-col h-full min-h-0 overflow-hidden"
      aria-label={isPage ? "Aqua chat" : undefined}
    >
      <header
        className={[
          "relative z-30 flex items-center justify-between gap-2 shrink-0 overflow-visible",
          isPage
            ? "px-4 sm:px-6 lg:px-12 py-3 bg-canvas/90 backdrop-blur-sm border-b border-line/80"
            : "px-4 py-3 border-b border-line bg-surface",
          isEmbedded && !isPage ? "rounded-t-xl" : "",
        ].join(" ")}
      >
        <div className="min-w-0 max-w-3xl mx-auto w-full flex items-center justify-between gap-2">
          <div className="min-w-0">
            {isPage ? (
              history.length > 0 ? (
                <>
                  <p className="font-display text-base leading-tight text-ink">Aqua</p>
                  <p className="text-[11px] text-muted truncate">
                    {pageEyebrow ? `${pageEyebrow} · The Rangoli` : "The Rangoli AI advisor"}
                  </p>
                </>
              ) : (
                <span className="sr-only">{pageTitle || "Aqua"}</span>
              )
            ) : (
              <>
                <p className="font-display text-lg leading-tight text-ink">Aqua</p>
                <p className="text-xs text-muted truncate">
                  {pageEyebrow ? `${pageEyebrow} · The Rangoli` : "The Rangoli AI advisor"}
                </p>
              </>
            )}
          </div>
          <div className="flex items-center gap-1 shrink-0">
          {history.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs text-ink border border-line bg-canvas hover:bg-surface hover:border-brand/40 transition ui-press"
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
              className="p-2 text-muted hover:text-ink hover:bg-canvas transition ui-press"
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
        </div>
      </header>

      <div
        ref={messagesRef}
        className={[
          "flex-1 overflow-y-auto overflow-x-hidden overscroll-contain min-h-0",
          isPage ? "bg-canvas" : "bg-canvas px-4 sm:px-6 py-4 space-y-3",
        ].join(" ")}
      >
        <div className={isPage ? "max-w-3xl mx-auto w-full px-4 sm:px-6 py-4 space-y-3" : "contents"}>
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
                  Ask about basins, taps, showers, and toilets — Aqua searches our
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
                  Ask about basins, taps, showers, and toilets — Aqua searches our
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
                      className="text-left text-[13px] px-3 py-2.5 border border-line bg-surface text-muted hover:text-ink hover:border-brand/50 transition theme-panel"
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
          const cardsFirst = shouldRenderCardsFirst(msg);
          const assistantText =
            msg.role === "assistant" ? visibleAssistantContent(msg.content) : msg.content;

          const cardsBlock = showCards && (
            <div className="flex justify-start w-full">
              <ChatProductCards products={msg.products} />
            </div>
          );

          const textBlock = showText && (assistantText || msg.streaming) && (
            <div className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
              <div
                className={
                  msg.role === "user"
                    ? "max-w-[85%] sm:max-w-[75%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap bg-ink text-white"
                    : "max-w-[85%] sm:max-w-[75%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap bg-surface border border-line text-ink theme-panel"
                }
              >
                {assistantText}
              </div>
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
      </div>

      {error && (
        <p className="status-error max-w-3xl mx-auto w-full px-4 sm:px-6 mb-2 shrink-0" role="alert">
          {error}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className={[
          "shrink-0 border-t border-line/80",
          isPage
            ? "bg-canvas/95 backdrop-blur-sm pb-[max(0.5rem,env(safe-area-inset-bottom))]"
            : "bg-surface p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]",
          isEmbedded && !isPage ? "rounded-b-xl" : "",
        ].join(" ")}
      >
        <div className={isPage ? "max-w-3xl mx-auto w-full px-4 sm:px-6 py-3" : ""}>
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) =>
              handleChatInputKeyDown(e, { messagesRef, onSubmit: handleSubmit })
            }
            rows={isPage || isEmbedded ? 2 : 2}
            placeholder="Ask about products…"
            disabled={loading}
            className={[
              "flex-1 resize-none text-sm px-3 py-2.5 border border-line text-ink placeholder:text-muted-light",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/35 disabled:opacity-60 min-h-[44px]",
              isPage ? "bg-surface" : "bg-canvas",
            ].join(" ")}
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
        {isPage && (
          <p className="text-[10px] text-muted-light text-center mt-2.5">
            Showroom Mon–Sat 09:00–20:00 · Shivaji Marg, Lucknow ·{" "}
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
