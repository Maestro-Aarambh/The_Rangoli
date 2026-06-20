import { createContext, useCallback, useContext, useMemo, useState } from "react";

const MobileShellContext = createContext(null);

export function MobileShellProvider({ children }) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const openSearch = useCallback(() => setSearchOpen(true), []);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const openChat = useCallback(() => setChatOpen(true), []);
  const closeChat = useCallback(() => setChatOpen(false), []);
  const toggleChat = useCallback(() => setChatOpen((v) => !v), []);

  const value = useMemo(
    () => ({
      searchOpen,
      chatOpen,
      openSearch,
      closeSearch,
      openChat,
      closeChat,
      toggleChat,
      setChatOpen,
    }),
    [searchOpen, chatOpen, openSearch, closeSearch, openChat, closeChat, toggleChat]
  );

  return (
    <MobileShellContext.Provider value={value}>
      {children}
    </MobileShellContext.Provider>
  );
}

export function useMobileShell() {
  const ctx = useContext(MobileShellContext);
  if (!ctx) {
    throw new Error("useMobileShell must be used within MobileShellProvider");
  }
  return ctx;
}
