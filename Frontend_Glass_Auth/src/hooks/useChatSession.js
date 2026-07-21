import { useEffect, useRef, useState } from "react";
import { sendChatMessage } from "@/api/chat";
import { useAuth } from "@/context/AuthContext";
import { useCart } from "@/context/CartContext";
import { useChat } from "@/context/ChatContext";
import { apiHistory, assistantMessageFromApi } from "@/lib/chatHistory";
import { handleOrderSupportTurn } from "@/lib/chatOrderSupport";
import { prefixMessageWithSelectedProduct } from "@/lib/chatProductSelection";
import { autosizeChatTextarea, scrollMessagesToBottom } from "@/lib/chatScroll";

export default function useChatSession({ active = true } = {}) {
  const {
    history,
    setHistory,
    sessionProfile,
    setSessionProfile,
    clearConversation,
    selectedProduct,
    clearSelectedProduct,
  } = useChat();
  const { addItem, getQty, openCart } = useCart();
  const { isAuthenticated, isAdmin } = useAuth();

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastMeta, setLastMeta] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const messagesRef = useRef(null);
  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const wasLoadingRef = useRef(false);

  useEffect(() => {
    if (active) inputRef.current?.focus();
    else setMenuOpen(false);
  }, [active]);

  /** Re-focus composer when a reply finishes (textarea is disabled while loading). */
  useEffect(() => {
    const wasLoading = wasLoadingRef.current;
    wasLoadingRef.current = loading;
    if (wasLoading && !loading && active) {
      requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
      });
    }
  }, [loading, active]);

  useEffect(() => {
    const container = messagesRef.current;
    if (!container || !active) return;
    scrollMessagesToBottom(container, "smooth");
  }, [history, loading, active]);

  useEffect(() => {
    if (!active) return;
    autosizeChatTextarea(inputRef.current, { minRows: 2, maxRows: 8 });
  }, [input, active]);

  // Trap Page Up/Down while focus is inside the Rangoli AI chat panel
  useEffect(() => {
    if (!active) return;
    const onKey = (e) => {
      if (!["PageUp", "PageDown", "Home", "End"].includes(e.key)) return;
      const container = messagesRef.current;
      const chatRoot = container?.closest(
        '[aria-label="Rangoli AI chat"], [aria-label="Rangoli AI advisor chat"]'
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
    setLastMeta(null);
    setMenuOpen(false);
    inputRef.current?.focus();
  };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    const typed = input.trim();
    if (!typed || loading) return;

    const text = prefixMessageWithSelectedProduct(typed, selectedProduct);

    setError("");
    setInput("");
    setLoading(true);
    inputRef.current?.focus({ preventScroll: true });

    const prior = history;
    // Show what the user typed; keep apiContent for Aqua SKU grounding.
    // Snapshot selected product so the chat shows a clear "about this" chip.
    const aboutProduct = selectedProduct?.sku
      ? {
          sku: selectedProduct.sku,
          name: selectedProduct.name || "",
          brand: selectedProduct.brand || "",
          finish: selectedProduct.finish || "",
          image: selectedProduct.image || "",
          price: selectedProduct.price ?? selectedProduct.effectivePrice ?? null,
          listPrice: selectedProduct.listPrice ?? null,
          effectivePrice:
            selectedProduct.effectivePrice ?? selectedProduct.price ?? null,
          hasDiscount: Boolean(selectedProduct.hasDiscount),
        }
      : null;
    const userMsg = {
      role: "user",
      content: typed,
      ...(text !== typed ? { apiContent: text } : {}),
      ...(aboutProduct ? { aboutProduct } : {}),
    };
    setHistory([...prior, userMsg]);
    // One-shot selection: don't keep grounding the next turn.
    if (selectedProduct?.sku) clearSelectedProduct();

    try {
      // Order support: only the signed-in customer's own orders (account APIs).
      // Forbidden / private lookups are refused here and never hit Aqua or the DB list.
      const orderTurn = await handleOrderSupportTurn({
        query: typed,
        isAuthenticated,
        isAdmin,
      });
      if (orderTurn.handled) {
        setHistory([
          ...prior,
          userMsg,
          {
            role: "assistant",
            content: orderTurn.reply || "",
            products: [],
            orders: orderTurn.orders || [],
            orderSupport: true,
            needLogin: Boolean(orderTurn.needLogin),
            queryType: "knowledge",
          },
        ]);
        setLastMeta(orderTurn.meta ?? { order_support: true });
        return;
      }

      const result = await sendChatMessage(text, apiHistory(prior), sessionProfile);
      if (result.action?.type === "OPEN_CART") {
        openCart();
      }
      if (result.action?.type === "ADD_TO_CART" && result.action?.product) {
        const sku = result.action.product.sku || result.action.product.productCode;
        const alreadyInCart = getQty(sku) > 0;
        addItem(result.action.product, { openDrawer: !alreadyInCart });
      }

      setHistory([
        ...prior,
        userMsg,
        {
          role: "assistant",
          ...assistantMessageFromApi(result),
        },
      ]);
      setSessionProfile(result.session_profile ?? {});
      setLastMeta(result.meta ?? null);
    } catch (err) {
      setError(
        err.message ||
          "Could not reach Rangoli AI. Start aqua-service: cd aqua-service && python main.py"
      );
      setHistory(prior);
      setInput(typed);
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
    lastMeta,
    menuOpen,
    setMenuOpen,
    messagesRef,
    bottomRef,
    inputRef,
    menuRef,
    handleClear,
    handleSubmit,
    selectedProduct,
  };
}
