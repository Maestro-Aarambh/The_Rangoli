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
}) {
  const isEmbedded = variant === "embedded";

  return (
    <div className="flex flex-col h-full min-h-0 overflow-hidden">
      <header
        className={[
          "relative z-30 flex items-center justify-between gap-2 px-4 py-3 border-b border-line bg-surface shrink-0 overflow-visible",
          isEmbedded ? "rounded-t-xl" : "",
        ].join(" ")}
      >
        <div className="min-w-0">
          <p className="font-display text-lg leading-tight text-ink">Aqua</p>
          <p className="text-xs text-muted truncate">The Rangoli bathroom advisor</p>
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
              className="p-2 text-muted hover:text-ink hover:bg-canvas transition ui-press"
            >
              <X className="w-4 h-4" strokeWidth={1.8} />
            </button>
          )}
        </div>
      </header>

      <div
        ref={messagesRef}
        className="flex-1 overflow-y-auto overflow-x-hidden overscroll-contain px-4 py-3 space-y-3 bg-canvas min-h-0"
      >
        {history.length === 0 && !loading && (
          <div className={`py-8 ${isEmbedded ? "text-left" : "text-center lg:text-left"}`}>
            <p className="text-body text-muted mb-2 max-w-sm mx-auto lg:mx-0">
              Hi — I can help you pick basins, taps, showers, and more from our catalogue.
            </p>
            <p className="text-caption text-muted-light max-w-sm mx-auto lg:mx-0">{emptyHint}</p>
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
              <div
                className={
                  msg.role === "user"
                    ? "max-w-[88%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap bg-ink text-white"
                    : "max-w-[88%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap bg-surface border border-line text-ink theme-panel"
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

      {error && (
        <p className="status-error mx-3 mb-2 shrink-0" role="alert">
          {error}
        </p>
      )}

      <form
        onSubmit={handleSubmit}
        className={[
          "border-t border-line p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] bg-surface shrink-0",
          isEmbedded ? "rounded-b-xl" : "",
        ].join(" ")}
      >
        <div className="flex gap-2">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) =>
              handleChatInputKeyDown(e, { messagesRef, onSubmit: handleSubmit })
            }
            rows={isEmbedded ? 3 : 2}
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
    </div>
  );
}
