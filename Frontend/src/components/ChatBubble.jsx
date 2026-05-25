/**
 * src/components/ChatBubble.jsx  — Floating chat / help button
 *
 * Fixed bottom-right widget present on all pages.
 * Clicking it would open a support chat or help dialog (not yet implemented).
 *
 * ── shadcn/ui components used ───────────────────────────────────────────────
 *   <Button> (size="icon")
 *     → Replaces the raw <div> acting as a button.
 *       Properly uses a <button> element for accessibility (keyboard focus,
 *       Enter/Space activation, screen reader role).
 *
 * Yellow dot:
 *   Indicates unread messages or online status.
 *   Positioned absolutely in the top-right corner of the button.
 *   Rendered as a plain <div> (decorative) with aria-hidden.
 *
 * TODO:
 *   - Wire onClick to open a chat dialog / Intercom / Crisp widget.
 *   - Add unread count badge when message state is available.
 *   - Add Tooltip from shadcn/ui: "Chat with us"
 */

import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";

function ChatBubble() {
  const handleClick = () => {
    console.log("[ChatBubble] chat button clicked");
    // TODO: open chat widget or modal
  };

  return (
    <Button
      size="icon"
      onClick={handleClick}
      aria-label="Open chat support"
      className="fixed bottom-5 right-5 z-50 w-12 h-12 rounded-full bg-white border border-black text-gray-700 shadow-lg hover:opacity-80 hover:bg-white transition relative"
    >
      {/* Chat icon — Lucide replaces inline SVG */}
      <MessageCircle className="w-5 h-5" strokeWidth={1.8} />

      {/* Unread / online indicator dot — decorative, hidden from screen readers */}
      <span
        aria-hidden="true"
        className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-yellow-400 border-2 border-white"
      />
    </Button>
  );
}

export default ChatBubble;
