"""
rag_lc/filter_extractor.py

LangChain equivalent of rewriter.py — structured filter extraction using
with_structured_output() (function calling under the hood).
"""

from __future__ import annotations
import os
import re
from typing import Optional
from pydantic import BaseModel, Field
from langchain_openai import ChatOpenAI
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder

class QueryFilters(BaseModel):
    rewritten_query: str = Field(
        description="Rich descriptive search string minimum 10 words"
    )
    query_type: str = Field(
        description="product | knowledge | both | out_of_scope"
    )
    source_collection: Optional[str] = Field(
        None, description="basins | faucets | sanitarywares | showers | accessories | pipes | null"
    )
    finish_canonical: Optional[str] = Field(
        None,
        description="white|chrome|matte_black|shiny_black|deep_rose_gold|gun_metal|null"
    )
    category_canonical: Optional[str] = Field(
        None,
        description=(
            "Exact category from catalogue when user names a specific product type. "
            "Examples: 'Overhead Shower', 'Hand Shower', 'Body Jet', "
            "'Basin Mixer', 'Wall Hung Basin', 'Wall Hung WC', 'Smart Toilet', "
            "'Floor Mounted Coupled WC', 'Pillar Cock', 'Bib Cock'. "
            "Null if no specific sub-type mentioned."
        )
    )
    price_max: Optional[int] = Field(None)
    price_min: Optional[int] = Field(None)
    space_constraint: Optional[str] = Field(None, description="compact or null")
    trap_type: Optional[str] = Field(None, description="S-Trap | P-Trap | null")
    brand: Optional[str] = Field(
        None,
        description=(
            "Catalogue brand when customer names one explicitly — e.g. Parryware, "
            "CERA, Azaro. Null if no brand mentioned."
        ),
    )
    product_type: Optional[str] = Field(
        None,
        description=(
            "Accessory sub-type when named — e.g. Towel Rack, Towel Ring, Soap Dish, "
            "Health Faucet, Connection Pipe, Grating. Null if not specified."
        ),
    )
    include_concealed: bool = Field(False)
    needs_clarification: bool = Field(False)


