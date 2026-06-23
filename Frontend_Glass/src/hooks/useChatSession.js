import { useEffect, useRef, useState } from "react";
import { sendChatMessage } from "@/api/chat";
import { useChat } from "@/context/ChatContext";
import { apiHistory, assistantMessageFromApi } from "@/lib/chatHistory";
import { scrollMessagesToBottom } from "@/lib/chatScroll";

export default function useChatSession({ active = true } = {}) {
  const {
    history,
    setHistory,
    sessionProfile,
    setSessionProfile,
    clearConversation,
  } = useChat();

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const messagesRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (active) inputRef.current?.focus();
    else setMenuOpen(false);
  }, [active]);

  useEffect(() => {
    const container = messagesRef.current;
    if (!container || !active) return;
    scrollMessagesToBottom(container, "smooth");
  }, [history, loading, active]);

  // Trap Page Up/Down while focus is inside the Aqua chat panel
  useEffect(() => {
    if (!active) return;
    const onKey = (e) => {
      if (!["PageUp", "PageDown", "Home", "End"].includes(e.key)) return;
      const container = messagesRef.current;
      const chatRoot = container?.closest(
        '[aria-label="Aqua chat"], [aria-label="Aqua bathroom advisor chat"]'
      );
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
  }, [active]);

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
    clearConversation();
    setInput("");
    setError("");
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
    inputRef.current?.focus({ preventScroll: true });

    const prior = history;
    setHistory([...prior, { role: "user", content: text }]);

    try {
      const result = await sendChatMessage(text, apiHistory(prior), sessionProfile);
      setHistory([
        ...prior,
        { role: "user", content: text },
        {
          role: "assistant",
          ...assistantMessageFromApi(result),
        },
      ]);
      setSessionProfile(result.session_profile ?? {});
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

  return {
    history,
    input,
    setInput,
    loading,
    error,
    menuOpen,
    setMenuOpen,
    messagesRef,
    bottomRef,
    inputRef,
    menuRef,
    handleClear,
    handleSubmit,
  };
}
