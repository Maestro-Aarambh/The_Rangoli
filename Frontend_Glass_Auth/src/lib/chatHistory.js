/**
 * Build assistant message content for API history.
 * Product refs use the same multiline format as aqua-service/engine.py so
 * follow-ups ("compare them") can resolve SKUs server-side.
 */
export function buildAssistantContent(reply, products) {
  if (!products?.length) return reply || "";

  const lines = products
    .filter((p) => p.name || p.sku)
    .map((p) => {
      let line = `- ${p.name || "Product"}`;
      if (p.sku) line += ` (SKU ${p.sku})`;
      if (p.price != null && p.price !== "") {
        const n = Number(p.price);
        if (!Number.isNaN(n)) line += ` ₹${n.toLocaleString("en-IN")}`;
      }
      return line;
    });

  const block = `Products shown:\n${lines.join("\n")}`;
  const text = (reply || "").trim();
  return text ? `${text}\n${block}` : block;
}

/** Hide machine-readable product list from visible chat bubbles. */
export function visibleAssistantContent(content) {
  if (!content) return "";
  return content
    .replace(/\n\[Products shown:[^\]]*\]/g, "")
    .replace(/\n?Products shown:\n[\s\S]*/g, "")
    .trim();
}

export function apiHistory(messages) {
  return messages.map(({ role, content }) => ({ role, content }));
}

/** Build one assistant message for client state from aqua-service response. */
export function assistantMessageFromApi(result) {
  const queryType = result.meta?.query_type || "product";
  const isBoth = queryType === "both";
  const cardsOnly = Boolean(result.meta?.cards_only) && !isBoth;
  const cardsFirst = Boolean(
    (result.meta?.cards_first || result.meta?.sku_lookup) && !isBoth,
  );
  const listComparison = Boolean(result.meta?.list_comparison_follow_up);
  const allProducts = result.products ?? [];

  return {
    role: "assistant",
    content: buildAssistantContent(cardsOnly ? "" : result.reply || "", allProducts),
    products: listComparison ? [] : allProducts,
    cardsOnly,
    cardsFirst,
    listComparison,
    queryType,
    generatedImage: result.generated_image || null,
    visualize: Boolean(result.meta?.visualize),
  };
}

export function shouldShowAssistantText(msg) {
  if (msg.role !== "assistant") return Boolean(msg.content);
  if (msg.streaming) return true;
  if (msg.listComparison) return Boolean(visibleAssistantContent(msg.content));
  if (msg.queryType === "both") {
    return Boolean(visibleAssistantContent(msg.content));
  }
  if (msg.cardsOnly && msg.products?.length) return false;
  const visible = visibleAssistantContent(msg.content);
  if (msg.products?.length && !visible) return false;
  return Boolean(visible);
}

export function shouldRenderCardsFirst(msg) {
  if (msg.queryType === "both") return false;
  return Boolean(msg.cardsFirst && msg.products?.length);
}

export function shouldShowProductCards(msg) {
  return (
    msg.role === "assistant" &&
    msg.products?.length > 0 &&
    !msg.listComparison
  );
}
