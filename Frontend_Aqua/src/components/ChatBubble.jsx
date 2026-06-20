import { MessageSquare } from "lucide-react";
import { useMobileShell } from "@/context/MobileShellContext";

/** Desktop-only floating chat trigger — mobile uses bottom nav "Aqua". */
function ChatBubble() {
  const { openChat } = useMobileShell();

  return (
    <button
      onClick={openChat}
      aria-label="Open Aqua chat"
      className="mobile-chat-fab fixed bottom-6 right-6 z-40 w-12 h-12 bg-ink text-white elevation-card hover:bg-ink/90 transition flex items-center justify-center ui-press focus-ring touch-target"
    >
      <MessageSquare className="w-5 h-5" strokeWidth={1.8} />
    </button>
  );
}

export default ChatBubble;
