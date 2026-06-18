import { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw, Send, X } from "lucide-react";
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

/** Strip UI-only fields before sending history to the API. */
function apiHistory(messages) {
  return messages.map(({ role, content }) => ({ role, content }));
}

export default function ChatPanel({ open, onClose }) {
  const [history, setHistory] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastMeta, setLastMeta] = useState(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (open) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, loading, open]);

  const handleClear = () => {
    setHistory([]);
    setInput("");
    setError("");
    setLastMeta(null);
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
    const pending = [...prior, { role: "user", content: text }];
    setHistory(pending);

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

  return (
    <div
      role="dialog"
      aria-label="Aqua bathroom advisor chat"
      className="fixed bottom-20 right-4 sm:bottom-24 sm:right-6 z-50 w-[min(100vw-2rem,24rem)] sm:w-96 h-[min(70vh,32rem)] bg-canvas border border-line shadow-2xl flex flex-col"
    >
      <header className="flex items-center justify-between gap-2 px-4 py-3 border-b border-line bg-surface">
        <div className="min-w-0">
          <p className="font-display text-lg leading-tight text-ink">Aqua</p>
          <p className="text-xs text-muted truncate">The Rangoli bathroom advisor</p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear conversation"
            className="p-2 text-muted hover:text-ink hover:bg-surface rounded transition"
            title="Clear chat"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close chat"
            className="p-2 text-muted hover:text-ink hover:bg-surface rounded transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 bg-canvas">
        {history.length === 0 && !loading && (
          <div className="text-sm text-muted leading-relaxed pt-2">
            <p className="mb-2">Hi — I can help you pick basins, taps, showers, and more from our catalogue.</p>
            <p className="text-xs text-muted-light">Try: &ldquo;wall mount basin tap for a small bathroom&rdquo;</p>
          </div>
        )}

        {history.map((msg, i) => (
          <div key={`${msg.role}-${i}`}>
            <div
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[88%] px-3 py-2 text-sm leading-relaxed whitespace-pre-wrap ${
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
            <div className="inline-flex items-center gap-2 px-3 py-2 text-sm text-muted bg-surface border border-line">
              <Loader2 className="w-4 h-4 animate-spin" />
              Thinking…
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {error && (
        <p className="px-4 py-2 text-xs text-red-700 bg-red-50 border-t border-red-100" role="alert">
          {error}
        </p>
      )}

      {metaLabel && import.meta.env.DEV && (
        <p className="px-4 py-1 text-[10px] text-muted-light border-t border-line bg-surface">
          {metaLabel}
        </p>
      )}

      <form onSubmit={handleSubmit} className="border-t border-line p-3 bg-surface">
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
            className="flex-1 resize-none text-sm px-3 py-2 border border-line bg-canvas text-ink placeholder:text-muted-light focus:outline-none focus:border-brand disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="self-end shrink-0 w-10 h-10 bg-ink text-white flex items-center justify-center hover:bg-gray-800 disabled:opacity-40 disabled:pointer-events-none transition"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
}
