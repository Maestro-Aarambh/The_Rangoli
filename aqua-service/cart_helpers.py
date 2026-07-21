"""Cart intent helpers for LangChain engine."""
from __future__ import annotations

import re

from products import products_for_ui

# View / open / list cart — never treat as add-to-cart
_VIEW_CART_RE = re.compile(
    r"\b("
    r"(?:show|see|view|open|check|display)\s+(?:me\s+)?(?:my\s+)?(?:the\s+)?cart(?:\s+contents?)?"
    r"|what(?:'?s|\s+is)\s+in\s+(?:my\s+)?(?:the\s+)?cart"
    r"|my\s+cart\s+contents?"
    r"|cart\s+contents?"
    r"|(?:show|list)\s+(?:my\s+)?(?:cart\s+)?items?"
    r"|open\s+(?:my\s+)?cart"
    r")\b",
    re.I,
)

_CART_INTENT_RE = re.compile(
    r"\b(add|put|place)\b.+\b(cart|basket)\b|\badd\s+to\s+cart\b|\badd\s+it\b",
    re.I,
)
_SKU_TOKEN_RE = re.compile(r"\b[A-Za-z][A-Za-z0-9]{3,12}\b")
_ABOUT_SKU_RE = re.compile(
    r"\b(?:About\s+)?SKU\s+([A-Za-z0-9][A-Za-z0-9._-]{2,40})",
    re.I,
)
_SKU_HYPHEN_RE = re.compile(r"\b([A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+)\b")


def _detect_view_cart_intent(text: str) -> bool:
    return bool(_VIEW_CART_RE.search(text or ""))


def _detect_cart_intent(text: str) -> bool:
    """True only for add-to-cart — never for 'show my cart'."""
    q = text or ""
    if _detect_view_cart_intent(q):
        return False
    return bool(_CART_INTENT_RE.search(q))


def _view_cart_reply() -> str:
    return (
        "I’ve opened your cart so you can review what’s in it. "
        "When you’re ready, you can request a quote from there."
    )

def _find_sku_in_text(text: str) -> str | None:
    q = text or ""
    m = _ABOUT_SKU_RE.search(q)
    if m:
        return m.group(1).upper()
    for match in _SKU_HYPHEN_RE.finditer(q):
        token = match.group(1)
        if any(ch.isdigit() for ch in token):
            return token.upper()
    for match in _SKU_TOKEN_RE.finditer(q):
        token = match.group(0)
        if any(ch.isdigit() for ch in token):
            return token.upper()
    return None


def _resolve_cart_product(
    user_input: str,
    history: list[dict] | None,
    _products: list | None = None,
) -> dict | None:
    from rag.ordinal import parse_ordinal_index, resolve_ordinal_product
    from rag.retriever import fetch_product_by_sku

    history = list(history or [])

    if parse_ordinal_index(user_input):
        doc = resolve_ordinal_product(user_input, history)
        if doc:
            cards = products_for_ui([doc], reply="")
            return cards[0] if cards else None

    sku = _find_sku_in_text(user_input)
    if sku:
        doc = fetch_product_by_sku(sku)
        if doc:
            cards = products_for_ui([doc], reply="")
            return cards[0] if cards else None

    from rag.ordinal import find_last_mentioned_sku

    last_sku = find_last_mentioned_sku(history)
    if last_sku:
        doc = fetch_product_by_sku(last_sku)
        if doc:
            cards = products_for_ui([doc], reply="")
            return cards[0] if cards else None

    return None


def _cart_confirmation(product: dict | None) -> str:
    if not product:
        return (
            "Which product should I add? Mention the SKU or say something like "
            "\"add the first one to cart\" after I've shown you options."
        )
    name = product.get("name") or product.get("sku") or "that item"
    price = product.get("price")
    price_bit = f" (₹{int(price):,})" if isinstance(price, (int, float)) else ""
    return f"Added **{name}**{price_bit} to your cart. Open the cart when you're ready to request a quote."
