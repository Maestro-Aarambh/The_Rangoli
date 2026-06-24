"""Resolve 'tell me about the 3rd one' from prior numbered product lists."""
import re
from typing import Optional

_ORDINAL_WORDS = {
    "first": 1, "second": 2, "third": 3, "fourth": 4, "fifth": 5,
    "1st": 1, "2nd": 2, "3rd": 3, "4th": 4, "5th": 5,
}

_RANGE_WORD_TO_N = {"two": 2, "three": 3, "four": 4, "five": 5}
_RANGE_RE = re.compile(r"\bfirst\s+(\d+|two|three|four|five)\b", re.I)
_COMPARE_CUE_RE = re.compile(r"\b(compare|vs\.?|versus|between)\b", re.I)
_BARE_NUM_RE = re.compile(r"\b[1-5]\b")


def parse_ordinal_index(query: str) -> Optional[int]:
    q = query.lower()
    for word, n in _ORDINAL_WORDS.items():
        if re.search(rf"\b{re.escape(word)}\b", q):
            return n
    m = re.search(r"\b(?:option|number|no\.?|#)\s*([1-5])\b", q, re.I)
    if m:
        return int(m.group(1))
    return None


def parse_ordinal_indices(query: str) -> list[int]:
    """Return ALL ordinal/number references in the query, ascending, deduped.
    Handles a single reference ('the second one'), a range ('first 2',
    'first three'), multiple ordinal words ('first and second'), and bare
    number lists when paired with a comparison cue ('compare 1 and 3')."""
    q = query.lower()
    indices: set[int] = set()

    range_m = _RANGE_RE.search(q)
    if range_m:
        token = range_m.group(1)
        n = _RANGE_WORD_TO_N.get(token)
        if n is None:
            try:
                n = int(token)
            except ValueError:
                n = None
        if n:
            indices.update(range(1, min(n, 5) + 1))

    for word, n in _ORDINAL_WORDS.items():
        if re.search(rf"\b{re.escape(word)}\b", q):
            indices.add(n)

    for m in re.finditer(r"\b(?:option|number|no\.?|#)\s*([1-5])\b", q):
        indices.add(int(m.group(1)))

    if _COMPARE_CUE_RE.search(q):
        for m in _BARE_NUM_RE.finditer(q):
            indices.add(int(m.group(0)))

    return sorted(indices)


_SKU_MENTION_RE = re.compile(r"sku\*{0,2}:?\s*\*{0,2}\s*([A-Z][A-Z0-9]{3,12})", re.I)


def find_last_mentioned_sku(history: list | None) -> Optional[str]:
    """Scan backward through assistant turns for the most recently stated
    SKU — used for pronoun follow-ups ('what was its price') where there's
    no numbered list to resolve against, just a single product already
    discussed in detail a few turns back."""
    if not history:
        return None
    for msg in reversed(history):
        if msg.get("role") != "assistant":
            continue
        m = _SKU_MENTION_RE.search(msg.get("content", ""))
        if m:
            return m.group(1).upper()
    return None


def resolve_referenced_product(history: list | None) -> Optional[dict]:
    """Re-fetch the actual product card for whatever SKU was last mentioned
    in conversation, so a pronoun follow-up ('its price', 'how to maintain
    it') has grounded data instead of relying on the LLM to recall a number
    from raw chat text."""
    sku = find_last_mentioned_sku(history)
    if sku:
        from rag.retriever import fetch_product_by_sku
        doc = fetch_product_by_sku(sku)
        if doc:
            return doc

    # Single product from the most recent card-only list — "its dimensions", etc.
    items = _most_recent_products_shown(history)
    if len(items) == 1 and items[0].get("sku"):
        from rag.retriever import fetch_product_by_sku
        return fetch_product_by_sku(items[0]["sku"])

    return None


