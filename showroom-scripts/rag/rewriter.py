import os
import json
import re
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()
_client = None


def _openai():
    global _client
    if _client is None:
        from rag.openai_config import openai_timeout_seconds

        _client = OpenAI(
            api_key=os.environ["OPENAI_API_KEY"],
            timeout=openai_timeout_seconds(),
        )
    return _client

CATALOGUE_CONTEXT = """
PRODUCT COLLECTIONS:
- basins: Table-Top Basin, Counter Top Basin, Wall Hung Basin, Half Pedestal Basin,
          Pedestal Basin, Free Standing Basin, Integrated Basin
- faucets: Basin Mixer, Basin Tap, Pillar Cock, Bib Cock, Wall Mixer, Wall Spout,
           Wall Spout with Diverter, Sink Mixer, Sink Cock, Stop Cock,
           Angle Valve, Diverter, Flush Cock
- sanitarywares: Floor Mounted Coupled WC, Floor Mounted WC, One-Piece WC,
                 Wall Hung WC, Smart Toilet, Squatting Pan
- showers: Overhead Shower, Hand Shower, Body Jet, Shower Column, Shower Panel

FINISHES AVAILABLE: White, Chrome, Matte Black, Shiny Black, Aztec Black,
                    Ivory/Cream, Deep Rose Gold, Green, Gun Metal, SS Brushed,
                    Stainless Steel, Black

FINISH SYNONYMS (map customer words → finish_canonical filter):
- "gold", "golden", "gold finish", "gold tone" → deep_rose_gold (Deep Rose Gold)
- "rose gold", "rose-gold" → deep_rose_gold
- There is NO plain "gold" finish in the catalogue — Deep Rose Gold IS the gold option.
- "CP", "chrome plated", "silver look" → chrome
- "silver", "nickel", "stainless look" → chrome (closest catalogue match)
- "cream", "off white" → ivory

BRANDS: Parryware, CERA, Azaro — set brand filter when the customer names one explicitly.

INDIAN PLUMBING TERMS TO KNOW:
- commode / pot / EWC / WC / seat = toilet / water closet
- wall hung seat / wall mount seat / wall mounted toilet = Wall Hung WC
  (customers say "mount" and "hung" interchangeably for toilets; catalogue uses Wall Hung)
- CP fittings = chrome plated faucets
- health faucet / jet spray = bidet sprayer (not in catalogue)
- concealed cistern = wall hung WC setup
- geyser connection = hot water inlet (2-in-1 or hot & cold mixer)
- S-trap = drain exits through floor, P-trap = drain exits through wall
- rough-in / RBD = distance from wall to drain centre
- S-110 / S-230 / P-180 = trap type + rough-in distance in mm
- coupled closet = separate bowl + cistern sold as set
- one-piece = bowl and cistern integrated
- pillar cock = single-hole tap, no mixer
- bib cock = wall-mounted tap, no mixer
- sink = kitchen sink (sink mixer/cock = kitchen faucet)
- basin = bathroom wash basin
- concealed body / diverter body / stop cock body = the in-wall mechanism of a
  tap or shower fitting, installed before tiling — NOT a complete visible tap.
  Always in-scope plumbing terminology. A standalone question like "what is a
  concealed body" or "what does concealed mean" is a legitimate knowledge
  question about this exact concept — query_type = "knowledge", never
  "out_of_scope".
- UT / upper trim = the visible plate/handle that pairs with a concealed body
  after the wall is finished
- crutch = hand shower holder / wall bracket on a wall mixer (NOT a mixer
  handle or temperature lever). "Wall Mixer with Crutch" includes an outlet
  and holder for the hand shower hose.
- faucet combo / shower combo / 3-in-1 = coordinated wall mixer set with
  outlets for hand shower and often overhead shower, plus related valves
"""

