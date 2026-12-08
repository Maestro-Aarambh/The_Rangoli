"""
rag_lc/retriever.py

Fair-comparison retriever matching your custom pipeline:
voyage-4 for products, voyage-context-3 for knowledge (via rag.knowledge_retriever)
Hybrid filter-first vector search + full-query rerank
MongoDB pre-filters with unified fallback chain
"""

from __future__ import annotations

import os
import re
from concurrent.futures import ThreadPoolExecutor
from functools import lru_cache
from langchain_voyageai import VoyageAIEmbeddings, VoyageAIRerank
from langchain_mongodb import MongoDBAtlasVectorSearch
from langchain_core.retrievers import BaseRetriever
from langchain_core.documents import Document
from langchain_core.callbacks import CallbackManagerForRetrieverRun
from langchain.retrievers import ContextualCompressionRetriever
from langchain.retrievers.document_compressors.base import BaseDocumentCompressor
from pydantic import Field

from rag.retrieval_strategy import filter_fallback_chain, retrieval_limits
from rag.mongo_util import make_mongo_client, prefer_stdlib_ssl

prefer_stdlib_ssl()

_db = make_mongo_client()["RangoliRAG"]

_product_embeddings = VoyageAIEmbeddings(
    voyage_api_key=os.environ["VOYAGE_API_KEY"],
    model="voyage-4",
    batch_size=1,
)


@lru_cache(maxsize=512)
def _embed_query_cached(q: str) -> tuple[float, ...]:
    """Cache Voyage query embeddings for identical normalized queries."""
    return tuple(_product_embeddings.embed_query(q))


def _embed_query(query: str) -> list[float]:
    return list(_embed_query_cached(query.strip().lower()))


_product_vs = MongoDBAtlasVectorSearch(
    collection=_db["products"],
    embedding=_product_embeddings,
    index_name="products_vector_index",
    embedding_key="embedding",
    text_key="advisor_context",
    relevance_score_fn="cosine",
)

_reranker = VoyageAIRerank(
    model="rerank-2",
    voyage_api_key=os.environ["VOYAGE_API_KEY"],
    top_k=5,
)

_retrieval_pool = ThreadPoolExecutor(max_workers=4, thread_name_prefix="aqua-retrieval")

_KNOWLEDGE_ONLY_RE = re.compile(
    r"^(what\s+is|what\s+are|what's|how\s+does|how\s+do|how\s+to|"
    r"difference\s+between|explain|why\s+(is|does|do|should)|"
    r"when\s+(should|do|does|is)|which\s+is\s+better|"
    r"pros?\s+and\s+cons?|requisites?|factors?\s+to\s+(check|consider)|"
    r"what\s+(?:qualifies|counts|makes|defines)(?:\s+as)?|"
    r"how\s+(to\s+)?(clean|maintain|fix|remove|prevent|identify|choose)|"
    r"what\s+to\s+do)"
    r"|\b(stain|limescale|hard\s+water|s.trap|p.trap|concealed\s+body|cpvc|upvc|pvc|"
    r"leak(?:ing|s)?|leaky|drip(?:ping|s)?|not\s+working|broken|clogged|"
    r"troubleshoot|fix|repair|"
    r"wall\s+mount\s+vs|deck\s+mount\s+vs|one.piece\s+vs|rimless\s+vs)\b",
    re.I,
)
# Browse / buy intent only — product nouns alone must not cancel troubleshooting.
_PRODUCT_SIGNAL_RE = re.compile(
    r"\b(show|suggest|recommend|give|list|options?|under\s+[₹\d]|budget|buy|"
    r"catalogue|catalog|dikhao|batao)\b",
    re.I,
)


# A material word (cpvc/upvc/pvc) alone must not make a product lookup "knowledge only".
_MATERIAL_WORD_RE = re.compile(r"\b(?:cpvc|upvc|pvc)\b", re.I)
# Pipe-fitting nouns / sizes that signal the customer is looking up a catalogue item.
_FITTING_LOOKUP_RE = re.compile(
    r"\b(?:elbows?|tees?|couplers?|couplings?|unions?|reducers?|bends?|sockets?|"
    r"end\s*caps?|caps?|adaptors?|adapters?|nipples?|saddles?|bushes?|bushings?|"
    r"ball\s*valves?|fittings?)\b|\b\d+\s*mm\b",
    re.I,
)


def _is_knowledge_only(query: str) -> bool:
    try:
        from rag.guardrails import is_troubleshooting_howto_query
        if is_troubleshooting_howto_query(query):
            return True
    except Exception:
        pass
    if _KNOWLEDGE_ONLY_RE.search(query):
        # "CPVC ELBOW 20MM": the only trigger is the material word, and the rest of the
        # query is a fitting/size lookup -> this is a product search, not an explainer.
        if (
            _FITTING_LOOKUP_RE.search(query)
            and not _KNOWLEDGE_ONLY_RE.search(_MATERIAL_WORD_RE.sub(" ", query))
        ):
            return False
        return not bool(_PRODUCT_SIGNAL_RE.search(query))
    return False