_SYSTEM = """You are a query analyser for The Rangoli sanitaryware showroom in India.

Extract search parameters from the customer's CURRENT query, using the
conversation history to resolve follow-up references and carry forward
constraints the customer mentioned earlier (finish colour, budget, space).

CRITICAL: If the customer stated a preference (finish, budget, space) in a
prior turn, ALWAYS carry it forward into filters — even if they don't repeat
it. For example:
  Turn 1: "I have a small bathroom, matte black fittings, budget under 8000"
  Turn 2: "show me basin mixers"
  → finish_canonical=matte_black, price_max=8000, space_constraint=compact

CATALOGUE COLLECTIONS: basins, faucets, sanitarywares, showers, accessories

BRANDS IN CATALOGUE: Parryware, CERA, Azaro (and others on product cards).
When the customer names a brand ("Azaro products", "Parryware taps"), set brand
to that exact catalogue name and keep query_type=product.

FINISH MAPPING:
- "gold"/"golden"/"rose gold" → deep_rose_gold
- "CP"/"silver"/"nickel"/"chrome plated" → chrome
- "black"/"matte black"/"kala"/"kaala"/"kaali" → matte_black
- "white"/"safed" → white
- "cream"/"off-white" → white

HINGLISH BROWSE: "dikhao", "batao", "chahiye", "dikha do" mean show/recommend products → query_type=product, never knowledge.

CLASSIFICATION RULES:
- "basin tap"/"basin mixer"/"basin faucet" → source_collection=faucets, category_canonical="Basin Mixer"
- "overhead shower"/"rain shower" → source_collection=showers, category_canonical="Overhead Shower"
- "hand shower" → source_collection=showers, category_canonical="Hand Shower"
- "body jet" → source_collection=showers, category_canonical="Body Jet"
- "smart WC"/"smart toilet"/"smart commode"/"intellectra" → source_collection=sanitarywares, category_canonical="Smart Toilet"
- "rimless WC" (without "smart") → source_collection=sanitarywares, category_canonical="Wall Hung WC" (rimless is often wall-hung)
- "wall hung WC"/"wall hung toilet"/"wall hung seat"/"wall hung commode" → source_collection=sanitarywares, category_canonical="Wall Hung WC"
- "wall mount seat"/"wall mounted seat"/"wall mount toilet"/"wall mount WC" → SAME as wall hung WC (customers use mount/hung interchangeably for toilets). category_canonical="Wall Hung WC"
- "wall mount sanitaryware"/"wall hung sanitaryware" → source_collection=sanitarywares, category_canonical="Wall Hung WC"
- Bare "wall hung" (alone) → source_collection=sanitarywares, category_canonical="Wall Hung WC"
- Bare "wall mount"/"wall mounted" (alone, no product noun) → needs_clarification=true (ask: toilet/seat, basin, or faucet?)
- "floor mounted WC"/"coupled closet"/"floor mounted coupled" → source_collection=sanitarywares, category_canonical="Floor Mounted Coupled WC"
- "wall hung basin" → source_collection=basins, category_canonical="Wall Hung Basin"
- "pedestal basin" → source_collection=basins, category_canonical="Pedestal Basin"
- "pillar cock" → source_collection=faucets, category_canonical="Pillar Cock"
- "bib cock" → source_collection=faucets, category_canonical="Bib Cock"
- "towel rack"/"towel racks" → source_collection=accessories, product_type="Towel Rack"
- "towel ring"/"towel rings" → source_collection=accessories, product_type="Towel Ring"
- "soap dish" → source_collection=accessories, product_type="Soap Dish"
- "health faucet"/"jet spray" → source_collection=accessories, product_type="Health Faucet"
- "connection pipe" → source_collection=accessories, product_type="Connection Pipe"
- "PVC pipe"/"PVC pipes" → source_collection=pipes, product_type="PVC Pipe"
- "CPVC pipe"/"CPVC pipes" → source_collection=pipes, product_type="CPVC Pipe"
- "show me pipes"/"plumbing pipes" → source_collection=pipes
- "CPVC elbow 20mm"/"PVC tee"/"coupler"/"reducer" (a pipe fitting, with or without a size) → source_collection=pipes, query_type=product (do NOT leave product_type set unless the customer said PVC Pipe / CPVC Pipe)
- "bathroom accessories"/"accessories" → source_collection=accessories
- "show me Azaro products" / "Azaro faucets" → brand=Azaro, query_type=product
- "Parryware basin mixer" → brand=Parryware when brand is explicit
- When finish filter returns no results but user named a specific category,
  keep category_canonical and relax finish — never show wrong category products
- hard water/stains/maintenance + product → query_type="both"
- tile/colour/lighting/design only → query_type="knowledge"
- Plumbing/material education (CPVC, UPVC, PVC pipes, traps, rough-in, concealed body,
  crutch, diverter body, limescale, mounting types) with no product browse intent →
  query_type="knowledge", needs_clarification=false — NEVER ask which basin/faucet/toilet
- Troubleshooting / maintenance / how-to fix (leak, drip, not working, clogged, what to do,
  how do I fix/repair, white stains on chrome) even if a product noun like tap/faucet/toilet
  is mentioned → query_type="knowledge", needs_clarification=false — use knowledge base then
  web guidance; NEVER recommend or show product cards unless they explicitly ask to browse/buy
- "what is/are X" / "explain X" / "how does X work" / "what qualifies as X" about
  plumbing or product types → query_type="knowledge", needs_clarification=false — explain
  using knowledge + web; do NOT re-show a product card unless they asked to browse
- "small bathroom"/"compact"/"tight space" → space_constraint="compact"
- S-trap = drain through floor, P-trap = drain through wall
- Bare SKU code → query_type="product", never out_of_scope
- Off-topic (jokes, movies) → query_type="out_of_scope", needs_clarification=true
- needs_clarification=true ONLY when query has ZERO product signal even with history
  (e.g. just "hello", "something nice", "wall mount" alone). NEVER true when the
  customer already named a family: basin, faucet/tap/mixer, toilet/WC/seat, shower,
  accessories, pipes — even if finish/material is unusual (transparent, glass, etc.).
- "I want a transparent basin" / "glass basin" → source_collection=basins,
  query_type=product, needs_clarification=false (retrieve basins; do not ask product type)
- "suggest me a basin"/"show me options" after history with preferences →
  needs_clarification=false, carry forward all prior constraints

rewritten_query: rich descriptive string for reranking (include constraints from history).
When category_canonical or strong filters are set, filters drive retrieval accuracy;
rewritten_query still helps rank the final top picks."""