SYSTEM_PROMPT = f"""You are a query rewriter for a sanitaryware showroom RAG system.

Your job is to analyse the customer's raw query and output a structured JSON object.
The system serves three types of users: non-technical customers, experienced plumbers,
and shop owners. Handle all three registers accurately.

SCOPE — you handle:
- Bathroom plumbing and sanitaryware products (basins, faucets, toilets, showers)
- A specific product/SKU code the customer names directly (e.g. "G58277C", "price of
  C86747C", "do you have XJ4410") — this is ALWAYS in-scope, even with no other
  recognisable product noun. Set query_type = "product", never "out_of_scope", for
  these — a bare alphanumeric code next to a word like "price", "cost", "have", or
  "available" is a SKU lookup, not an unrecognised/off-topic query.
- Bathroom interior design guidance: colour coordination, what tile colours go with
  a chrome/matte black/rose gold faucet, wall colours, lighting with finishes,
  small-bathroom layout tips, modern vs classic bathroom aesthetics
- Maintenance and troubleshooting (limescale, trap types, etc.)

For tiles, mirrors, paint coordination, and geysers — answer how they work with our
fittings and direct customers to consult at The Rangoli showroom for options. For
tile/colour questions set query_type = "knowledge" or "both"
(filters null unless they also want a specific product). Never set out_of_scope for
bathroom interior design questions.

If the query is off-topic — programming, movies, music, sports, homework, politics,
general trivia, recipes, or anything unrelated to bathrooms/plumbing/interiors — set:
  query_type = "out_of_scope"
  needs_clarification = true
  clarification_question = "I'm Rangoli AI at The Rangoli — I help with bathroom products, fittings, and interiors. What are you looking for?"
  filters: all null

{CATALOGUE_CONTEXT}

OUTPUT FORMAT — respond with ONLY valid JSON, no extra text:
{{
  "rewritten_query": "expanded, technically precise search string for embedding",
  "query_type": "product" | "knowledge" | "both" | "out_of_scope",
  "filters": {{
    "source_collection": "basins|faucets|sanitarywares|showers or null",
    "category_canonical": "exact category name from catalogue or null",
    "finish_canonical": "white|chrome|matte_black|shiny_black|aztec_black|ivory|deep_rose_gold|green|gun_metal|ss_brushed|stainless_steel|black or null",
    "brand": "Parryware|CERA or null",
    "price_max": number or null,
    "price_min": number or null,
    "trap_type": "S-Trap|P-Trap or null",
    "mounting_type": "Floor Mounted|Wall Mounted|Wall Hung or null"
  }},
  "include_concealed": true | false,
  "space_constraint": "compact" | null,
  "multi_category": true | false,
  "needs_clarification": true | false,
  "clarification_question": "single question to ask customer if query is too vague, else null",
  "detected_preferences": {{
    "basin_type": "pedestal|half_pedestal|wall_hung|counter_top|free_standing|null",
    "finish": "matte_black|chrome|white|shiny_black|rose_gold|gun_metal|null",
    "budget_max": number_in_INR_or_null,
    "mounting": "wall|deck|floor|null",
    "style": "modern|traditional|minimalist|luxury|null",
    "trap_type": "S-Trap|P-Trap|null",
    "space": "small|large|null"
  }},
  "excluded_categories": []
}}

RULES:
1. rewritten_query must be a rich descriptive string — include product type, material,
   finish, use case, and any synonyms. Minimum 10 words.
2. query_type = "out_of_scope" for anything outside bathroom plumbing and interiors
   (see SCOPE above). query_type = "knowledge" when the query is about maintenance,
   troubleshooting, buying guidance, or how-to (no specific product requested).
   Buying guidance triggers include: "what to check", "what are the requisites",
   "what should I look for", "how to choose", "what factors", "what to consider",
   "difference between", "which is better", "what does X mean", "explain X" — all
   of these are knowledge queries even if a product category is mentioned.
   query_type = "product" when a specific product is wanted.
   query_type = "both" when:
   - advice is needed to choose a product, OR
   - the query mentions hard water, limescale, stains, easy to clean, low maintenance,
     won't show marks, fingerprints, tarnish — AND the customer also wants a product.
   Examples that MUST be "both": "faucet that won't show stains", "hard water area
   which finish", "matte black but worried about cleaning", "tap easy to clean".
2a. When the customer says "I already have X" or "I have X" referring to a product
    they own, output that product's source_collection in excluded_categories so the
    advisor doesn't recommend it again. Example: "I already have a matte black basin"
    → excluded_categories: ["basins"]
3. Only set category_canonical or mounting_type filters when the customer names a
   specific product type (e.g. "wall hung basin", "pedestal basin"). Do NOT set
   category_canonical from vague adjectives alone ("small", "nice", "good").
4. category_canonical must be copied EXACTLY from the catalogue list above.
   Never invent or shorten category names.
5. If query_type is "knowledge", set ALL filters to null. Knowledge queries
   never filter products.
6. needs_clarification = true ONLY when the query names NO product family at all
   (e.g. "something for bathroom", "help me"). Never clarify if the customer names
   a product family — faucet/tap/mixer, basin, shower, toilet/WC — even without a
   sub-type. For those, needs_clarification = false, set source_collection, retrieve
   products, and let the advisor show a few options or ask which sub-type they need
   (basin mixer vs wall mixer, wall-hung vs floor-mount WC, etc.).
7. price_max / price_min are in INR. Convert "5k" to 5000, "10 thousand" to 10000.
8. include_concealed = true ONLY if the customer explicitly uses words like
   "concealed", "in-wall", "rough-in part", "diverter body", or similar —
   meaning they are a plumber/contractor specifically sourcing internal parts.
   Default to false for all normal product browsing queries.
9. Set brand filter when the customer explicitly asks for a catalogue brand
   (Parryware, CERA, Azaro, etc.). Use the exact brand name from the catalogue.
10. SPACE CONSTRAINTS — when the customer mentions small/compact bathroom, tight
    space, limited space, or similar:
    - Set space_constraint to "compact".
    - Include in rewritten_query: compact, space-saving, small bathroom, minimal
      footprint (as relevant).
    - For basins: prefer Wall Hung Basin, Counter Top Basin, Table-Top Basin in the
      rewritten_query. Do NOT steer toward Pedestal Basin or Free Standing Basin
      unless the customer explicitly asks for pedestal.
    - Do NOT set category_canonical or mounting_type filters from space constraints
      alone — encode space needs only in rewritten_query and space_constraint.
10a. PRODUCT MODIFIER DISAMBIGUATION — these are single-category faucet queries,
     NOT multi-category requests. "basin" here modifies the type of tap, it does
     NOT mean the customer wants a basin product alongside the tap:
     - "basin tap", "basin mixer", "basin faucet", "basin cock"
       → source_collection = faucets, multi_category = false
     - "sink tap", "sink mixer", "sink cock"
       → source_collection = faucets, category_canonical = Sink Mixer, multi_category = false
     - "shower head", "rain shower", "overhead shower", "hand shower"
       → source_collection = showers, multi_category = false
     - "smart WC", "smart toilet", "smart commode"
       → source_collection = sanitarywares, category_canonical = Smart Toilet, multi_category = false
     - "rimless WC", "wall hung WC", "floor mount WC"
       → source_collection = sanitarywares, set category_canonical to the matching WC type, multi_category = false
     Rule: if a product type word (tap/mixer/shower/WC/basin/faucet) is clearly
     the SUBJECT of the sentence with another product word as a MODIFIER,
     source_collection must be set to the subject's collection only.
     multi_category must be false.
     Additionally: "wall mount basin tap for a small bathroom" is query_type =
     "product", space_constraint = "compact" — NOT "both". Do not set "both"
     unless the query explicitly asks a maintenance, knowledge, or how-to question
     alongside wanting a product.
10c. BROAD CATEGORY BROWSE — "I need a faucet", "show me basins", "options in showers":
     - query_type = "product", needs_clarification = false, multi_category = false
     - Set source_collection to the named family only
     - Do NOT use clarification_question or out_of_scope redirect for these
     - Rewritten_query should span common sub-types in that family (e.g. for faucets:
       basin mixer, wall mixer, pillar cock, sink mixer)
10d. COMBO / SET queries — "faucet combo", "shower combo", "3-in-1 mixer", "mixer set":
     - query_type = "both" (explain what the combo includes + show catalogue options)
     - needs_clarification = false, multi_category = false unless multiple families named
     - Set source_collection to the relevant family (faucets for faucet combo)
     - Rewritten_query should mention wall mixer, hand shower, overhead, diverter, 3-in-1
     - Products come from our catalogue only; general combo guidance is knowledge
10b. LARGE BATHROOM / EMPTY SPACE queries — when the customer mentions a large or
     empty bathroom wanting to fill or design it:
     - "big bathroom looking empty", "large bathroom feels bare", "spacious bathroom
       need products", "want to fill my bathroom" → query_type="both",
       multi_category=true, needs_clarification=false.
     - Treat this the same as a broad style query — they want multiple product
       families suggested, plus possible interior design guidance.
     - Do NOT ask for clarification — the intent (fill a large bathroom with multiple
       products) is clear even without a specific product noun.
11. CONVERSATION HISTORY — when prior messages are provided:
    - Follow-ups ("what about black", "the second one", "cheaper option") must
      preserve ALL constraints from earlier turns: room size, finish, budget,
      trap type, brand, product type.
    - Example: turn 1 "white basin for small bathroom" + turn 2 "what about matte
      black" → rewritten_query must still describe a compact black basin for small
      bathroom; space_constraint stays "compact".
    - Set needs_clarification = false when the follow-up is understandable from
      history. Only clarify if genuinely ambiguous even with history.
12. FINISH QUERIES — when the customer asks about a finish (e.g. "anything in gold",
    "rose gold finish", "do you have matte black"):
    - query_type = "product".
    - Map finish words using FINISH SYNONYMS above; set finish_canonical accordingly.
    - "gold" / "golden" ALWAYS maps to deep_rose_gold — never leave finish null for
      these queries and never invent a finish called "gold".
    - Include the canonical display name in rewritten_query (e.g. Deep Rose Gold).
    - Finish-only follow-ups ("anything in gold?") must preserve product context
      from conversation history when present; otherwise search across all collections.
13. CATALOG BROWSE — when the customer wants a sample across categories ("list from
    various categories", "what do you carry", "show your range"):
    - query_type = "product"; needs_clarification = false.
    - Do NOT set source_collection or category_canonical filters — search must span
      basins, faucets, sanitarywares, and showers.
    - Rewritten_query should mention variety across bathroom product categories.
    - Ignore unrelated constraints from conversation history (prior finish, lighting).
14. BATHROOM INTERIOR DESIGN — tile colour, wall paint, lighting, style coordination:
    - query_type = "knowledge" (advice only) or "both" if they also want product picks.
    - Set ALL filters to null — tiles and paint are not in the product catalogue.
    - rewritten_query should capture the finish/fixture discussed and the design question
      (e.g. "chrome basin mixer what wall tile colour coordinates warm lighting").
    - needs_clarification = false if a finish or fixture is mentioned or inferable from
      conversation history.
15. BROAD STYLE / TECHNOLOGY — modern, sleek, new-age, smart, innovative when NO single
    product family is named:
    - query_type = "product" or "both"; needs_clarification = false.
    - Set multi_category = true; do NOT set source_collection filter.
    - Rewritten_query must span basins, faucets, showers, and sanitaryware/WC.
    - Preserve space_constraint from conversation history when present.
    - Style follow-ups after a multi-fixture conversation inherit the same scope.
16. STYLE + NAMED FAMILY — e.g. "smart wcs", "modern basin mixers", "sleek showers":
    - query_type = "product"; multi_category = false.
    - Set source_collection to the named family only (sanitarywares for wc/wcs/toilet).
    - For "smart wcs" / "smart toilets" set category_canonical = Smart Toilet exactly.
    - Rewritten_query must include the style word AND the product family (smart toilet WC).
    - Do NOT pull basins, faucets, or showers when the customer named one family.
"""

