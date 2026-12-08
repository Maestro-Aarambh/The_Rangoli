"""
Structured turn-intent router for LangChain Aqua.

Ambiguous / short replies (sure, haan, ok) are classified with context
(last assistant offer + session profile) instead of fragile regex order.
Clear product/knowledge queries can fall through as "continue".
"""

from __future__ import annotations

import os
import re
from typing import Literal, Optional

from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI
from pydantic import BaseModel, Field

from rag_lc.openai_config import openai_max_retries, openai_timeout_seconds

IntentName = Literal[
    "continue",
    "product_browse",
    "product_detail",
    "knowledge",
    "affirm_browse",
    "affirm_advice",
    "decline",
    "cart",
    "view_cart",
    "simplify",
    "clarify",
]

CONFIDENCE_FLOOR = 0.55

_SHORT_MSG_RE = re.compile(r"^\s*\S+(?:\s+\S+){0,9}\s*$")  # <= 10 tokens
# Pipes & fittings - the showroom sells these but the router didn't know them.
_FITTING_TERMS = (
    r"cpvc|pvc|upvc|ppr|swr|elbow|tee|socket|coupler|coupling|union|bend|reducer|"
    r"end\s*cap|nipple|adaptor|adapter|fitting|fittings|valve|clamp"
)
_FITTING_RE = re.compile(rf"\b({_FITTING_TERMS})\b", re.I)

_PRODUCT_NOUN_RE = re.compile(
    r"\b(basin|mixer|faucet|tap|shower|wc|toilet|commode|pipe|accessory|"
    r"towel|cistern|pedestal|" + _FITTING_TERMS + r")\b",
    re.I,
)


class TurnIntent(BaseModel):
    intent: IntentName = Field(
        description=(
            "continue = normal pipeline; product_browse = show/search products; "
            "product_detail = about one shown/selected SKU; knowledge = how-to/leak/education; "
            "affirm_browse = yes to show other products/finishes/options; "
            "affirm_advice = yes to installation/advice tips only; "
            "decline = no/nahi; cart = add to cart only; "
            "view_cart = show/open/what's in my cart (never add); "
            "simplify = explain simpler; "
            "clarify = too ambiguous — ask one short question"
        )
    )
    confidence: float = Field(
        default=0.7,
        ge=0.0,
        le=1.0,
        description="0–1 confidence in this intent",
    )
    reason: str = Field(default="", description="Brief why")
    clarify_question: Optional[str] = Field(
        default=None,
        description="If intent=clarify, one short question in the customer's language",
    )


_SYSTEM = """You route ONE customer chat turn for The Rangoli bathroom showroom advisor.

Decide intent from the CURRENT message + last assistant message + known prefs.
Do NOT invent catalogue facts. Prefer clarify over a wrong guess.

RULES:
1. Short replies (sure/ok/yes/haan/ji/ठीक/हाँ) inherit meaning from the LAST assistant offer:
   - If they offered to SHOW other products / other finishes / explore options → affirm_browse
   - If they offered INSTALLATION tips / how to fit / plumber advice only → affirm_advice
   - If both appear, prefer affirm_browse (products over install tips)
   - If the last offer is unclear → clarify
2. no/nahi/नहीं/not now → decline
3. add to cart / cart me daal / add this → cart (ADD only)
4. show my cart / what's in my cart / cart contents / open cart → view_cart (NEVER cart/add)
5. not clear / explain simply / samjhao simply → simplify
6. leak / what to do / how to fix / maintenance education → knowledge
7. Named product family (basin, mixer, WC, shower…) seeking options → product_browse
8. About this product / this SKU / selected item details → product_detail
9. Clear multi-word product search can be "continue" (normal pipeline) with high confidence
10. Never map "sure" after "explore other basin options" to affirm_advice
11. Never map "show me my cart" / "cart contents" to cart (that adds a product)
12. clarify_question must be ONE short question, written ONLY in the language named in
    "Reply language" in the human message (english = plain English, no Hindi words)
13. The showroom also sells pipes and fittings (PVC/CPVC/UPVC pipes, elbows, tees, sockets,
    end caps, couplers, valves, traps...). Any message naming such an item, or asking about
    stock / availability / price / size of a product, is a product search -> product_browse
    or continue with high confidence. NEVER clarify just because you don't recognise a
    product name; the catalogue search will handle it.

Return structured fields only."""

