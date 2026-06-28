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
from pymongo import MongoClient
from langchain_voyageai import VoyageAIEmbeddings, VoyageAIRerank
from langchain_mongodb import MongoDBAtlasVectorSearch
from langchain_core.retrievers import BaseRetriever
from langchain_core.documents import Document
from langchain_core.callbacks import CallbackManagerForRetrieverRun
from langchain.retrievers import ContextualCompressionRetriever
from langchain.retrievers.document_compressors.base import BaseDocumentCompressor
from pydantic import Field

from rag.retrieval_strategy import filter_fallback_chain, retrieval_limits

_client = MongoClient(os.environ["MONGO_URI"])
_db = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]

_product_embeddings = VoyageAIEmbeddings(
    voyage_api_key=os.environ["VOYAGE_API_KEY"],
    model="voyage-4",
    batch_size=1,
)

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

_KNOWLEDGE_ONLY_RE = re.compile(
    r"^(what\s+is|what\s+are|what's|how\s+does|how\s+do|how\s+to|"
    r"difference\s+between|explain|why\s+(is|does|do|should)|"
    r"when\s+(should|do|does|is)|which\s+is\s+better|"
    r"pros?\s+and\s+cons?|requisites?|factors?\s+to\s+(check|consider)|"
    r"what\s+(?:qualifies|counts|makes|defines)(?:\s+as)?|"
    r"how\s+(to\s+)?(clean|maintain|fix|remove|prevent|identify|choose))"
    r"|\b(stain|limescale|hard\s+water|s.trap|p.trap|concealed\s+body|cpvc|upvc|pvc|"
    r"wall\s+mount\s+vs|deck\s+mount\s+vs|one.piece\s+vs|rimless\s+vs)\b",
    re.I,
)
_PRODUCT_SIGNAL_RE = re.compile(
    r"\b(show|suggest|recommend|give|list|options?|under\s+[₹\d]|budget|buy|"
    r"matte\s+black|chrome|white|gold|wall\s+hung|floor\s+mount|"
    r"basin\s+mixer|tap|faucet|shower|wc|toilet)\b",
    re.I,
)


def _is_knowledge_only(query: str) -> bool:
    if _KNOWLEDGE_ONLY_RE.search(query):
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


class AquaRetriever(BaseRetriever):
    """Vector search with Mongo pre-filter and adaptive candidate pool."""

    mongo_filter: dict = Field(default_factory=dict)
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

        if not self.knowledge_only:
            f = dict(self.mongo_filter)
            if "is_concealed_part" not in f:
                f["is_concealed_part"] = {"$ne": True}
            # is_visible: post-filter only (not on Atlas vector index)

            limits = retrieval_limits(self.filter_first)
            k = min(self.product_candidates, limits["top_k"])
            search_k = min(k * 4, max(limits["top_k"] * 4, k + 5))

            product_docs = []
            for attempt_filter in filter_fallback_chain(f):
                product_docs = _product_vs.similarity_search(
                    query,
                    k=search_k,
                    pre_filter=attempt_filter if attempt_filter else None,
                )
                if product_docs:
                    break

            product_docs = [
                doc for doc in product_docs
                if doc.metadata.get("is_visible") is not False
            ][:k]

            try:
                from rag.pricing import enrich_product_with_pricing, patch_advisor_context_price_text
                for doc in product_docs:
                    payload = dict(doc.metadata or {})
                    payload["advisor_context"] = doc.page_content or ""
                    priced = enrich_product_with_pricing(payload)
                    doc.page_content = patch_advisor_context_price_text(
                        doc.page_content or "", priced,
                    )
                    doc.metadata.update({
                        "price":             priced.get("effectivePrice"),
                        "listPrice":         priced.get("listPrice"),
                        "effectivePrice":    priced.get("effectivePrice"),
                        "discountPercent":   priced.get("discountPercent", 0),
                        "hasDiscount":       priced.get("hasDiscount", False),
                        "brand":             priced.get("brand") or payload.get("brand"),
                        "source_collection": priced.get("source_collection") or payload.get("source_collection"),
                    })
            except Exception as exc:
                print(f"[pricing] LangChain metadata enrich failed: {exc}", flush=True)

            for doc in product_docs:
                doc.metadata["_source"] = "product"
                docs.append(doc)

        knowledge_retriever = KnowledgeContextRetriever(top_k=self.knowledge_k)
        docs.extend(knowledge_retriever.invoke(query))

        return docs


def build_reranking_retriever(
    mongo_filter: dict | None = None,
    knowledge_only: bool = False,
    *,
    filter_first: bool = False,
    rerank_query: str = "",
    product_candidates: int | None = None,
) -> ContextualCompressionRetriever:
    limits = retrieval_limits(filter_first)
    base = AquaRetriever(
        mongo_filter=mongo_filter or {},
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