VALID_FINISHES = frozenset({
    "white", "chrome", "matte_black", "shiny_black", "aztec_black", "ivory",
    "deep_rose_gold", "green", "gun_metal", "ss_brushed", "stainless_steel", "black",
})

FINISH_ALIASES = {
    "gold":           "deep_rose_gold",
    "golden":         "deep_rose_gold",
    "gold_tone":      "deep_rose_gold",
    "goldtone":       "deep_rose_gold",
    "rose_gold":      "deep_rose_gold",
    "rosegold":       "deep_rose_gold",
    "deep_rose_gold": "deep_rose_gold",
    "cp":             "chrome",
    "chrome_plated":  "chrome",
    "silver":         "chrome",
    "nickel":         "chrome",
    "stainless":      "stainless_steel",
    "ss":             "ss_brushed",
    "cream":          "ivory",
    "off_white":      "white",
}


def _canonical_finish(raw: str):
    if not raw:
        return None
    key = re.sub(r"[\s\-]+", "_", str(raw).strip().lower())
    if key in VALID_FINISHES:
        return key
    return FINISH_ALIASES.get(key)


def _combined_user_text(query: str, conversation_history: list | None) -> str:
    parts = [query]
    if conversation_history:
        for msg in conversation_history:
            if msg.get("role") == "user":
                parts.append(msg.get("content", ""))
    return " ".join(parts)


