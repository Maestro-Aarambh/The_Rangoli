"""
rag_lc/retriever.py

Fair-comparison retriever matching your custom pipeline:
voyage-4 for products, voyage-3 for knowledge
200 candidates → 20 pre-rerank → Voyage rerank-2 → top 5
MongoDB pre-filters (finish, collection, price, trap_type, concealed)
Filter fallback chain (relaxes filters progressively if no results)
  Knowledge routing (skip products for pure knowledge queries)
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
from pydantic import Field

_client = MongoClient(os.environ["MONGO_URI"])
_db     = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]

# voyage-4 for product vectors (input_type not supported by langchain-voyageai pydantic model)
_product_embeddings = VoyageAIEmbeddings(
    voyage_api_key=os.environ["VOYAGE_API_KEY"],
    model="voyage-4",
    batch_size=1,
)

# voyage-3 for knowledge (voyage-context-3 not available in langchain-voyageai)
_knowledge_embeddings = VoyageAIEmbeddings(
    voyage_api_key=os.environ["VOYAGE_API_KEY"],
    model="voyage-3",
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

_knowledge_vs = MongoDBAtlasVectorSearch(
    collection=_db["knowledge"],
    embedding=_knowledge_embeddings,
    index_name="knowledge_vector_index",
    embedding_key="embedding",
    text_key="text",
    relevance_score_fn="cosine",
)

# Voyage rerank-2 — matches your reranker.py
_reranker = VoyageAIRerank(
    model="rerank-2",
    voyage_api_key=os.environ["VOYAGE_API_KEY"],
    top_k=5,
)

# ── Knowledge intent detection ────────────────────────────────────────────────

_KNOWLEDGE_ONLY_RE = re.compile(
    r"^(what\s+is|what\s+are|what's|how\s+does|how\s+do|how\s+to|"
    r"difference\s+between|explain|why\s+(is|does|do|should)|"
    r"when\s+(should|do|does|is)|which\s+is\s+better|"
    r"pros?\s+and\s+cons?|requisites?|factors?\s+to\s+(check|consider)|"
    r"tell\s+me\s+about|can\s+you\s+explain|"
    r"how\s+(to\s+)?(clean|maintain|fix|remove|prevent|identify|choose))"
    r"|\b(stain|limescale|hard\s+water|s.trap|p.trap|concealed\s+body|"
    r"wall\s+mount\s+vs|deck\s+mount\s+vs|one.piece\s+vs|rimless\s+vs)\b",
    re.I,
)
_PRODUCT_SIGNAL_RE = re.compile(
    r"\b(show|suggest|recommend|give|list|options?|under\s+[₹\d]|budget|buy|"
    r"matte\s+black|chrome|white|gold|wall\s+hung|floor\s+mount|"
    r"basin\s+mixer|tap|faucet|shower|wc|toilet)\b", re.I,
)

def _is_knowledge_only(query: str) -> bool:
    if _KNOWLEDGE_ONLY_RE.search(query):
        return not bool(_PRODUCT_SIGNAL_RE.search(query))
    return False


# ── Filter fallback chain ─────────────────────────────────────────────────────

def _fallback_chain(filters: dict) -> list[dict]:
    """Progressively relax filters — preserves source_collection and
    category_canonical as long as possible, relaxes finish first.
    This ensures 'overhead showers' never falls back to body jets."""
    chain = [filters]
    relaxed = dict(filters)
    # Relax in this order: finish → price → category → collection
    for key in ("finish_canonical", "price", "category_canonical", "source_collection"):
        if key in relaxed:
            relaxed = {k: v for k, v in relaxed.items() if k != key}
            if relaxed not in chain:
                chain.append(dict(relaxed))
    if {} not in chain:
        chain.append({})
    return chain


# ── Main retriever ────────────────────────────────────────────────────────────

class AquaRetriever(BaseRetriever):
    """
    Fair-comparison LangChain retriever.
    Accepts pre-computed mongo_filter from the filter extractor.
    """
    mongo_filter: dict = Field(default_factory=dict)
    knowledge_only: bool = Field(default=False)
    product_candidates: int = Field(default=20)
    knowledge_k: int = Field(default=4)

    def _get_relevant_documents(
        self,
        query: str,
        *,
        run_manager: CallbackManagerForRetrieverRun,
    ) -> list[Document]:
        docs: list[Document] = []

        # Products
        if not self.knowledge_only:
            # Ensure concealed parts excluded unless explicitly included
            f = dict(self.mongo_filter)
            if "is_concealed_part" not in f:
                f["is_concealed_part"] = {"$ne": True}

            # Filter fallback — progressively relax if no results
            product_docs = []
            for attempt_filter in _fallback_chain(f):
                product_docs = _product_vs.similarity_search(
                    query,
                    k=self.product_candidates,
                    pre_filter=attempt_filter if attempt_filter else None,
                )
                if product_docs:
                    break

            for doc in product_docs:
                doc.metadata["_source"] = "product"
                docs.append(doc)

        # Knowledge articles
        knowledge_docs = _knowledge_vs.similarity_search(
            query, k=self.knowledge_k
        )
        for doc in knowledge_docs:
            doc.metadata["_source"] = "knowledge"
            docs.append(doc)

        return docs


def build_reranking_retriever(
    mongo_filter: dict | None = None,
    knowledge_only: bool = False,
) -> ContextualCompressionRetriever:
    """
    Returns a retriever that:
      1. Fetches 20 product candidates + 4 knowledge chunks
      2. Reranks ALL of them with Voyage rerank-2
      3. Returns top 5 by rerank score

    This matches your custom pipeline's retrieve_for_reranking → reranker flow.
    """
    base = AquaRetriever(
        mongo_filter=mongo_filter or {},
        knowledge_only=knowledge_only,
        product_candidates=20,
        knowledge_k=4,
    )
    return ContextualCompressionRetriever(
        base_compressor=_reranker,
        base_retriever=base,
    )