import { useEffect, useRef, useState } from "react";
import { sendChatMessage } from "@/api/chat";
import { useChat } from "@/context/ChatContext";

function apiHistory(messages) {
  return messages.map(({ role, content }) => ({ role, content }));
}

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
    container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
  }, [history, loading, active]);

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
          content: result.reply,
          products: result.products ?? [],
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
