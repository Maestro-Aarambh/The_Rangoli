/**
 * Keep Page Up/Down/Home/End inside the chat messages pane — never scroll the page.
 */
export function handleChatInputKeyDown(e, { messagesRef, onSubmit }) {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    onSubmit?.(e);
    return;
  }

  if (!["PageUp", "PageDown", "Home", "End"].includes(e.key)) return;

  const container = messagesRef?.current;
  if (!container) return;

  e.preventDefault();
  e.stopPropagation();

  if (e.key === "Home") {
    container.scrollTop = 0;
    return;
  }
  if (e.key === "End") {
    container.scrollTop = container.scrollHeight;
    return;
  }

  const delta =
    e.key === "PageUp"
      ? -container.clientHeight * 0.85
      : container.clientHeight * 0.85;
  container.scrollBy({ top: delta, behavior: "smooth" });
}

export function scrollMessagesToBottom(container, behavior = "auto") {
  if (!container) return;
  container.scrollTo({ top: container.scrollHeight, behavior });
}
