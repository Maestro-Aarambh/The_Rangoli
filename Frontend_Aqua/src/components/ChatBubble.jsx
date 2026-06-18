import { useState } from "react";
import { MessageSquare } from "lucide-react";
import ChatPanel from "./ChatPanel";

function ChatBubble() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <ChatPanel open={open} onClose={() => setOpen(false)} />

      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Close chat" : "Open Aqua chat"}
        aria-expanded={open}
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 w-11 h-11 sm:w-12 sm:h-12 rounded-none bg-ink text-white shadow-lg hover:bg-gray-800 transition flex items-center justify-center"
      >
        <MessageSquare className="w-5 h-5" strokeWidth={1.8} />

        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand"
        />
      </button>
    </>
  );
}

export default ChatBubble;