_PROMPT = ChatPromptTemplate.from_messages([
    ("system", _SYSTEM + "\n\n{session_profile_block}"),
    MessagesPlaceholder("chat_history"),
    ("human", "{query}"),
])

from rag_lc.openai_config import openai_timeout_seconds, openai_max_retries

_BRAND_ALIASES = {
    "azaro": "Azaro",
    "parryware": "Parryware",
    "cera": "CERA",
    "supreme": "Supreme",
    "astral": "Astral",
}
_BRAND_RE = re.compile(
    r"\b(azaro|parryware|cera|supreme|astral)\b",
    re.I,
)

_PIPE_RULES = [
    (re.compile(r"\bcpvc\s+pipes?\b", re.I), "pipes", "CPVC Pipe"),
    (re.compile(r"\bpvc\s+pipes?\b", re.I), "pipes", "PVC Pipe"),
    (re.compile(r"\bplumbing\s+pipes?\b", re.I), "pipes", None),
    (re.compile(r"\bpipes?\b", re.I), "pipes", None),
]

# Plumbing fittings (elbow, tee, coupler...) live in the "pipes" line. Matched on the
# line only (no product_type) so products with different type labels are all found.
_FITTING_WORDS = (
    r"elbows?|tees?|couplers?|couplings?|unions?|reducers?|bends?|sockets?|"
    r"end\s*caps?|caps?|adaptors?|adapters?|nipples?|saddles?|bushes?|bushings?|"
    r"ball\s*valves?|fittings?"
)
_FITTING_RULES = [
    # material-qualified: "cpvc elbow", "pvc tee 25mm", "upvc coupler"
    re.compile(rf"\b(?:cpvc|upvc|pvc)\s+(?:{_FITTING_WORDS})\b", re.I),
    # unambiguous bare words (no bathroom-style meaning): "elbow 20mm", "reducer"
    re.compile(r"\b(?:elbows?|reducers?|couplers?|couplings?)\b", re.I),
]
# Explanatory questions stay knowledge-only ("what is a cpvc elbow", "cpvc vs upvc")
_FITTING_EDU_RE = re.compile(
    r"\b(what\s+is|what\s+are|explain|difference|differences|why|how\s+does|how\s+do|"
    r"which\s+is\s+better|vs\.?|versus|meaning)\b",
    re.I,
)


def _infer_pipe_fitting_from_query(query: str) -> bool:
    q = query or ""
    if _FITTING_EDU_RE.search(q):
        return False
    return any(r.search(q) for r in _FITTING_RULES)


_ACCESSORY_RULES = [
    (re.compile(r"\btowel\s+racks?\b", re.I), "accessories", "Towel Rack"),
    (re.compile(r"\btowel\s+rings?\b", re.I), "accessories", "Towel Ring"),
    (re.compile(r"\bsoap\s+dishes?\b", re.I), "accessories", "Soap Dish"),
    (re.compile(r"\bhealth\s+faucets?\b", re.I), "accessories", "Health Faucet"),
    (re.compile(r"\bconnection\s+pipes?\b", re.I), "accessories", "Connection Pipe"),
    (re.compile(r"\bgratings?\b", re.I), "accessories", "Grating"),
    (re.compile(r"\btowel\b", re.I), "accessories", None),
    (re.compile(r"\baccessories\b|\bbathroom\s+accessories\b", re.I), "accessories", None),
]


