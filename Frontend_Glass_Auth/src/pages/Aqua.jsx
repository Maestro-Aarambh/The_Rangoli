import { useEffect } from "react";
import ChatConversation from "@/components/ChatConversation";
import { useChat } from "@/context/ChatContext";
import useChatSession from "@/hooks/useChatSession";

const STARTER_PROMPTS = [
  "Wall mount basin tap for a small bathroom",
  "What are my options in smart WCs?",
  "Show me basin mixers in chrome",
  "Rimless wall hung WC under ₹20,000",
];

export default function Aqua() {
  const { closeChat } = useChat();
  const session = useChatSession({ active: true });

  useEffect(() => {
    closeChat();
  }, [closeChat]);

  const applyPrompt = (text) => {
    session.setInput(text);
    session.inputRef.current?.focus();
  };

  return (
    <div className="fixed inset-x-0 top-[4.5rem] bottom-0 z-0 flex flex-col aqua-page bg-canvas">
      <ChatConversation
        variant="page"
        starterPrompts={STARTER_PROMPTS}
        onSelectPrompt={applyPrompt}
        pageTitle="Meet Rangoli AI"
        pageEyebrow="AI advisor"
        {...session}
      />
    </div>
  );
}
