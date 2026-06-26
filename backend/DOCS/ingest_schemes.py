"""
ingest_schemes.py — Demo ingestion script for the RAG Subsidy Recommender knowledge base.

Reads scheme documents from demo_schemes/*.md, splits each into chunks on section/clause
boundaries (so eligibility criteria aren't cut mid-clause the way a fixed token window would),
embeds each chunk, and upserts into a local ChromaDB collection.

This is built against the DEMO dataset in demo_schemes/ — see README.md for the disclaimer.
Swap in real scheme circulars (same front-matter + markdown structure) before production use.
"""

import re
from pathlib import Path

import chromadb
from chromadb.utils import embedding_functions

DEMO_DOCS_DIR = Path(__file__).parent / "demo_schemes"
COLLECTION_NAME = "scheme_eligibility_v1_demo"
CHROMA_PERSIST_DIR = Path(__file__).parent / "chroma_store"

# --- 1. Front-matter parser -------------------------------------------------

FRONT_MATTER_RE = re.compile(r"^---\n(.*?)\n---\n(.*)", re.DOTALL)


def parse_front_matter(raw_text: str) -> tuple[dict, str]:
    """Splits a demo doc into its metadata block (--- key: value ---) and the markdown body."""
    match = FRONT_MATTER_RE.match(raw_text)
    if not match:
        raise ValueError("Demo scheme document is missing a front-matter block")
    meta_block, body = match.groups()
    metadata = {}
    for line in meta_block.strip().splitlines():
        key, _, value = line.partition(":")
        metadata[key.strip()] = value.strip()
    return metadata, body.strip()


# --- 2. Clause-based chunking -----------------------------------------------

SECTION_RE = re.compile(r"\n(?=## )")     # split on markdown H2 section headers
CLAUSE_RE = re.compile(r"\n(?=\d+\.\s)")  # split on numbered clauses within a section


def _infer_clause_type(header: str) -> str:
    header_lower = header.lower()
    if "eligib" in header_lower:
        return "eligibility"
    if "document" in header_lower:
        return "documents_required"
    if "benefit" in header_lower or "amount" in header_lower:
        return "benefit_amount"
    return "general"


def chunk_body(body: str) -> list[dict]:
    """
    Splits a scheme document body into chunks, preferring section/clause boundaries over a
    fixed token window so a numbered eligibility criterion never gets split across two chunks.
    """
    chunks = []
    for section in SECTION_RE.split(body):
        section = section.strip()
        if not section:
            continue

        first_line, _, rest = section.partition("\n")
        if first_line.startswith("## "):
            header_text, section_body = first_line[3:].strip(), rest.strip()
        else:
            header_text, section_body = "", section
        clause_type = _infer_clause_type(header_text)

        for sub in CLAUSE_RE.split(section_body):
            sub = sub.strip()
            if sub:
                chunks.append({"text": sub, "clause_type": clause_type})
    return chunks


# --- 3. Build the ChromaDB collection ---------------------------------------

def build_collection():
    client = chromadb.PersistentClient(path=str(CHROMA_PERSIST_DIR))

    # NOTE: the default Sentence-Transformer embedding function downloads model weights
    # on first run — that needs internet access to huggingface.co in *your* environment.
    embed_fn = embedding_functions.SentenceTransformerEmbeddingFunction(
        model_name="all-MiniLM-L6-v2"
    )
    collection = client.get_or_create_collection(
        name=COLLECTION_NAME, embedding_function=embed_fn
    )

    ids, texts, metadatas = [], [], []
    doc_paths = sorted(DEMO_DOCS_DIR.glob("*.md"))

    for doc_path in doc_paths:
        raw_text = doc_path.read_text(encoding="utf-8")
        metadata, body = parse_front_matter(raw_text)
        for i, chunk in enumerate(chunk_body(body)):
            ids.append(f"{metadata['scheme_id']}::chunk_{i}")
            texts.append(chunk["text"])
            metadatas.append({**metadata, "clause_type": chunk["clause_type"]})

    collection.upsert(ids=ids, documents=texts, metadatas=metadatas)
    print(f"Ingested {len(ids)} chunks from {len(doc_paths)} demo scheme documents "
          f"into collection '{COLLECTION_NAME}'.")
    return collection


def quick_query_demo(collection, query: str, jurisdiction_filter: list[str] | None = None):
    """Small helper to sanity-check retrieval after ingestion — not used by the app itself."""
    where = {"jurisdiction": {"$in": jurisdiction_filter}} if jurisdiction_filter else None
    results = collection.query(query_texts=[query], n_results=5, where=where)
    for doc, meta, dist in zip(
        results["documents"][0], results["metadatas"][0], results["distances"][0]
    ):
        print(f"[{meta['scheme_name']} | {meta['clause_type']} | dist={dist:.3f}] {doc[:90]}...")


if __name__ == "__main__":
    coll = build_collection()
    print("\n--- sanity check: Karnataka paddy farmer query ---")
    quick_query_demo(
        coll,
        "Smallholder farmer in Karnataka growing paddy on rainfed land, looking for irrigation support",
        jurisdiction_filter=["central", "state:karnataka"],
    )