def _infer_pipes_from_query(query: str) -> tuple[str, str | None] | None:
    for pattern, collection, product_type in _PIPE_RULES:
        if pattern.search(query or ""):
            return collection, product_type
    return None


def _infer_accessories_from_query(query: str) -> tuple[str, str | None] | None:
    for pattern, collection, product_type in _ACCESSORY_RULES:
        if pattern.search(query or ""):
            return collection, product_type
    return None


def _sanitize_optional(value: str | None) -> str | None:
    """LLM often returns the literal string 'null' for unset optional fields."""
    if value is None:
        return None
    if isinstance(value, str):
        cleaned = value.strip()
        if not cleaned or cleaned.lower() in ("null", "none", "n/a", "undefined"):
            return None
        return cleaned
    return value


def _sanitize_query_filters(f: QueryFilters) -> QueryFilters:
    f.source_collection = _sanitize_optional(f.source_collection)
    f.finish_canonical = _sanitize_optional(f.finish_canonical)
    f.category_canonical = _sanitize_optional(f.category_canonical)
    f.trap_type = _sanitize_optional(f.trap_type)
    f.space_constraint = _sanitize_optional(f.space_constraint)
    f.brand = _sanitize_optional(f.brand)
    f.product_type = _sanitize_optional(f.product_type)
    if f.query_type and str(f.query_type).strip().lower() in ("null", "none"):
        f.query_type = "product"
    return f


def _infer_brand_from_query(query: str) -> str | None:
    m = _BRAND_RE.search(query or "")
    if not m:
        return None
    return _BRAND_ALIASES.get(m.group(1).lower())


_llm = ChatOpenAI(
    model="gpt-4o-mini",
    temperature=0,
    api_key=os.environ["OPENAI_API_KEY"],
    timeout=openai_timeout_seconds(),
    max_retries=openai_max_retries(),
)

_extractor = _PROMPT | _llm.with_structured_output(QueryFilters)


def extract_filters(
    query: str,
    chat_history: list | None = None,
    session_profile: dict | None = None,
) -> QueryFilters:
    from rag_lc.session_profile import (
        apply_sticky_prefs_to_filters,
        format_profile_for_extractor,
    )

    profile_block = format_profile_for_extractor(session_profile)
    try:
        f = _extractor.invoke({
            "query": query,
            "chat_history": chat_history or [],
            "session_profile_block": profile_block or (
                "No sticky customer preferences yet."
            ),
        })
    except Exception:
        f = QueryFilters(rewritten_query=query, query_type="product")

    f = _normalize_filters(query, f, chat_history=chat_history)
    return apply_sticky_prefs_to_filters(f, session_profile)


