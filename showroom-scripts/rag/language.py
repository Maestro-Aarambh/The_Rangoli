"""Detect customer language style and build reply instructions for Aqua."""

from __future__ import annotations

import re

_DEVANAGARI_RE = re.compile(r"[\u0900-\u097F]")

# Romanized Hindi / Hinglish markers common in showroom chat.
_HINGLISH_MARKERS_RE = re.compile(
    r"\b("
    r"kya|kyun|kyu|kaise|kaisa|kaisi|kab|kahan|kahaan|"
    r"hai|hain|ho|hoga|hogi|"
    r"chahiye|chahie|chaahiye|"
    r"dikhao|dikhaao|dikha|dikhaiye|batao|bataao|bataiye|bata|samjhao|samjhaao|"
    r"koi|kuch|kuchh|"
    r"achha|accha|achhe|theek|thik|sahi|"
    r"nahi|nahin|mat|"
    r"mujhe|mujhko|humko|humein|hamein|"
    r"aapko|aapke|aap|tumko|"
    r"kitna|kitne|kitni|"
    r"konsa|konse|kaunsa|kaunse|"
    r"ke\s+liye|ki\s+jarurat|"
    r"lagta|lagti|"
    r"wala|wali|wale|"
    r"kr\s+do|kar\s+do|de\s+do|"
    r"bani|banaya|"
    r"under\s+\d|budget\s+me|budget\s+mein|"
    r"pooch|sawaal|samajh|"
    r"toh|agar"
    r")\b",
    re.I,
)

# Short follow-ups may inherit prior language; longer English turns stay English.
_SHORT_FOLLOW_UP_RE = re.compile(
    r"^(yes|yeah|yep|ok|okay|haan|haa|ji|jee|no|nahi|please|sure|hmm+|uh+huh|"
    r"the\s+first|the\s+second|this\s+one|that\s+one|aur|or)\.?$",
    re.I,
)


def _text_style(text: str) -> str | None:
    """Return hinglish/hindi if text signals it, else None."""
    t = (text or "").strip()
    if not t:
        return None
    has_devanagari = bool(_DEVANAGARI_RE.search(t))
    has_latin = bool(re.search(r"[A-Za-z]", t))
    has_hinglish_marker = bool(_HINGLISH_MARKERS_RE.search(t))

    if has_devanagari and has_latin:
        return "hinglish"
    if has_devanagari:
        return "hindi"
    if has_hinglish_marker:
        return "hinglish"
    return None


def _is_clear_english(text: str) -> bool:
    """Latin message with no Hindi/Hinglish markers — do not inherit prior Hinglish."""
    t = (text or "").strip()
    if not t or _DEVANAGARI_RE.search(t):
        return False
    if not re.search(r"[A-Za-z]", t):
        return False
    if _HINGLISH_MARKERS_RE.search(t):
        return False
    return True


def detect_reply_language(query: str, history: list | None = None) -> str:
    """
    Choose reply language: english | hinglish | hindi.
    Current message wins. History is only used for short follow-ups.
    """
    style = _text_style(query)
    if style:
        return style

    if _is_clear_english(query):
        return "english"

    q = (query or "").strip()
    if q and (len(q.split()) <= 4 or _SHORT_FOLLOW_UP_RE.match(q)):
        for msg in reversed(history or []):
            if msg.get("role") != "user":
                continue
            style = _text_style(msg.get("content", ""))
            if style:
                return style

    return "english"


def language_instruction_for_turn(query: str, history: list | None = None) -> str:
    """Prompt snippet injected per turn for language control."""
    style = detect_reply_language(query, history)
    if style == "hinglish":
        return (
            "\nLANGUAGE FOR THIS TURN:\n"
            "The customer is writing in Hinglish (Hindi + English mix). Reply in natural "
            "Hinglish the way Indians talk at a showroom — mix Hindi and English in the same "
            "sentence. Example tone: \"Yeh Intellectra FS Smart Toilet ₹89,990 ka hai — rimless "
            "design hai aur syphonic flush ke saath aata hai.\" Keep exact product names, SKU "
            "codes, and ₹ prices in English as in the catalogue. Use Devanagari script only if "
            "the customer used Devanagari. Do not switch to pure English unless they do.\n"
        )
    if style == "hindi":
        return (
            "\nLANGUAGE FOR THIS TURN:\n"
            "The customer wrote in Hindi (Devanagari). Reply fully in Hindi using Devanagari. "
            "Keep product names, SKU codes, and ₹ prices exactly as in the catalogue.\n"
        )
    return (
        "\nLANGUAGE FOR THIS TURN:\n"
        "The customer wrote in English. Reply in clear English only. "
        "Do NOT add Hinglish, Hindi roman, or Devanagari closings "
        "(no \"agar … toh …\", \"pooch sakte ho\", etc.). "
        "Keep product names, SKU codes, and ₹ prices exactly as in the catalogue.\n"
    )


def is_hinglish_query(query: str, history: list | None = None) -> bool:
    return detect_reply_language(query, history) == "hinglish"