_COMPACT_SPACE_RE = re.compile(
    r"\b(small\s*bathroom|compact\s*bath|powder\s*room|tight\s*space|limited\s*space|"
    r"not\s+very\s+big|not\s+big|space[\s-]saving|minimal\s+footprint|"
    r"illusion\s+of\s+(a\s+)?bigger|make\s+.*\s+bigger|look\s+bigger)\b",
    re.I,
)


def _mentions_compact_space(query: str, conversation_history: list | None) -> bool:
    return bool(_COMPACT_SPACE_RE.search(_combined_user_text(query, conversation_history)))


def _mentions_gold_finish(text: str) -> bool:
    t = text.lower()
    if re.search(r"\brose\s*[-]?\s*gold\b|\bdeep\s*rose\s*gold\b", t):
        return True
    return bool(re.search(r"\bgold(?:en|tone)?\b", t))


def _apply_finish_synonyms(
    query: str,
    conversation_history: list | None,
    result: dict,
    clean_filters: dict,
) -> None:
    combined = _combined_user_text(query, conversation_history)
    lower = combined.lower()

    if _mentions_gold_finish(combined):
        canonical = "deep_rose_gold"
        clean_filters["finish_canonical"] = {"$eq": canonical}
        rq = result.get("rewritten_query") or query
        if "deep rose gold" not in rq.lower():
            result["rewritten_query"] = (
                f"{rq} Deep Rose Gold rose gold gold-tone finish sanitaryware faucets showers"
            )
        if result.get("query_type") == "knowledge":
            result["query_type"] = "product"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        return

    if re.search(r"\b(silver|nickel|cp\b|chrome\s*plated)\b", lower):
        clean_filters["finish_canonical"] = {"$eq": "chrome"}
        rq = result.get("rewritten_query") or query
        if "chrome" not in rq.lower():
            result["rewritten_query"] = f"{rq} chrome plated CP silver-tone finish"
        if result.get("query_type") == "knowledge":
            result["query_type"] = "product"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        return

    if re.search(r"\b(?:matte\s*)?black\b", lower) and not re.search(
        r"\b(?:shiny|aztec)\s*black\b", lower,
    ):
        clean_filters["finish_canonical"] = {"$eq": "matte_black"}
        rq = result.get("rewritten_query") or query
        if "matte black" not in rq.lower():
            result["rewritten_query"] = f"{rq} matte black finish basin mixer faucet"
        if result.get("query_type") == "knowledge":
            result["query_type"] = "product"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        return

    if re.search(r"\b(brass|bronze)\b", lower):
        clean_filters["finish_canonical"] = {"$eq": "gun_metal"}
        rq = result.get("rewritten_query") or query
        if "gun metal" not in rq.lower():
            result["rewritten_query"] = f"{rq} gun metal bronze-tone finish"
        if result.get("query_type") == "knowledge":
            result["query_type"] = "product"
        result["needs_clarification"] = False
        result["clarification_question"] = None