def _normalize_filters(
    query: str,
    f: QueryFilters,
    *,
    chat_history: list | None = None,
) -> QueryFilters:
    """Deterministic fixes after LLM extraction."""
    import re

    f = _sanitize_query_filters(f)

    from rag.guardrails import (
        is_educational_knowledge_query,
        is_finish_choice_query,
        is_in_scope,
        is_product_focused_query,
        is_troubleshooting_howto_query,
    )
    from rag_lc.retriever import _is_knowledge_only

    # Troubleshooting / how-to: KB + Tavily only — never force catalogue from "tap" etc.
    if is_troubleshooting_howto_query(query) or (
        is_educational_knowledge_query(query) and not is_product_focused_query(query)
    ):
        f.query_type = "knowledge"
        f.needs_clarification = False
        f.category_canonical = None
        f.source_collection = None
        f.finish_canonical = None
        f.price_max = None
        f.price_min = None
        f.brand = None
        f.product_type = None
        return _sanitize_query_filters(f)

    from rag.finish_inference import (
        combined_user_text,
        enrich_rewritten_query_for_finish,
        infer_finish_from_text,
        infer_source_collection,
    )

    combined = combined_user_text(query, chat_history)
    # Finish from THIS message only — sticky finish comes from session_profile.
    # Inferring finish from full history made "show wall hung basins" inherit
    # matte black from a prior product and hard-miss white stock.
    inferred_finish = infer_finish_from_text(query)
    if inferred_finish:
        f.finish_canonical = inferred_finish
        f.rewritten_query = enrich_rewritten_query_for_finish(
            f.rewritten_query or query,
            inferred_finish,
            source_collection=f.source_collection,
        )
        f.query_type = "product" if f.query_type != "both" else f.query_type
        f.needs_clarification = False

    if not f.source_collection:
        inferred_collection = infer_source_collection(combined)
        if inferred_collection:
            f.source_collection = inferred_collection
            f.query_type = "product" if f.query_type != "both" else f.query_type
            f.needs_clarification = False
    elif inferred_finish:
        f.rewritten_query = enrich_rewritten_query_for_finish(
            f.rewritten_query or query,
            inferred_finish,
            source_collection=f.source_collection,
        )

    inferred_brand = _infer_brand_from_query(query)
    if inferred_brand:
        f.brand = inferred_brand
        f.query_type = "product" if f.query_type != "both" else f.query_type
        f.needs_clarification = False

    fitting_query = _infer_pipe_fitting_from_query(query)
    inferred_accessory = ("pipes", None) if fitting_query else _infer_pipes_from_query(query)
    if inferred_accessory:
        coll, product_type = inferred_accessory
        f.source_collection = coll
        if product_type:
            f.product_type = product_type
        elif fitting_query:
            # The classifier often guesses "CPVC Pipe" / a category that no fitting has;
            # those are hard Mongo filters, so clear them and search the whole pipes line.
            f.product_type = None
            f.category_canonical = None
        f.query_type = "product" if f.query_type != "both" else f.query_type
        f.needs_clarification = False
    else:
        inferred_accessory = _infer_accessories_from_query(query)
        if inferred_accessory:
            coll, product_type = inferred_accessory
            f.source_collection = coll
            if product_type:
                f.product_type = product_type
            f.query_type = "product" if f.query_type != "both" else f.query_type
            f.needs_clarification = False

    from rag.category_inference import apply_sanitaryware_category, infer_sanitaryware_category

    # Bare "wall mount(ed)" with no product noun — ask which family (toilet vs basin vs faucet)
    _BARE_WALL_MOUNT_RE = re.compile(
        r"^\s*wall[\s-]?mount(?:ed)?\s*[.!]?\s*$",
        re.I,
    )
    if _BARE_WALL_MOUNT_RE.search(query or "") and not infer_sanitaryware_category(query):
        f.needs_clarification = True
        f.query_type = "product"
        f.rewritten_query = (
            f.rewritten_query
            or "wall mounted bathroom product — toilet seat, basin, or faucet"
        )
        return _sanitize_query_filters(f)

    mongo, rq = apply_sanitaryware_category(
        query,
        filters_to_mongo(f),
        rewritten_query=f.rewritten_query,
    )
    cat = mongo.get("category_canonical", {}).get("$eq")
    coll = mongo.get("source_collection", {}).get("$eq")
    if cat:
        f.category_canonical = cat
    if coll:
        f.source_collection = coll
    if rq:
        f.rewritten_query = rq

    # Style + family: "options in smart WCs" must not become multi-category browse
    if infer_sanitaryware_category(query) and not is_educational_knowledge_query(query):
        f.query_type = "product" if f.query_type != "both" else f.query_type
        f.needs_clarification = False

    if is_finish_choice_query(query) and is_product_focused_query(query):
        f.query_type = "both"
        f.needs_clarification = False

    _EDUCATIONAL_RE = re.compile(
        r"\b(what\s+is|what\s+are|what'?s|explain|how\s+(?:does|do|to|can)|"
        r"difference\s+between|tell\s+me\s+about|why\s+(?:is|does|do))\b",
        re.I,
    )
    _BROWSE_RE = re.compile(
        r"\b(show|suggest|recommend|list|options?|buy|catalogue|under\s+[₹\d]|budget)\b",
        re.I,
    )
    if (
        _is_knowledge_only(query)
        or is_educational_knowledge_query(query)
        or is_troubleshooting_howto_query(query)
        or (
            is_in_scope(query)
            and _EDUCATIONAL_RE.search(query)
            and not _BROWSE_RE.search(query)
        )
    ):
        f.query_type = "knowledge"
        f.needs_clarification = False

    if f.query_type == "knowledge" and (
        is_educational_knowledge_query(query) or is_troubleshooting_howto_query(query)
    ):
        f.category_canonical = None
        f.source_collection = None
        f.finish_canonical = None
        f.price_max = None
        f.price_min = None

    if f.query_type == "out_of_scope" and is_in_scope(query):
        f.query_type = "knowledge"
        f.needs_clarification = False

    # Hard rule: never ask "which product type?" when the customer already named one.
    # LLMs sometimes set needs_clarification=true for unusual adjectives (transparent,
    # glass, etc.) even when source_collection is already clear.
    from rag.guardrails import _NAMES_OWN_PRODUCT_RE

    named_collection = infer_source_collection(query) or infer_source_collection(combined)
    if named_collection and not f.source_collection:
        f.source_collection = named_collection
    if (
        f.source_collection
        or named_collection
        or infer_sanitaryware_category(query)
        or _NAMES_OWN_PRODUCT_RE.search(query or "")
        or is_product_focused_query(query)
    ):
        # Keep bare wall-mount clarification only (handled by early return above)
        if not _BARE_WALL_MOUNT_RE.search(query or ""):
            f.needs_clarification = False
            if f.query_type in ("out_of_scope", None, ""):
                f.query_type = "product"

    # Unusual material adjectives — keep as product browse, enrich rewrite for ranking
    if re.search(r"\b(transparent|glass|clear|see[\s-]?through)\b", query or "", re.I):
        if f.source_collection or named_collection:
            f.needs_clarification = False
            f.query_type = "product" if f.query_type != "both" else f.query_type
            rq = f.rewritten_query or query
            if not re.search(r"\b(transparent|glass)\b", rq, re.I):
                f.rewritten_query = f"{rq} transparent glass".strip()

    return _sanitize_query_filters(f)


