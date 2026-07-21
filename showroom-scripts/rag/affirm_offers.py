"""
Offer-aware short affirmations (yes / sure / haan / जी …).

When the assistant offers something and the customer affirms, route by *what*
was offered — not by re-running the same product search.
"""

from __future__ import annotations

import re
from typing import Literal, Optional

OfferType = Literal["advice", "detail", "browse", "cart", "unknown"]

# Short affirm only — must not match longer product queries.
_AFFIRM_RE = re.compile(
    r"^\s*("
    # English
    r"yes|yep|yeah|yup|sure|ok|okay|correct|right|"
    r"go\s*ahead|please\s*do|sounds?\s*good|please|"
    r"that\s*works|works\s*for\s*me|"
    # Hinglish (roman)
    r"haan+|ha\b|han\b|ji|haan\s*ji|ha\s*ji|yes\s*ji|ok\s*ji|"
    r"theek\s*hai|thik\s*hai|sahi\s*hai|sahi|theek|thik|"
    r"kar\s*do|kr\s*do|de\s*do|batao|bata\s*do|bata\s*dena|"
    r"bol\s*do|samjha\s*do|haan\s*batao|haan\s*kar\s*do|"
    # Hindi Devanagari
    r"हाँ|हां|जी|हाँ\s*जी|हां\s*जी|"
    r"ठीक\s*है|सही\s*है|सही|ठीक|"
    r"कर\s*दो|बताओ|बता\s*दो|बता\s*दें"
    r")\s*[!.।]*\s*$",
    re.I,
)

_NEGATE_RE = re.compile(
    r"^\s*("
    r"no|nope|nah|nahi|nahin|mat|"
    r"नहीं|ना|मत"
    r")\s*[!.।]*\s*$",
    re.I,
)

# Priority when scanning last assistant text: cart > advice > browse > detail
_CART_OFFER_RE = re.compile(
    r"("
    r"\badd(?:\s+\w+){0,3}\s+to\s+cart\b|"
    r"\bshall\s+i\s+add\b|"
    r"\bwant\s+(?:me\s+)?to\s+add\b|"
    r"\bcart\s+mein\b|\bcart\s+me\b|"
    r"\badd\s+kar\s+do\b|\bcart\s+me\s+daal\b|"
    r"कार्ट"
    r")",
    re.I,
)

_ADVICE_OFFER_RE = re.compile(
    r"\b("
    r"install(?:ation|ing)?\b|"
    r"how\s+to\s+(?:install|fit|connect)|"
    r"install\s+tips?|fitting\s+tips?|plumber|"
    r"laga(?:na|ne|o)|kaise\s+laga|"
    r"install\s+(?:kar|kr)|fit\s+kar|"
    r"स्थापना|फिटिंग|लगाना|कैसे\s+लगा"
    r")",
    re.I,
)

_BROWSE_OFFER_RE = re.compile(
    r"\b("
    r"other\s+options?|more\s+options?|alternatives?|other\s+brands?|"
    r"something\s+else|different\s+options?|different\s+types?|"
    r"explore\s+other|other\s+(?:basin|faucet|tap|mixer|toilet|wc|shower|product)s?|"
    r"look\s+at\s+(?:different|other)|show\s+(?:those|them|other)|"
    r"would\s+you\s+like\s+(?:me\s+)?to\s+show|"
    r"aur\s+options?|aur\s+dikha|kuch\s+aur|aur\s+choice|dikhau\s+kya|"
    r"और\s+विकल्प|और\s+दिखा|कुछ\s+और|दिखाऊँ"
    r")\b",
    re.I,
)

_DETAIL_OFFER_RE = re.compile(
    r"\b("
    r"more\s+details?|tell\s+(?:me\s+)?more|further\s+details?|"
    r"specs?|specifications?|dimensions?|"
    r"aur\s+details?|iske\s+baare|uske\s+baare|size\s+batao|detail\s+batao|"
    r"और\s+डिटेल्स?|विवरण|आकार\s+बताओ"
    r")\b",
    re.I,
)

_PRODUCTS_SHOWN_RE = re.compile(
    r"\nProducts shown:.*$",
    re.I | re.S,
)


def is_short_affirmation(query: str) -> bool:
    q = (query or "").strip()
    if not q or len(q) > 48:
        return False
    if _NEGATE_RE.match(q):
        return False
    return bool(_AFFIRM_RE.match(q))


def last_assistant_text(history: list | None) -> str:
    if not history:
        return ""
    for msg in reversed(history):
        if msg.get("role") == "assistant":
            text = msg.get("content") or ""
            return _PRODUCTS_SHOWN_RE.sub("", text).strip()
    return ""


def classify_assistant_offer(assistant_text: str) -> OfferType:
    """Classify what the assistant last offered the customer."""
    text = (assistant_text or "").strip()
    if not text:
        return "unknown"

    # Prefer the closing question / last chunk — offers usually land there
    tail = text[-400:] if len(text) > 400 else text

    if _CART_OFFER_RE.search(tail) or _CART_OFFER_RE.search(text):
        return "cart"
    # Browse / show other products BEFORE advice — "other fittings/options"
    # must not be misread as installation advice (bare "fittings" used to trip advice).
    if _BROWSE_OFFER_RE.search(tail) or _BROWSE_OFFER_RE.search(text):
        return "browse"
    if _ADVICE_OFFER_RE.search(tail) or _ADVICE_OFFER_RE.search(text):
        return "advice"
    if _DETAIL_OFFER_RE.search(tail) or _DETAIL_OFFER_RE.search(text):
        return "detail"
    return "unknown"


