"""
Session preference profile for LangChain Aqua turns.

Mirrors legacy engine._merge_prefs + advisor profile_note so finish / budget /
space stick across turns on the live LangChain path.
"""

from __future__ import annotations

from typing import Any

# Display labels for the QA / advisor profile block (same as advisor.py).
_PROFILE_LABELS = {
    "basin_type": "Basin type",
    "finish": "Finish preference",
    "budget_max": "Budget (max)",
    "mounting": "Mounting preference",
    "style": "Style preference",
    "trap_type": "Trap type",
    "space": "Bathroom size",
}

# Map profile finish → catalogue finish_canonical when sticky-applying filters.
_FINISH_TO_CANONICAL = {
    "matte_black": "matte_black",
    "chrome": "chrome",
    "white": "white",
    "shiny_black": "shiny_black",
    "aztec_black": "aztec_black",
    "ivory": "ivory",
    "rose_gold": "deep_rose_gold",
    "deep_rose_gold": "deep_rose_gold",
    "gun_metal": "gun_metal",
    "ss_brushed": "ss_brushed",
    "stainless_steel": "stainless_steel",
    "black": "matte_black",
    "green": "green",
}

_BASIN_TYPE_HINTS = {
    "wall_hung": "wall hung basin",
    "pedestal": "pedestal basin",
    "half_pedestal": "half pedestal basin",
    "counter_top": "counter top basin",
    "free_standing": "free standing basin",
}

_MOUNTING_HINTS = {
    "wall": "wall mounted",
    "deck": "deck mounted",
    "floor": "floor mounted",
}


def merge_prefs(profile: dict | None, new_prefs: dict | None) -> dict:
    """Accumulate preferences — never overwrite with null; allow explicit updates."""
    merged = dict(profile or {})
    for key, val in (new_prefs or {}).items():
        if val is None:
            continue
        if isinstance(val, (int, float)) and not isinstance(val, bool):
            merged[key] = int(val) if float(val).is_integer() else val
            continue
        text = str(val).strip()
        if text and text.lower() not in ("null", "none", ""):
            merged[key] = text
    return merged


def prefs_from_filters(filters: Any) -> dict:
    """Derive session prefs from this turn's QueryFilters."""
    prefs: dict = {}
    finish = getattr(filters, "finish_canonical", None)
    if finish:
        prefs["finish"] = str(finish)

    price_max = getattr(filters, "price_max", None)
    if price_max is not None:
        try:
            prefs["budget_max"] = int(price_max)
        except (TypeError, ValueError):
            pass

    space = getattr(filters, "space_constraint", None)
    if space == "compact":
        prefs["space"] = "small"

    trap = getattr(filters, "trap_type", None)
    if trap:
        prefs["trap_type"] = str(trap)

    category = (getattr(filters, "category_canonical", None) or "").lower()
    if "wall hung basin" in category or "wall-hung basin" in category:
        prefs["basin_type"] = "wall_hung"
        prefs["mounting"] = "wall"
    elif "pedestal" in category and "half" in category:
        prefs["basin_type"] = "half_pedestal"
    elif "pedestal" in category:
        prefs["basin_type"] = "pedestal"
    elif "counter" in category:
        prefs["basin_type"] = "counter_top"
    elif "free standing" in category or "freestanding" in category:
        prefs["basin_type"] = "free_standing"

    if "wall hung" in category or "wall-hung" in category or "wall mount" in category:
        prefs.setdefault("mounting", "wall")
    elif "floor" in category:
        prefs.setdefault("mounting", "floor")
    elif "deck" in category or "pillar" in category:
        prefs.setdefault("mounting", "deck")

    return prefs


