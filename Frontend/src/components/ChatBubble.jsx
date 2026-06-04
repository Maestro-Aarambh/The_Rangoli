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
      className="fixed bottom-6 right-6 z-50 w-12 h-12 rounded-none bg-black text-white shadow-lg hover:bg-gray-800 transition flex items-center justify-center"
    >
      <MessageSquare className="w-5 h-5" strokeWidth={1.8} />

      {/* Online indicator dot */}
      <span
        aria-hidden="true"
        className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-700"
      />
    </button>
  );
}

export default ChatBubble;