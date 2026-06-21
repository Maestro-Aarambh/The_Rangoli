import { createContext, useCallback, useContext, useMemo, useState } from "react";

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const [chatOpen, setChatOpen] = useState(false);
  const [history, setHistory] = useState([]);
  const [sessionProfile, setSessionProfile] = useState({});

  const openChat = useCallback(() => setChatOpen(true), []);
  const closeChat = useCallback(() => setChatOpen(false), []);
  const toggleChat = useCallback(() => setChatOpen((v) => !v), []);

  const clearConversation = useCallback(() => {
    setHistory([]);
    setSessionProfile({});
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