def apply_sticky_prefs_to_filters(filters: Any, profile: dict | None) -> Any:
    """
    Fill empty filter fields from the session profile so prior finish/budget/space
    stick when the customer does not repeat them.
    Skips knowledge-only turns (no catalogue filters).
    """
    if not profile:
        return filters

    query_type = (getattr(filters, "query_type", None) or "").lower()
    if query_type == "knowledge":
        return filters

    # Finish
    if not getattr(filters, "finish_canonical", None) and profile.get("finish"):
        canon = _FINISH_TO_CANONICAL.get(str(profile["finish"]).lower().strip())
        if canon:
            filters.finish_canonical = canon
            try:
                from rag.finish_inference import enrich_rewritten_query_for_finish

                filters.rewritten_query = enrich_rewritten_query_for_finish(
                    filters.rewritten_query or "",
                    canon,
                    source_collection=getattr(filters, "source_collection", None),
                )
            except Exception:
                pass

    # Budget
    if getattr(filters, "price_max", None) is None and profile.get("budget_max") is not None:
        try:
            filters.price_max = int(profile["budget_max"])
        except (TypeError, ValueError):
            pass

    # Compact bathroom
    if not getattr(filters, "space_constraint", None):
        space = str(profile.get("space") or "").lower()
        if space in ("small", "compact"):
            filters.space_constraint = "compact"
            rq = (filters.rewritten_query or "").strip()
            if rq and "compact" not in rq.lower() and "small bathroom" not in rq.lower():
                filters.rewritten_query = f"{rq} compact small bathroom space-saving"

    # Trap
    if not getattr(filters, "trap_type", None) and profile.get("trap_type"):
        filters.trap_type = str(profile["trap_type"])

    # Soft hints in rewritten_query (basin type / mounting) when not already present
    rq = (filters.rewritten_query or "").lower()
    hints: list[str] = []
    basin = profile.get("basin_type")
    if basin and basin in _BASIN_TYPE_HINTS and _BASIN_TYPE_HINTS[basin] not in rq:
        if not getattr(filters, "category_canonical", None):
            hints.append(_BASIN_TYPE_HINTS[basin])
    mounting = profile.get("mounting")
    if mounting and mounting in _MOUNTING_HINTS and _MOUNTING_HINTS[mounting] not in rq:
        hints.append(_MOUNTING_HINTS[mounting])
    style = profile.get("style")
    if style and str(style).lower() not in rq:
        hints.append(str(style))
    if hints:
        base = (filters.rewritten_query or "").strip()
        filters.rewritten_query = f"{base} {' '.join(hints)}".strip()

    return filters


def format_profile_for_extractor(profile: dict | None) -> str:
    """Short block injected into the filter-extractor system prompt."""
    lines = _profile_lines(profile)
    if not lines:
        return ""
    return (
        "KNOWN CUSTOMER PREFERENCES (from earlier turns — carry into filters "
        "unless the customer clearly changes them this turn):\n"
        + "\n".join(f"- {line}" for line in lines)
        + "\n"
    )


def profile_instruction_for_turn(profile: dict | None) -> str:
    """Prompt snippet for the QA chain (mirrors advisor profile_note)."""
    lines = _profile_lines(profile)
    if not lines:
        return ""
    return (
        "\nCUSTOMER PROFILE (sticky prefs from earlier turns):\n"
        + "\n".join(f"- {line}" for line in lines)
        + "\nUse these to prioritise matching products from CONTEXT. "
        "A customer who preferred matte black earlier should not get chrome "
        "options unless they now ask for chrome. A small-bathroom customer "
        "should prefer compact / wall-hung / space-saving options unless they "
        "now ask otherwise.\n"
    )


def _profile_lines(profile: dict | None) -> list[str]:
    if not profile:
        return []
    lines: list[str] = []
    for key, label in _PROFILE_LABELS.items():
        val = profile.get(key)
        if val is None or str(val).strip() == "":
            continue
        if key == "budget_max":
            try:
                lines.append(f"{label}: ₹{int(val):,}")
            except (TypeError, ValueError):
                lines.append(f"{label}: {val}")
        elif key == "space" and str(val).lower() in ("small", "compact"):
            lines.append(f"{label}: compact / small")
        else:
            lines.append(f"{label}: {val}")
    return lines