def _knowledge_chunks_to_documents(chunks: list[dict]) -> list[Document]:
    """Map showroom knowledge_retriever rows to LangChain documents."""
    docs: list[Document] = []
    for chunk in chunks:
        text = (chunk.get("text") or "").strip()
        if not text:
            continue
        title = chunk.get("article_title") or "Knowledge"
        docs.append(
            Document(
                page_content=f"[{title}]\n{text}",
                metadata={
                    "_source": "knowledge",
                    "article_file": chunk.get("article_file"),
                    "article_title": title,
                    "chunk_id": chunk.get("chunk_id"),
                    "chunk_position": chunk.get("chunk_position"),
                    "score": chunk.get("score"),
                },
            )
        )
    return docs


def _retrieve_knowledge_docs(query: str, top_k: int) -> list[Document]:
    """Vector search knowledge with voyage-context-3 — matches embed_new_knowledge.py."""
    from rag.knowledge_retriever import retrieve_knowledge

    try:
        chunks = retrieve_knowledge(query, top_k=top_k, candidates=15)
    except Exception:
        return []
    return _knowledge_chunks_to_documents(chunks)


class KnowledgeContextRetriever(BaseRetriever):
    """LangChain retriever — voyage-context-3 vector search + rerank (matches embedded KB)."""

    top_k: int = 4
    candidates: int = 15

    def _get_relevant_documents(
        self,
        query: str,
        *,
        run_manager: CallbackManagerForRetrieverRun,
    ) -> list[Document]:
        return _retrieve_knowledge_docs(query, self.top_k)


class FixedQueryReranker(BaseDocumentCompressor):
    """Rerank with a richer query than the vector-search embedding query."""

    rerank_query: str = ""

    def compress_documents(self, documents, query, callbacks=None):
        return _reranker.compress_documents(documents, self.rerank_query or query, callbacks)


def _rows_to_product_documents(rows: list[dict]) -> list[Document]:
    docs: list[Document] = []
    for row in rows:
        docs.append(
            Document(
                page_content=row.get("advisor_context") or row.get("embedding_text") or "",
                metadata={
                    **row,
                    "_source": "product",
                },
            )
        )
    return docs


def _brand_fallback_retrieve(query: str, brand_eq: str, k: int) -> list[Document]:
    """Use the custom vector retriever when LangChain path returns no brand hits."""
    from rag.retriever import retrieve

    rows = retrieve(
        query,
        filters={"brand": {"$eq": brand_eq}},
        top_k=k,
        candidates=max(k * 8, 40),
    )
    return _rows_to_product_documents(rows)


def _normalize_sku(sku: str | None) -> str:
    return (sku or "").strip().upper()


def _load_visibility_flags(skus: list[str]) -> dict[str, bool]:
    """Mongo is_visible — LangChain vector metadata often omits this field."""
    normalized = [_normalize_sku(s) for s in skus if _normalize_sku(s)]
    if not normalized:
        return {}
    flags: dict[str, bool] = {}
    for row in _db["products"].find(
        {"sku": {"$in": normalized}},
        {"sku": 1, "is_visible": 1},
    ):
        flags[_normalize_sku(row.get("sku"))] = row.get("is_visible") is not False
    return flags


def _is_catalog_visible(payload: dict, visibility_flags: dict[str, bool]) -> bool:
    sku = _normalize_sku(payload.get("sku"))
    if sku and sku in visibility_flags and not visibility_flags[sku]:
        return False
    if payload.get("is_visible") is False:
        return False
    return payload.get("isVisible", True) is not False


def _finalize_visible_product_docs(product_docs: list[Document]) -> list[Document]:
    """Apply Mongo visibility + pricing overrides; drop admin-hidden SKUs."""
    if not product_docs:
        return []

    skus = [_normalize_sku((doc.metadata or {}).get("sku")) for doc in product_docs]
    visibility_flags = _load_visibility_flags([s for s in skus if s])

    from rag.pricing import enrich_product_with_pricing, patch_advisor_context_price_text

    visible: list[Document] = []
    for doc in product_docs:
        payload = dict(doc.metadata or {})
        sku = _normalize_sku(payload.get("sku"))
        if sku and sku in visibility_flags:
            payload["is_visible"] = visibility_flags[sku]
        if not _is_catalog_visible(payload, visibility_flags):
            continue

        payload["advisor_context"] = doc.page_content or ""
        try:
            priced = enrich_product_with_pricing(payload)
        except Exception as exc:
            print(f"[pricing] LangChain metadata enrich failed: {exc}", flush=True)
            priced = payload

        if not priced.get("isVisible", True):
            continue

        try:
            doc.page_content = patch_advisor_context_price_text(
                doc.page_content or "", priced,
            )
        except Exception as exc:
            print(f"[pricing] LangChain context patch failed: {exc}", flush=True)
            doc.page_content = doc.page_content or ""

        doc.metadata.update({
            "price":             priced.get("effectivePrice", payload.get("price")),
            "listPrice":         priced.get("listPrice", payload.get("listPrice", payload.get("price"))),
            "effectivePrice":    priced.get("effectivePrice", payload.get("price")),
            "discountPercent":   priced.get("discountPercent", 0),
            "hasDiscount":       priced.get("hasDiscount", False),
            "brand":             priced.get("brand") or payload.get("brand"),
            "source_collection": priced.get("source_collection") or payload.get("source_collection"),
            "isVisible":         priced.get("isVisible", True),
            "is_visible":        payload.get("is_visible", True),
            "_source":           "product",
        })
        visible.append(doc)
    return visible