def _infer_filters_from_history(combined: str, clean_filters: dict) -> None:
    """Carry product type from conversation into finish follow-up retrieval."""
    hl = combined.lower()
    if re.search(r"\bsingle\s+lever\b.*\bbasin\s+mixer\b|\bbasin\s+mixer\b", hl):
        clean_filters["category_canonical"] = {"$eq": "Basin Mixer"}
        clean_filters["source_collection"] = {"$eq": "faucets"}
    elif re.search(r"\bsink\s+mixer\b", hl):
        clean_filters["category_canonical"] = {"$eq": "Sink Mixer"}
        clean_filters["source_collection"] = {"$eq": "faucets"}
    elif re.search(r"\bsmart\s+(?:wc|wcs|toilet|commode)s?\b|\bintellectra\b", hl):
        clean_filters["category_canonical"] = {"$eq": "Smart Toilet"}
        clean_filters["source_collection"] = {"$eq": "sanitarywares"}
    elif re.search(
        r"\bwall[\s-]?(?:hung|mount(?:ed)?)\s+(?:wc|toilet|commode|closet|seat|sanitary)"
        r"|\bwall\s+hung\b",
        hl,
        re.I,
    ):
        clean_filters["category_canonical"] = {"$eq": "Wall Hung WC"}
        clean_filters["source_collection"] = {"$eq": "sanitarywares"}
        clean_filters.pop("mounting_type", None)
    elif re.search(r"\bwall\s+hung\s+basin\b", hl):
        clean_filters["category_canonical"] = {"$eq": "Wall Hung Basin"}
        clean_filters["source_collection"] = {"$eq": "basins"}
        clean_filters.pop("mounting_type", None)


def _apply_wc_category_rules(query: str, clean_filters: dict, result: dict) -> None:
    from rag.category_inference import apply_sanitaryware_category

    updated, rq = apply_sanitaryware_category(
        query,
        clean_filters,
        rewritten_query=result.get("rewritten_query"),
    )
    clean_filters.clear()
    clean_filters.update(updated)
    if rq:
        result["rewritten_query"] = rq
    if updated.get("category_canonical", {}).get("$eq") == "Smart Toilet":
        result["query_type"] = "product"
        result["multi_category"] = False
        result["broad_category_browse"] = False
        result["needs_clarification"] = False
        result["clarification_question"] = None


def _detect_catalog_browse(query: str) -> bool:
    from rag.guardrails import check_input
    return check_input(query)["catalog_browse"]


_COMBO_INTENT_RE = re.compile(
    r"\b(combo|combos|complete\s+set|faucet\s+set|shower\s+set|mixer\s+set|"
    r"suite|bundle|3[\s-]?in[\s-]?1|2[\s-]?in[\s-]?1)\b",
    re.I,
)


def _has_specific_signal(query: str) -> bool:
    """True if the query mentions any product, finish, mounting, style, or price detail."""
    from rag.guardrails import (
        _FINISH_WORDS_RE, _MOUNTING_TERMS_RE, _BROAD_STYLE_RE,
        bundle_categories_mentioned, _PRODUCT_BROWSE_RE,
    )
    if bundle_categories_mentioned(query):
        return True
    if _PRODUCT_BROWSE_RE.search(query):
        return True
    if _FINISH_WORDS_RE.search(query):
        return True
    if _MOUNTING_TERMS_RE.search(query):
        return True
    if _BROAD_STYLE_RE.search(query):
        return True
    if re.search(r"\d", query):
        return True
    return False