def resolve_affirm_offer(query: str, history: list | None) -> Optional[dict]:
    """
    If the user short-affirmed the last assistant offer, return routing info.

    Returns:
      {
        "offer": OfferType,
        "assistant_text": str,
        "prompt": str,   # rewritten instruction for the QA chain
      }
    or None if this is not an affirm-of-offer turn.
    """
    if not is_short_affirmation(query):
        return None
    if not history:
        return None

    assistant_text = last_assistant_text(history)
    offer = classify_assistant_offer(assistant_text)

    prompts = {
        "advice": (
            "The customer affirmed your last offer about installation, fittings, "
            "or practical tips. Give concise, useful advice in short bullets. "
            "Ground tips on products already discussed if relevant. "
            "Do NOT re-list or re-recommend the same catalogue products. "
            "Do NOT show a product dump. Match the customer's language "
            "(English / Hinglish / Hindi)."
        ),
        "detail": (
            "The customer wants more details on the product(s) you just discussed. "
            "Give a short lead line + tight bullets (price, size, specs, fit). "
            "Do NOT run a fresh catalogue browse or repeat the same product cards "
            "as a new search. Match the customer's language."
        ),
        "browse": (
            "The customer wants other / more product options related to the prior "
            "request. Suggest alternatives from CONTEXT if available; keep it short."
        ),
        "cart": (
            "The customer affirmed adding a product to cart. Confirm briefly which "
            "item if clear from context; otherwise ask which SKU to add."
        ),
        "unknown": (
            "The customer gave a short yes/ok. Infer from your last message what "
            "they agreed to and answer that — prefer advice or product details "
            "over re-showing the same product list. Match their language."
        ),
    }

    return {
        "offer": offer,
        "assistant_text": assistant_text,
        "prompt": prompts[offer],
    }


# "not clear / explain more simply" — advice rewrite, not a product browse
_STRONG_CLARIFY_RE = re.compile(
    r"("
    r"\bnot\s+clear\b|\bunclear\b|\bconfus(?:ed|ing)\b|"
    r"\bin\s+simple\s+words?\b|\bsimple\s+explanation\b|"
    r"\bexplain\s+(?:again|simply|in\s+simple)\b|"
    r"\bmake\s+it\s+(?:simple|simpler|clearer)\b|"
    r"\bmore\s+(?:simple|simply|clearly)\b|"
    r"\bdidn'?t\s+understand\b|\bdon'?t\s+understand\b|"
    r"\btoo\s+(?:complex|complicated|technical)\b|"
    r"\beasier\s+(?:words?|way|terms?)\b|"
    r"\bsamjha(?:o|ao|iye)?\b|\basaan(?:i)?\s*(?:se|mein|me)?\b|"
    r"\bsimple\s+mein\b|\bsaadha\b|\bsaaf\s+nahi\b|"
    r"समझाओ|समझा\s*दो|सरल|साफ़\s*नहीं|स्पष्ट\s*नहीं|आसान\s*भाषा"
    r")",
    re.I,
)

# "explain more about this product / SKU" is product detail — not simplify-prior-advice
_PRODUCT_DETAIL_EXPLAIN_RE = re.compile(
    r"\b("
    r"explain\s+more\s+about|"
    r"tell\s+me\s+more\s+about|"
    r"more\s+(?:info|details?|information)\s+(?:on|about)|"
    r"about\s+(?:this|that|the)\s+product|"
    r"about\s+sku\b"
    r")\b",
    re.I,
)

# Weaker "simple/simpler" alone — only when not asking to browse products
_WEAK_SIMPLE_RE = re.compile(r"\bsimpl(?:e|er|y)\b", re.I)

_SIMPLIFY_BROWSE_RE = re.compile(
    r"\b(show|suggest|recommend|buy|catalogue|options?|dikhao|aur\s+products?)\b",
    re.I,
)

_SIMPLIFY_PROMPT = (
    "The customer did not understand your previous reply and wants a MUCH SIMPLER "
    "explanation (plain language, short steps, no jargon). "
    "Rewrite only the advice/explanation from your last message. "
    "Use very short numbered steps or bullets a non-technical person can follow. "
    "Do NOT recommend or list catalogue products again. "
    "Do NOT invent new SKUs. "
    "Reply in the same language as the customer's current message — if they wrote in "
    "English, use clear English only (no Hinglish). Only use Hinglish/Hindi if their "
    "current message is clearly Hinglish or Hindi."
)


def is_simplify_explanation_follow_up(query: str, history: list | None = None) -> bool:
    """True when the user asks to simplify / clarify the previous answer."""
    q = (query or "").strip()
    if not q or len(q) > 160:
        return False
    if not last_assistant_text(history or []):
        return False
    # Asking about a specific product/SKU is a product turn, not a simplify rewrite.
    if _PRODUCT_DETAIL_EXPLAIN_RE.search(q):
        return False
    if re.search(r"\bSKU\s+[A-Za-z0-9]", q, re.I):
        return False
    if _STRONG_CLARIFY_RE.search(q):
        return True
    # Bare "simpler" without browse intent (e.g. "make it simpler")
    if _WEAK_SIMPLE_RE.search(q) and not _SIMPLIFY_BROWSE_RE.search(q):
        return True
    return False