def _most_recent_parseable_list(history: list | None) -> list[dict]:
    """Search backward through assistant turns for the most recent reply that
    actually contains a numbered product list — skipping replies (like a
    prose comparison) that don't have one. This lets 'price of first one'
    resolve correctly even when the immediately preceding reply wasn't a
    numbered list itself, by falling back to the last one that was."""
    if not history:
        return []
    for msg in reversed(history):
        if msg.get("role") != "assistant":
            continue
        items = parse_numbered_list_items(msg.get("content", ""))
        if items:
            return items
    return []


def parse_numbered_list_items(text: str) -> list[dict]:
    """Parse numbered product blocks from a prior assistant reply."""
    items: list[dict] = []
    for m in re.finditer(
        r"(?ms)^\s*(\d+)\.\s+(.*?)(?=^\s*\d+\.\s+|\Z)",
        text,
    ):
        pos = int(m.group(1))
        block = m.group(2)
        name_m = re.search(r"\*\*([^*]+)\*\*", block)
        sku_m = re.search(r"SKU[:\s*]*\*?\*?([A-Z0-9][A-Z0-9-]*)", block, re.I)
        price_m = re.search(r"(₹[\d,]+)", block)
        finish_m = re.search(r"Finish[:\s*]*\*?\*?([^\n*]+)", block, re.I)
        mount_m = re.search(r"Mounting[:\s*]*\*?\*?([^\n*]+)", block, re.I)
        items.append({
            "position": pos,
            "name":     name_m.group(1).strip() if name_m else "",
            "sku":      sku_m.group(1).strip() if sku_m else "",
            "price":    price_m.group(1).strip() if price_m else "",
            "finish":   finish_m.group(1).strip() if finish_m else "",
            "mounting": mount_m.group(1).strip() if mount_m else "",
            "raw_block": block.strip(),
        })
    return items


def resolve_ordinal_product(query: str, history: list | None) -> Optional[dict]:
    """
    Map an ordinal follow-up to a catalog product (by SKU from the prior list).
    Returns a product dict shaped like retriever output, or None.
    """
    index = parse_ordinal_index(query)
    if not index:
        return None

    items = _most_recent_parseable_list(history)
    if not items:
        return None

    chosen = next((it for it in items if it["position"] == index), None)
    if not chosen:
        if 1 <= index <= len(items):
            chosen = items[index - 1]
        else:
            return None

    if chosen.get("sku"):
        from rag.retriever import fetch_product_by_sku
        doc = fetch_product_by_sku(chosen["sku"])
        if doc:
            doc["ordinal_index"] = index
            return doc

    # Fallback: minimal card from parsed list text (no DB)
    return {
        "name":               chosen.get("name") or f"Option {index}",
        "sku":                chosen.get("sku", ""),
        "price":              _price_int(chosen.get("price", "")),
        "finish_display":     chosen.get("finish", ""),
        "category_canonical": "",
        "brand":              "Parryware",
        "source_collection":  "faucets",
        "ordinal_index":      index,
        "advisor_context":    _fallback_context(chosen, index),
    }


def resolve_ordinal_products(query: str, history: list | None) -> list[dict]:
    """
    Map one or more ordinal/number references ('the second one', 'first 2',
    'compare 1 and 3') to catalog products from the prior numbered list.
    Returns a list of product dicts in referenced order — empty if nothing
    could be resolved. Use this instead of resolve_ordinal_product for all
    new call sites; it correctly handles both single and multi references.
    """
    indices = parse_ordinal_indices(query)
    if not indices:
        return []

    items = _most_recent_parseable_list(history)
    if not items:
        return []

    results: list[dict] = []
    for index in indices:
        chosen = next((it for it in items if it["position"] == index), None)
        if not chosen and 1 <= index <= len(items):
            chosen = items[index - 1]
        if not chosen:
            continue

        if chosen.get("sku"):
            from rag.retriever import fetch_product_by_sku
            doc = fetch_product_by_sku(chosen["sku"])
            if doc:
                doc["ordinal_index"] = index
                results.append(doc)
                continue

        results.append({
            "name":               chosen.get("name") or f"Option {index}",
            "sku":                chosen.get("sku", ""),
            "price":              _price_int(chosen.get("price", "")),
            "finish_display":     chosen.get("finish", ""),
            "category_canonical": "",
            "brand":              "Parryware",
            "source_collection":  "faucets",
            "ordinal_index":      index,
            "advisor_context":    _fallback_context(chosen, index),
        })

    return results