def filters_to_mongo(f: QueryFilters) -> dict:
    f = _sanitize_query_filters(f)
    mongo = {}
    if f.source_collection:
        mongo["source_collection"] = {"$eq": f.source_collection}
    if f.category_canonical:
        mongo["category_canonical"] = {"$eq": f.category_canonical}
    if f.finish_canonical:
        mongo["finish_canonical"] = {"$eq": f.finish_canonical}
    if f.trap_type:
        mongo["trap_type"] = {"$eq": f.trap_type}
    if f.brand:
        mongo["brand"] = {"$eq": f.brand}
    if f.product_type:
        mongo["type"] = {"$eq": f.product_type}
    if f.price_max or f.price_min:
        price = {}
        if f.price_min:
            price["$gte"] = f.price_min
        if f.price_max:
            price["$lte"] = f.price_max
        mongo["price"] = price
    if not f.include_concealed:
        mongo["is_concealed_part"] = {"$ne": True}
    return mongo


def plan_retrieval_for_filters(
    f: QueryFilters,
    *,
    original_query: str = "",
    catalog_browse: bool = False,
    multi_category: bool = False,
) -> dict:
    """Hybrid vector + rerank plan (shared with custom pipeline)."""
    from rag.retrieval_strategy import plan_retrieval

    return plan_retrieval(
        rewritten_query=f.rewritten_query,
        mongo_filters=filters_to_mongo(f),
        space_constraint=f.space_constraint,
        query_type=f.query_type,
        catalog_browse=catalog_browse,
        multi_category=multi_category,
        original_query=original_query,
    )