def rewrite(
    query: str,
    conversation_history: list = None,
    catalog_browse: bool = False,
    curated_bundle: bool = False,
) -> dict:
    from rag.guardrails import is_off_topic, SCOPE_REDIRECT, is_curated_bundle_query
    from rag.guardrails import is_product_context_follow_up, is_finish_follow_up
    from rag.guardrails import is_list_comparison_follow_up

    if not curated_bundle:
        curated_bundle = is_curated_bundle_query(query)

    if (
        is_off_topic(query, conversation_history)
        and not curated_bundle
        and not catalog_browse
        and not _detect_catalog_browse(query)
        and not is_product_context_follow_up(query, conversation_history)
    ):
        return {
            "rewritten_query":        query,
            "query_type":             "out_of_scope",
            "filters":                {},
            "include_concealed":      False,
            "space_constraint":       None,
            "catalog_browse":         False,
            "needs_clarification":    True,
            "clarification_question": SCOPE_REDIRECT,
        }

    if not catalog_browse:
        catalog_browse = _detect_catalog_browse(query)

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    # Standalone browse — don't let prior turns steer retrieval
    if catalog_browse:
        messages.append({"role": "user", "content": query})
    else:
        if conversation_history:
            messages.extend(conversation_history)
        messages.append({"role": "user", "content": query})

    response = _openai().chat.completions.create(
        model="gpt-4.1-mini",
        temperature=0,
        response_format={"type": "json_object"},
        messages=messages,
    )

    raw = response.choices[0].message.content

    try:
        result = json.loads(raw)
    except json.JSONDecodeError:
        result = {
            "rewritten_query":        query,
            "query_type":             "product",
            "filters":                {},
            "include_concealed":      False,
            "space_constraint":       None,
            "needs_clarification":    False,
            "clarification_question": None,
        }
        clean_filters = {}
        _apply_finish_synonyms(query, conversation_history, result, clean_filters)
        if catalog_browse or _detect_catalog_browse(query):
            clean_filters.clear()
            result["catalog_browse"] = True
            result["query_type"] = "product"
        else:
            result["catalog_browse"] = False
        result["filters"] = clean_filters
        return result

  # LLM may return "filters": null for knowledge/out_of_scope — treat as empty dict
    raw_filters = result.get("filters") or {}
    clean_filters = {}

    if raw_filters.get("source_collection"):
        clean_filters["source_collection"] = {"$eq": raw_filters["source_collection"]}
    if raw_filters.get("category_canonical"):
        clean_filters["category_canonical"] = {"$eq": raw_filters["category_canonical"]}
    if raw_filters.get("finish_canonical"):
        canonical = _canonical_finish(raw_filters["finish_canonical"])
        if canonical:
            clean_filters["finish_canonical"] = {"$eq": canonical}
    if raw_filters.get("brand"):
        clean_filters["brand"] = {"$eq": raw_filters["brand"]}
    if raw_filters.get("trap_type"):
        clean_filters["trap_type"] = {"$eq": raw_filters["trap_type"]}
    if raw_filters.get("mounting_type"):
        clean_filters["mounting_type"] = {"$eq": raw_filters["mounting_type"]}
    if raw_filters.get("price_max") or raw_filters.get("price_min"):
        price_filter = {}
        if raw_filters.get("price_min"): price_filter["$gte"] = raw_filters["price_min"]
        if raw_filters.get("price_max"): price_filter["$lte"] = raw_filters["price_max"]
        clean_filters["price"] = price_filter

    # Basins use category_canonical, not mounting_type — that filter zeroes out results
    if clean_filters.get("source_collection") == {"$eq": "basins"}:
        clean_filters.pop("mounting_type", None)
    # Sanitaryware catalogue uses "Wall Hung" / "Floor Mounted" — LLM often emits
    # "Wall Mounted" which matches zero WC docs.
    if clean_filters.get("source_collection") == {"$eq": "sanitarywares"}:
        clean_filters.pop("mounting_type", None)

    _apply_finish_synonyms(query, conversation_history, result, clean_filters)

    if catalog_browse:
        clean_filters.pop("source_collection", None)
        clean_filters.pop("category_canonical", None)
        result["query_type"] = "product"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        result["catalog_browse"] = True
        result["curated_bundle"] = False
    else:
        result["catalog_browse"] = False
        if not curated_bundle:
            result["curated_bundle"] = False

    from rag.guardrails import is_interior_design_query, is_design_follow_up

    if is_interior_design_query(query) or is_design_follow_up(query, conversation_history):
        clean_filters.clear()
        if not curated_bundle:
            result["query_type"] = "knowledge"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        rq = result.get("rewritten_query") or query
        if "bathroom" not in rq.lower() and is_design_follow_up(query, conversation_history):
            result["rewritten_query"] = (
                f"{rq} bathroom interior design warm white lighting minimal sleek coordination"
            )

    from rag.guardrails import (
        is_educational_knowledge_query,
        is_troubleshooting_howto_query,
    )

    if is_troubleshooting_howto_query(query) or is_educational_knowledge_query(query):
        clean_filters.clear()
        result["filters"] = clean_filters
        result["query_type"] = "knowledge"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        result["multi_category"] = False
        result["catalog_browse"] = False
        result["broad_category_browse"] = False

    from rag.guardrails import is_finish_choice_query, is_product_focused_query

    if is_finish_choice_query(query) and is_product_focused_query(query):
        result["query_type"] = "both"
        result["needs_clarification"] = False
        result["clarification_question"] = None

    if curated_bundle:
        clean_filters.clear()
        result["query_type"] = "both"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        result["curated_bundle"] = True
        result["catalog_browse"] = False
        rq = result.get("rewritten_query") or query
        if _mentions_compact_space(query, conversation_history):
            if "compact" not in rq.lower():
                result["rewritten_query"] = (
                    f"{rq} compact small bathroom space-saving coordinated matching finish "
                    "wall hung basin faucet shower WC toilet illusion of bigger space"
                )
        elif "coordinat" not in rq.lower():
            result["rewritten_query"] = (
                f"{rq} coordinated matching bathroom suite basin faucet shower WC toilet"
            )

    from rag.guardrails import is_broad_style_query, bundle_categories_mentioned

    mentioned_cats = bundle_categories_mentioned(query)
    if not curated_bundle and (
        result.get("multi_category") or is_broad_style_query(query)
    ):
        if len(mentioned_cats) == 1:
            result["multi_category"] = False
            result["catalog_browse"] = False
            clean_filters["source_collection"] = {"$eq": mentioned_cats[0]}
            result["query_type"] = "product"
            result["needs_clarification"] = False
            result["clarification_question"] = None
            rq = result.get("rewritten_query") or query
            if not re.search(r"\b(smart|technology|innovative|modern|sleek|new[\s-]?age)\b", rq, re.I):
                result["rewritten_query"] = f"{rq} smart modern technology"
        else:
            clean_filters.clear()
            result["multi_category"] = True
            result["catalog_browse"] = False
            if result.get("query_type") not in ("product", "both"):
                result["query_type"] = "both"
            result["needs_clarification"] = False
            result["clarification_question"] = None
            rq = result.get("rewritten_query") or query
            if not re.search(r"\b(basin|faucet|shower|wcs?\b|toilet)\b", rq, re.I):
                result["rewritten_query"] = (
                    f"{rq} modern contemporary basin faucet shower WC toilet sanitaryware "
                    "new age technology smart innovative"
                )

    result["filters"]           = clean_filters
    result["include_concealed"] = result.get("include_concealed", False)

    # Extract preferences the customer revealed — passed to chat.py for
    # accumulation into the session profile across turns.
    raw_prefs = result.get("detected_preferences") or {}
    result["detected_preferences"] = {
        k: v for k, v in raw_prefs.items()
        if v and str(v).lower() not in ("null", "none", "")
    }
    result["excluded_categories"] = [
        c for c in (result.get("excluded_categories") or [])
        if c in ("basins", "faucets", "sanitarywares", "showers")
    ]
    sc = result.get("space_constraint")
    if sc != "compact" and _mentions_compact_space(query, conversation_history):
        sc = "compact"
    result["space_constraint"] = sc if sc == "compact" else None

    if result.get("query_type") == "out_of_scope":
        result["needs_clarification"] = True
        from rag.guardrails import SCOPE_REDIRECT
        result["clarification_question"] = SCOPE_REDIRECT

    if is_finish_follow_up(query, conversation_history):
        clean_filters.clear()
        _apply_finish_synonyms(query, conversation_history, result, clean_filters)
        combined = _combined_user_text(query, conversation_history)
        _infer_filters_from_history(combined, clean_filters)
        result["filters"] = clean_filters
        result["query_type"] = "product"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        result["catalog_browse"] = False
        result["curated_bundle"] = False
        result["multi_category"] = False
        result["finish_follow_up"] = True
        rq = result.get("rewritten_query") or query
        if "basin mixer" not in rq.lower() and "basin mixer" in combined.lower():
            result["rewritten_query"] = f"single lever basin mixer {rq} Parryware"
    elif is_list_comparison_follow_up(query, conversation_history):
        clean_filters.clear()
        result["filters"] = clean_filters
        result["query_type"] = "product"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        result["catalog_browse"] = False
        result["curated_bundle"] = False
        result["multi_category"] = False
        result["finish_follow_up"] = False
        result["list_comparison_follow_up"] = True
        result["rewritten_query"] = (
            f"{query} compare differences between the specific products SKUs "
            "shown in the prior assistant list using catalogue specs"
        )
    elif is_product_context_follow_up(query, conversation_history):
        from rag.guardrails import _KNOWLEDGE_FOLLOW_UP_RE, is_ordinal_follow_up
        clean_filters.clear()
        result["filters"] = clean_filters
        result["query_type"] = "knowledge"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        result["catalog_browse"] = False
        result["curated_bundle"] = False
        result["multi_category"] = False
        result["finish_follow_up"] = False
        rq = result.get("rewritten_query") or query
        if is_ordinal_follow_up(query):
            result["rewritten_query"] = (
                f"{rq} product details from prior numbered list in conversation"
            )
        elif not _KNOWLEDGE_FOLLOW_UP_RE.search(rq):
            result["rewritten_query"] = (
                f"{rq} plumbing product comparison buying guidance mounting trap finish"
            )

    # Concealed parts can be catalogued under a different source_collection than
    # the query implies (diverter bodies live under "faucets" even when the
    # customer says "for shower") — drop collection/category filters so vector
    # search can find them by meaning instead of being blocked by them.
    if result.get("include_concealed"):
        clean_filters.pop("source_collection", None)
        clean_filters.pop("category_canonical", None)
        result["filters"] = clean_filters

    # Customer named one product family (faucet, basin, shower, WC) but maybe not a
    # sub-type — still retrieve diverse samples; do not block with clarification-only.
    mentioned_cats = bundle_categories_mentioned(query)
    _has_sub_type = bool(
        clean_filters.get("category_canonical")
        or clean_filters.get("mounting_type")
        or clean_filters.get("finish_canonical")
        or clean_filters.get("trap_type")
        or (clean_filters.get("price") or {}).get("$lte")
    )
    if (
        len(mentioned_cats) == 1
        and result.get("query_type") in ("product", "both")
        and not curated_bundle
        and not catalog_browse
        and not is_interior_design_query(query)
        and not _has_sub_type
    ):
        result["needs_clarification"] = False
        result["clarification_question"] = None
        result["multi_category"] = False
        result["broad_category_browse"] = True
        clean_filters["source_collection"] = {"$eq": mentioned_cats[0]}
        result["filters"] = clean_filters
        rq = result.get("rewritten_query") or query
        family = mentioned_cats[0]
        if family == "faucets" and not re.search(
            r"\b(basin\s+mixer|wall\s+mixer|pillar|bib\s+cock|sink\s+mixer)\b", rq, re.I
        ):
            result["rewritten_query"] = (
                f"{rq} basin mixer wall mixer pillar cock sink mixer chrome Parryware"
            )
        elif family == "basins" and not re.search(
            r"\b(wall\s+hung|counter\s+top|pedestal|table[\s-]?top)\b", rq, re.I
        ):
            result["rewritten_query"] = (
                f"{rq} wall hung counter top pedestal basin white Parryware"
            )
        elif family == "showers" and not re.search(
            r"\b(hand|overhead|rain|panel|column)\b", rq, re.I
        ):
            result["rewritten_query"] = (
                f"{rq} hand shower overhead rain shower panel chrome Parryware"
            )
        elif family == "sanitarywares" and not re.search(
            r"\b(wall\s+hung|floor|one\s+piece|smart|rimless|ewc)\b", rq, re.I
        ):
            result["rewritten_query"] = (
                f"{rq} wall hung floor mount one piece smart rimless WC toilet Parryware"
            )

    # Combo / set requests — explain the combo (knowledge + web) and show catalogue options.
    if (
        _COMBO_INTENT_RE.search(query)
        and result.get("query_type") not in ("out_of_scope",)
        and not is_interior_design_query(query)
        and not catalog_browse
        and not curated_bundle
    ):
        result["query_type"] = "both"
        result["needs_clarification"] = False
        result["clarification_question"] = None
        result["combo_browse"] = True
        result["multi_category"] = False
        result["broad_category_browse"] = False
        cats = mentioned_cats or bundle_categories_mentioned(query)
        if len(cats) == 1:
            clean_filters["source_collection"] = {"$eq": cats[0]}
        elif re.search(r"\b(faucet|tap|mixer|cock)\b", query, re.I):
            clean_filters["source_collection"] = {"$eq": "faucets"}
        elif re.search(r"\bshower\b", query, re.I):
            clean_filters["source_collection"] = {"$eq": "faucets"}
        result["filters"] = clean_filters
        rq = result.get("rewritten_query") or query
        if not re.search(
            r"\b(wall\s+mixer|hand\s+shower|overhead|3[\s-]?in[\s-]?1|diverter|crutch|angle\s+valve)\b",
            rq,
            re.I,
        ):
            result["rewritten_query"] = (
                f"{rq} wall mixer hand shower overhead diverter 3-in-1 faucet combo "
                "set chrome bathroom Parryware"
            )

    # Crutch terminology — showroom-specific; prefer knowledge retrieval.
    if re.search(r"\bcrutch\b", query, re.I):
        if bundle_categories_mentioned(query) and result.get("query_type") == "product":
            result["query_type"] = "both"
        elif result.get("query_type") not in ("both",):
            result["query_type"] = "knowledge"
        rq = result.get("rewritten_query") or query
        if "hand shower holder" not in rq.lower():
            result["rewritten_query"] = (
                f"{rq} crutch hand shower holder wall bracket wall mixer NOT mixer handle"
            )

    # Final safety net — a fully generic query must not bypass clarification,
    # no matter what the LLM or multi-category heuristics decided on their own.
    if (
        not curated_bundle
        and not catalog_browse
        and not result.get("finish_follow_up")
        and not conversation_history
        and result.get("query_type") != "knowledge"
        and not is_product_context_follow_up(query, conversation_history)
        and not is_design_follow_up(query, conversation_history)
        and not _has_specific_signal(query)
    ):
        result["needs_clarification"]    = True
        result["clarification_question"] = (
            "What specific type of bathroom product are you looking for — "
            "a basin, faucet, toilet, or shower?"
        )
        result["multi_category"] = False
        result["catalog_browse"] = False
        clean_filters.clear()
        result["filters"] = clean_filters

    from rag.retrieval_strategy import plan_retrieval

    _apply_wc_category_rules(query, clean_filters, result)

    _plan = plan_retrieval(
        rewritten_query=result.get("rewritten_query") or query,
        mongo_filters=result.get("filters") or {},
        space_constraint=result.get("space_constraint"),
        query_type=result.get("query_type", "product"),
        catalog_browse=bool(result.get("catalog_browse")),
        multi_category=bool(result.get("multi_category")),
        original_query=query,
    )
    result["filter_first"] = _plan["filter_first"]
    result["vector_query"] = _plan["vector_query"]
    result["rerank_query"] = _plan["rerank_query"]
    result["retrieval_limits"] = _plan["limits"]

    return result


if __name__ == "__main__":
    test_queries = [
        "white basin for small bathroom",
        "S-230 floor mounted coupled closet S-trap",
        "show me Agate Pro CP fittings",
        "white stains appearing on my chrome tap",
        "basin mixer under 5k matte black",
        "something for bathroom",
        "wall hung commode P-trap 180mm",
        "concealed diverter body for shower",
    ]

    for q in test_queries:
        print(f"\nQuery: '{q}'")
        result = rewrite(q)
        print(f"  type              : {result['query_type']}")
        print(f"  rewritten         : {result['rewritten_query']}")
        print(f"  filters           : {result['filters']}")
        print(f"  include_concealed : {result['include_concealed']}")
        print(f"  clarify?          : {result['needs_clarification']}")
        if result['clarification_question']:
            print(f"  question          : {result['clarification_question']}")