def _price_int(price_str: str) -> Optional[int]:
    if not price_str:
        return None
    digits = re.sub(r"[^\d]", "", price_str)
    return int(digits) if digits else None


def _fallback_context(chosen: dict, index: int) -> str:
    lines = [f"Product {index} from prior list:"]
    if chosen.get("name"):
        lines.append(f"Name: {chosen['name']}")
    if chosen.get("sku"):
        lines.append(f"SKU: {chosen['sku']}")
    if chosen.get("price"):
        lines.append(f"Price: {chosen['price']}")
    if chosen.get("finish"):
        lines.append(f"Finish: {chosen['finish']}")
    if chosen.get("mounting"):
        lines.append(f"Mounting: {chosen['mounting']}")
    return "\n".join(lines)


_PRODUCTS_SHOWN_LINE_RE = re.compile(
    r"^-\s+(.+?)(?:\s+\(SKU\s+([A-Z0-9][A-Z0-9-]*)\))?(?:\s+₹([\d,]+))?\s*$",
    re.I | re.M,
)

_INLINE_PRODUCTS_BLOCK_RE = re.compile(
    r"\[Products shown:\s*(.+?)\]",
    re.I | re.S,
)

_INLINE_PRODUCT_REF_RE = re.compile(
    r"([^,(]+?)\s*\(SKU\s+([A-Z0-9][A-Z0-9-]*)\)",
    re.I,
)


def _parse_inline_products_shown(text: str) -> list[dict]:
    """Legacy ChatPanel format: [Products shown: Name (SKU X), Name (SKU Y)]"""
    m = _INLINE_PRODUCTS_BLOCK_RE.search(text)
    if not m:
        return []
    items: list[dict] = []
    for ref in _INLINE_PRODUCT_REF_RE.finditer(m.group(1)):
        items.append({
            "position": len(items) + 1,
            "name":     ref.group(1).strip(),
            "sku":      ref.group(2).strip().upper(),
            "price":    "",
        })
    return items


def parse_products_shown_block(text: str) -> list[dict]:
    """Parse compact 'Products shown:' lines from card-only assistant turns."""
    if not text or "Products shown" not in text:
        return []
    items: list[dict] = []
    for m in _PRODUCTS_SHOWN_LINE_RE.finditer(text):
        items.append({
            "position": len(items) + 1,
            "name":     m.group(1).strip(),
            "sku":      (m.group(2) or "").strip().upper(),
            "price":    f"₹{m.group(3)}" if m.group(3) else "",
        })
    if items:
        return items
    return _parse_inline_products_shown(text)


def _most_recent_products_shown(history: list | None) -> list[dict]:
    if not history:
        return []
    for msg in reversed(history):
        if msg.get("role") != "assistant":
            continue
        items = parse_products_shown_block(msg.get("content", ""))
        if items:
            return items
        items = parse_numbered_list_items(msg.get("content", ""))
        if items:
            return items
    return []


def resolve_shown_products(history: list | None) -> list[dict]:
    """
    Re-fetch all products from the most recent assistant product list
    (card-only 'Products shown:' block or numbered markdown list).
    """
    items = _most_recent_products_shown(history)
    if not items:
        return []

    from rag.retriever import fetch_product_by_sku

    results: list[dict] = []
    for item in items:
        sku = item.get("sku")
        index = item.get("position") or len(results) + 1
        if sku:
            doc = fetch_product_by_sku(sku)
            if doc:
                doc["ordinal_index"] = index
                results.append(doc)
                continue
        results.append({
            "name":               item.get("name") or f"Option {index}",
            "sku":                sku or "",
            "price":              _price_int(item.get("price", "")),
            "finish_display":     item.get("finish", ""),
            "category_canonical": "",
            "brand":              "Parryware",
            "source_collection":  "faucets",
            "ordinal_index":      index,
            "advisor_context":    _fallback_context(item, index),
        })
    return results