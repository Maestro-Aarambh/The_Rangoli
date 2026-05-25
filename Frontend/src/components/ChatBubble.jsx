function ChatBubble() {
  return (
    <div className="fixed bottom-5 right-5 z-50 w-12 h-12 rounded-full bg-white border border-black flex items-center justify-center shadow-lg cursor-pointer hover:opacity-80 transition">
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="#333" strokeWidth="1.8">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
      <div className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-yellow-400 border-2 border-white" />
    </div>
  );
}

export default ChatBubble;