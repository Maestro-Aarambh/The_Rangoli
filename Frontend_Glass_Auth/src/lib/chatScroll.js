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

/** Grow the composer textarea with content, capped at maxRows (~line height). */
export function autosizeChatTextarea(el, { maxRows = 8, minRows = 2 } = {}) {
  if (!el) return;
  const styles = window.getComputedStyle(el);
  const lineHeight = parseFloat(styles.lineHeight) || 20;
  const paddingY =
    (parseFloat(styles.paddingTop) || 0) + (parseFloat(styles.paddingBottom) || 0);
  const borderY =
    (parseFloat(styles.borderTopWidth) || 0) + (parseFloat(styles.borderBottomWidth) || 0);
  const minH = lineHeight * minRows + paddingY + borderY;
  const maxH = lineHeight * maxRows + paddingY + borderY;

  el.style.height = "auto";
  const next = Math.min(Math.max(el.scrollHeight, minH), maxH);
  el.style.height = `${next}px`;
  el.style.overflowY = el.scrollHeight > maxH ? "auto" : "hidden";
}