def _product_similarity_search_by_vector(
    query_vector: list[float],
    *,
    k: int,
    pre_filter: dict | None = None,
) -> list[Document]:
    """Atlas vector search with a precomputed embedding (one embed per query)."""
    docs_and_scores = _product_vs._similarity_search_with_score(
        query_vector,
        k=k,
        pre_filter=pre_filter if pre_filter else None,
    )
    return [doc for doc, _ in docs_and_scores]


class AquaRetriever(BaseRetriever):
    """Vector search with Mongo pre-filter and adaptive candidate pool."""

    mongo_filter: dict = Field(default_factory=dict)
    sticky_filter_keys: frozenset[str] = Field(default_factory=frozenset)
    knowledge_only: bool = Field(default=False)
    filter_first: bool = Field(default=False)
    product_candidates: int = Field(default=10)
    knowledge_k: int = Field(default=4)

    def _get_relevant_documents(
        self,
        query: str,
        *,
        run_manager: CallbackManagerForRetrieverRun,
    ) -> list[Document]:
        docs: list[Document] = []

        knowledge_future = _retrieval_pool.submit(
            KnowledgeContextRetriever(top_k=self.knowledge_k).invoke, query,
        )

        if not self.knowledge_only:
            f = dict(self.mongo_filter)
            if "is_concealed_part" not in f:
                f["is_concealed_part"] = {"$ne": True}
            # is_visible: post-filter only (not on Atlas vector index)

            limits = retrieval_limits(self.filter_first)
            k = min(self.product_candidates, limits["top_k"])
            search_k = min(k * 4, max(limits["top_k"] * 4, k + 5))

            product_docs = []
            query_vector = _embed_query(query)
            for attempt_filter in filter_fallback_chain(f, sticky_keys=self.sticky_filter_keys):
                product_docs = _product_similarity_search_by_vector(
                    query_vector,
                    k=search_k,
                    pre_filter=attempt_filter if attempt_filter else None,
                )
                if product_docs:
                    break

            product_docs = [
                doc for doc in product_docs
                if doc.metadata.get("is_visible") is not False
            ]

            finish_eq = (self.mongo_filter.get("finish_canonical") or {}).get("$eq")
            if finish_eq and "finish_canonical" in self.sticky_filter_keys:
                from rag.finish_inference import finish_matches_requested

                finish_matched = [
                    doc for doc in product_docs
                    if finish_matches_requested(finish_eq, doc.metadata or {})
                ]
                if finish_matched:
                    product_docs = finish_matched

            collection_eq = (self.mongo_filter.get("source_collection") or {}).get("$eq")
            if collection_eq and "source_collection" in self.sticky_filter_keys:
                collection_matched = [
                    doc for doc in product_docs
                    if (doc.metadata or {}).get("source_collection") == collection_eq
                ]
                if collection_matched:
                    product_docs = collection_matched

            brand_eq = (self.mongo_filter.get("brand") or {}).get("$eq")
            if brand_eq:
                brand_lower = str(brand_eq).lower()
                with_brand_meta = [
                    doc for doc in product_docs
                    if str(doc.metadata.get("brand") or "").lower() == brand_lower
                ]
                # LangChain metadata may omit brand even when Atlas pre-filter matched.
                product_docs = with_brand_meta if with_brand_meta else product_docs

            if not product_docs and brand_eq:
                product_docs = _brand_fallback_retrieve(query, brand_eq, search_k)

            product_docs = _finalize_visible_product_docs(product_docs[:search_k])[:k]

            docs.extend(product_docs)

        docs.extend(knowledge_future.result())
        return docs


def build_reranking_retriever(
    mongo_filter: dict | None = None,
    knowledge_only: bool = False,
    *,
    filter_first: bool = False,
    rerank_query: str = "",
    product_candidates: int | None = None,
    sticky_filter_keys: frozenset[str] | None = None,
) -> ContextualCompressionRetriever:
    limits = retrieval_limits(filter_first)
    base = AquaRetriever(
        mongo_filter=mongo_filter or {},
        sticky_filter_keys=sticky_filter_keys or frozenset(),
        knowledge_only=knowledge_only,
        filter_first=filter_first,
        product_candidates=product_candidates or limits["top_k"],
        knowledge_k=4,
    )
    compressor = FixedQueryReranker(rerank_query=rerank_query)
    return ContextualCompressionRetriever(
        base_compressor=compressor,
        base_retriever=base,
    )