_PROMPT = ChatPromptTemplate.from_messages([
    ("system", _SYSTEM),
    (
        "human",
        "Customer message:\n{query}\n\n"
        "Last assistant message (truncated):\n{last_assistant}\n\n"
        "Heuristic last-offer label (may be wrong): {offer_hint}\n\n"
        "Pending finish-relax offer active: {pending_relax}\n\n"
        "Sticky prefs: {profile_summary}\n\n"
        "Reply language (for clarify_question): {language}\n",
    ),
])

_llm = ChatOpenAI(
    model="gpt-4o-mini",
    temperature=0,
    api_key=os.environ.get("OPENAI_API_KEY", ""),
    timeout=openai_timeout_seconds(),
    max_retries=openai_max_retries(),
)
_router = _PROMPT | _llm.with_structured_output(TurnIntent)


def _profile_summary(profile: dict | None) -> str:
    if not profile:
        return "(none)"
    parts = []
    for key in ("finish", "budget_max", "space", "basin_type", "mounting"):
        val = profile.get(key)
        if val is not None and str(val).strip() != "" and key != "pending_relax_offer":
            parts.append(f"{key}={val}")
    pending = profile.get("pending_relax_offer")
    if pending:
        parts.append("pending_relax=yes")
    return ", ".join(parts) if parts else "(none)"


def _last_assistant_snippet(history: list | None, limit: int = 900) -> str:
    if not history:
        return "(none)"
    for msg in reversed(history):
        if msg.get("role") == "assistant":
            text = (msg.get("content") or "").strip()
            if "Products shown:" in text:
                text = text.split("Products shown:")[0].strip()
            return text[-limit:] if text else "(none)"
    return "(none)"


def should_run_intent_router(
    query: str,
    history: list | None = None,
    session_profile: dict | None = None,
) -> bool:
    """Skip extra LLM call for clear long product searches."""
    q = (query or "").strip()
    if not q:
        return False
    if session_profile and session_profile.get("pending_relax_offer"):
        return True
    # A message that names a pipe/fitting (e.g. "do you have cpvc elbow 15mm in stock")
    # is a product search - go straight to the catalogue pipeline, not the router.
    if _FITTING_RE.search(q) and len(q.split()) >= 3:
        return False
    if _SHORT_MSG_RE.match(q):
        return True
    last = _last_assistant_snippet(history, limit=400)
    if "?" in last or re.search(
        r"\b(would you like|want me to|dikhau|दिखाऊँ|haan\s*/\s*nahi|yes\s*/\s*no)\b",
        last,
        re.I,
    ):
        return True
    # Ambiguous without product noun
    if not _PRODUCT_NOUN_RE.search(q) and len(q.split()) <= 14:
        return True
    return False


def _heuristic_intent(
    query: str,
    history: list | None,
    session_profile: dict | None,
) -> TurnIntent:
    """Offline fallback when the router LLM fails."""
    from rag.affirm_offers import (
        classify_assistant_offer,
        is_short_affirmation,
        is_simplify_explanation_follow_up,
        last_assistant_text,
    )
    from rag_lc.catalog_miss import (
        get_pending_relax_offer,
        is_pending_relax_accept,
        is_pending_relax_decline,
    )

    q = (query or "").strip()
    if get_pending_relax_offer(session_profile):
        if is_pending_relax_decline(q):
            return TurnIntent(intent="decline", confidence=0.9, reason="pending_relax_decline")
        if is_pending_relax_accept(q):
            return TurnIntent(intent="affirm_browse", confidence=0.9, reason="pending_relax_accept")

    if is_simplify_explanation_follow_up(q, history):
        return TurnIntent(intent="simplify", confidence=0.75, reason="simplify_regex")

    if is_short_affirmation(q):
        offer = classify_assistant_offer(last_assistant_text(history))
        if offer == "browse":
            return TurnIntent(intent="affirm_browse", confidence=0.8, reason="affirm_browse")
        if offer == "advice":
            return TurnIntent(intent="affirm_advice", confidence=0.7, reason="affirm_advice")
        if offer == "cart":
            return TurnIntent(intent="cart", confidence=0.8, reason="affirm_cart")
        return TurnIntent(
            intent="clarify",
            confidence=0.6,
            reason="short_affirm_unclear",
            clarify_question=(
                "Did you want to see other product options, or installation tips?"
            ),
        )

    if re.search(r"^\s*(no|nope|nahi|nahin|नहीं)\s*[!.।]*\s*$", q, re.I):
        return TurnIntent(intent="decline", confidence=0.85, reason="negation")

    from cart_helpers import _detect_cart_intent, _detect_view_cart_intent

    if _detect_view_cart_intent(q):
        return TurnIntent(intent="view_cart", confidence=0.95, reason="view_cart_regex")
    if _detect_cart_intent(q):
        return TurnIntent(intent="cart", confidence=0.9, reason="add_cart_regex")

    return TurnIntent(intent="continue", confidence=0.5, reason="fallback_continue")


