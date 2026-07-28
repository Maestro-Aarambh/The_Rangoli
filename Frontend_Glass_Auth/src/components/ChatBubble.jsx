import { MessageSquare } from "lucide-react";
import { useLocation } from "react-router-dom";
import { useChat } from "@/context/ChatContext";
import { prefetchChatPanel } from "@/lib/prefetchRoute";

function ChatBubble() {
  const { pathname } = useLocation();
  const { openChat, chatOpen } = useChat();

  if (pathname === "/aqua" || chatOpen) return null;

  return (
    <button
      type="button"
      onClick={openChat}
      onMouseEnter={prefetchChatPanel}
      onFocus={prefetchChatPanel}
      onTouchStart={prefetchChatPanel}
      aria-label="Open Rangoli AI chat advisor"
      className="chat-bubble-fab ui-press"
    >
      <MessageSquare className="w-5 h-5" strokeWidth={1.8} />
      <span aria-hidden="true" className="chat-bubble-fab-badge" />
    </button>
  );
}

export default ChatBubble;
