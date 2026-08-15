import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { clearChatState, loadChatState, saveChatState } from "@/lib/chatStorage";

const ChatContext = createContext(null);

export function ChatProvider({ children }) {
  const [chatOpen, setChatOpen] = useState(false);
  const [{ history, sessionProfile }, setChatState] = useState(() => loadChatState());
  const [selectedProduct, setSelectedProduct] = useState(null);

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

  const selectProduct = useCallback((product) => {
    if (!product?.sku) {
      setSelectedProduct(null);
      return;
    }
    const sku = String(product.sku).trim().toUpperCase();
    setSelectedProduct((prev) => {
      if (prev?.sku && String(prev.sku).toUpperCase() === sku) {
        return null; // tap again to deselect
      }
      return {
        sku,
        name: product.name || "",
        brand: product.brand || "",
        finish: product.finish || product.finish_display || "",
        id: product.id || product._id || null,
        category: product.category || product.source_collection || "",
        image: product.image || product.images?.[0] || "",
        price: product.effectivePrice ?? product.price ?? null,
        listPrice: product.listPrice ?? product.price ?? null,
        effectivePrice: product.effectivePrice ?? product.price ?? null,
        hasDiscount: Boolean(product.hasDiscount),
      };
    });
  }, []);

  const clearSelectedProduct = useCallback(() => setSelectedProduct(null), []);

  const clearConversation = useCallback(() => {
    setChatState({ history: [], sessionProfile: {} });
    setSelectedProduct(null);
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
      selectedProduct,
      selectProduct,
      clearSelectedProduct,
    }),
    [
      chatOpen,
      openChat,
      closeChat,
      toggleChat,
      history,
      setHistory,
      sessionProfile,
      setSessionProfile,
      clearConversation,
      selectedProduct,
      selectProduct,
      clearSelectedProduct,
    ]
  );

  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>;
}

export function useChat() {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error("useChat must be used within ChatProvider");
  return ctx;
}