def _reply_language(query: str, history: list | None) -> str:
    from rag.language import detect_reply_language

    return detect_reply_language(query, history)


def route_turn_intent(
    query: str,
    history: list | None = None,
    session_profile: dict | None = None,
) -> TurnIntent:
    """Classify this turn. Falls back to heuristics if the LLM call fails."""
    from rag.affirm_offers import classify_assistant_offer, last_assistant_text
    from rag_lc.catalog_miss import get_pending_relax_offer

    last = last_assistant_text(history)
    offer_hint = classify_assistant_offer(last) if last else "unknown"
    pending = bool(get_pending_relax_offer(session_profile))

    try:
        result = _router.invoke({
            "query": query,
            "last_assistant": _last_assistant_snippet(history),
            "offer_hint": offer_hint,
            "pending_relax": "yes" if pending else "no",
            "profile_summary": _profile_summary(session_profile),
            "language": _reply_language(query, history),
        })
        if not isinstance(result, TurnIntent):
            result = TurnIntent.model_validate(result)
    except Exception:
        result = _heuristic_intent(query, history, session_profile)

    # Hard override: view-cart phrases must never become add-to-cart
    from cart_helpers import _detect_cart_intent, _detect_view_cart_intent

    if _detect_view_cart_intent(query):
        result.intent = "view_cart"
        result.confidence = max(result.confidence, 0.95)
        result.reason = (result.reason or "") + "|view_cart_override"
    elif result.intent == "cart" and not _detect_cart_intent(query):
        # LLM guessed cart without add language — don't add a random SKU
        result.intent = "clarify"
        result.clarify_question = (
            "Did you want to add a product to the cart, or open/view your cart?"
        )

    # Low confidence → clarify (except continue/product_* with product nouns)
    if (
        result.confidence < CONFIDENCE_FLOOR
        and result.intent not in ("continue", "product_browse", "product_detail", "knowledge")
    ):
        result.intent = "clarify"
        if not result.clarify_question:
            result.clarify_question = (
                "Did you want other product options, or something else — "
                "like installation tips?"
            )

    if result.intent == "clarify" and not (result.clarify_question or "").strip():
        result.clarify_question = (
            "Quick check — do you want me to show other products/finishes, "
            "or help with something else?"
        )

    return result


def clarify_reply_for_language(query: str, history: list | None, question: str | None) -> str:
    """Use the router's clarify question only if it is in the customer's language.

    The router LLM sometimes answers in Hinglish to an English customer; in that case
    fall back to the fixed template for the detected language.
    """
    from rag.language import _text_style, detect_reply_language

    q = (question or "").strip()
    lang = detect_reply_language(query, history)
    if q:
        q_lang = _text_style(q) or "english"
        if q_lang == lang:
            return q
    if lang == "hindi":
        return "थोड़ा साफ़ करें — क्या दूसरे प्रोडक्ट/फ़िनिश दिखाऊँ, या कुछ और मदद चाहिए?"
    if lang == "hinglish":
        return "Thoda clear karo — dusre products/finish dikhau, ya kuch aur help chahiye?"
    return (
        "Quick check — do you want me to show other products or finishes, "
        "or help with something else?"
    )