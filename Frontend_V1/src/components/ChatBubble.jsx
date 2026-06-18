import { MessageSquare } from "lucide-react";

function ChatBubble() {
  const handleClick = () => {
    console.log("[ChatBubble] chat button clicked");
    // TODO: open chat widget or modal
  };

  return (
    <button
      onClick={handleClick}
      aria-label="Open chat support"
      className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-40 w-11 h-11 sm:w-12 sm:h-12 rounded-none bg-ink text-white shadow-lg hover:bg-gray-800 transition flex items-center justify-center"
    >
      <MessageSquare className="w-5 h-5" strokeWidth={1.8} />

      {/* Online indicator dot */}
      <span
        aria-hidden="true"
        className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-brand"
      />
    </button>
  );
}

export default ChatBubble;