"""
rag_lc/filter_extractor.py

LangChain equivalent of rewriter.py — structured filter extraction using
with_structured_output() (function calling under the hood).
"""

from __future__ import annotations
import os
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
        None, description="basins | faucets | sanitarywares | showers | null"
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

CATALOGUE COLLECTIONS: basins, faucets, sanitarywares, showers

FINISH MAPPING:
- "gold"/"golden"/"rose gold" → deep_rose_gold
- "CP"/"silver"/"nickel"/"chrome plated" → chrome
- "black"/"matte black" → matte_black
- "cream"/"off-white" → white

CLASSIFICATION RULES:
- "basin tap"/"basin mixer"/"basin faucet" → source_collection=faucets, category_canonical="Basin Mixer"
- "overhead shower"/"rain shower" → source_collection=showers, category_canonical="Overhead Shower"
- "hand shower" → source_collection=showers, category_canonical="Hand Shower"
- "body jet" → source_collection=showers, category_canonical="Body Jet"
- "smart WC"/"smart toilet"/"smart commode"/"intellectra" → source_collection=sanitarywares, category_canonical="Smart Toilet"
- "rimless WC" (without "smart") → source_collection=sanitarywares, category_canonical="Wall Hung WC" (rimless is often wall-hung)
- "wall hung WC"/"wall hung commode" → source_collection=sanitarywares, category_canonical="Wall Hung WC"
- "floor mounted WC"/"coupled closet"/"floor mounted coupled" → source_collection=sanitarywares, category_canonical="Floor Mounted Coupled WC"
- "wall hung basin" → source_collection=basins, category_canonical="Wall Hung Basin"
- "pedestal basin" → source_collection=basins, category_canonical="Pedestal Basin"
- "pillar cock" → source_collection=faucets, category_canonical="Pillar Cock"
- "bib cock" → source_collection=faucets, category_canonical="Bib Cock"
- When finish filter returns no results but user named a specific category,
  keep category_canonical and relax finish — never show wrong category products
- hard water/stains/maintenance + product → query_type="both"
- tile/colour/lighting/design only → query_type="knowledge"
- Plumbing/material education (CPVC, UPVC, PVC pipes, traps, rough-in, concealed body,
  crutch, diverter body, limescale, mounting types) with no product browse intent →
  query_type="knowledge", needs_clarification=false — NEVER ask which basin/faucet/toilet
- "what is/are X" / "explain X" / "how does X work" / "what qualifies as X" about
  plumbing or product types → query_type="knowledge", needs_clarification=false — explain
  using knowledge + web; do NOT re-show a product card unless they asked to browse
- "small bathroom"/"compact"/"tight space" → space_constraint="compact"
- S-trap = drain through floor, P-trap = drain through wall
- Bare SKU code → query_type="product", never out_of_scope
- Off-topic (jokes, movies) → query_type="out_of_scope", needs_clarification=true
- needs_clarification=true ONLY when query has zero signal even with history
- "suggest me a basin"/"show me options" after history with preferences →
  needs_clarification=false, carry forward all prior constraints

rewritten_query: rich descriptive string for reranking (include constraints from history).
When category_canonical or strong filters are set, filters drive retrieval accuracy;
rewritten_query still helps rank the final top picks."""

_PROMPT = ChatPromptTemplate.from_messages([
    ("system", _SYSTEM),
    MessagesPlaceholder("chat_history"),
    ("human", "{query}"),
])

from rag_lc.openai_config import openai_timeout_seconds

_llm = ChatOpenAI(
    model="gpt-4o-mini",
    temperature=0,
    api_key=os.environ["OPENAI_API_KEY"],
    timeout=openai_timeout_seconds(),
)

_extractor = _PROMPT | _llm.with_structured_output(QueryFilters)


def extract_filters(query: str, chat_history: list | None = None) -> QueryFilters:
    try:
        f = _extractor.invoke({
            "query": query,
            "chat_history": chat_history or [],
        })
    except Exception:
        f = QueryFilters(rewritten_query=query, query_type="product")

    return _normalize_filters(query, f)


def _normalize_filters(query: str, f: QueryFilters) -> QueryFilters:
    """Deterministic fixes after LLM extraction."""
    import re

    from rag.category_inference import apply_sanitaryware_category, infer_sanitaryware_category
    from rag.guardrails import is_educational_knowledge_query, is_finish_choice_query, is_in_scope, is_product_focused_query
    from rag_lc.retriever import _is_knowledge_only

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
        or (
            is_in_scope(query)
            and _EDUCATIONAL_RE.search(query)
            and not _BROWSE_RE.search(query)
        )
    ):
        f.query_type = "knowledge"
        f.needs_clarification = False

    if f.query_type == "knowledge" and is_educational_knowledge_query(query):
        f.category_canonical = None
        f.source_collection = None
        f.finish_canonical = None
        f.price_max = None
        f.price_min = None

    if f.query_type == "out_of_scope" and is_in_scope(query):
        f.query_type = "knowledge"
        f.needs_clarification = False

    return f


def filters_to_mongo(f: QueryFilters) -> dict:
    mongo = {}
    if f.source_collection:
        mongo["source_collection"] = {"$eq": f.source_collection}
    if f.category_canonical:
        mongo["category_canonical"] = {"$eq": f.category_canonical}
    if f.finish_canonical:
        mongo["finish_canonical"] = {"$eq": f.finish_canonical}
    if f.trap_type:
        mongo["trap_type"] = {"$eq": f.trap_type}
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