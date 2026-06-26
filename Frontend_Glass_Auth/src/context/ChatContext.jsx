import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { clearChatState, loadChatState, saveChatState } from "@/lib/chatStorage";

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const [chatOpen, setChatOpen] = useState(false);
  const [{ history, sessionProfile }, setChatState] = useState(() => loadChatState());

  const setHistory = useCallback((next) => {
    setChatState((prev) => ({
      ...prev,
      history: typeof next === "function" ? next(prev.history) : next,
    }));
  }, []);

  const setSessionProfile = useCallback((next) => {
    setChatState((prev) => ({
      ...prev,
      sessionProfile: typeof next === "function" ? next(prev.sessionProfile) : next,
    }));
  }, []);

  useEffect(() => {
    saveChatState({ history, sessionProfile });
  }, [history, sessionProfile]);

  const openChat = useCallback(() => setChatOpen(true), []);
  const closeChat = useCallback(() => setChatOpen(false), []);
  const toggleChat = useCallback(() => setChatOpen((v) => !v), []);

  const clearConversation = useCallback(() => {
    setChatState({ history: [], sessionProfile: {} });
    clearChatState();
  }, []);

  const value = useMemo(
    () => ({
      chatOpen,
      openChat,
      closeChat,
      toggleChat,
      history,
      setHistory,
      sessionProfile,
      setSessionProfile,
      clearConversation,
    }),
    [
      chatOpen,
      openChat,
      closeChat,
      toggleChat,
      history,
      sessionProfile,
      clearConversation,
    ]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used within ChatProvider");
  return ctx;
}
