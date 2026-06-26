# RAG Demo Dataset — Subsidy Scheme Knowledge Base

> [!IMPORTANT] This is dummy/demo data, not official scheme text
> The 7 documents in `demo_schemes/` are **illustrative placeholders** modeled on the general
> structure of real Indian agricultural subsidy schemes (numbered eligibility clauses, a benefit
> section, a documents-required section) so you can test chunking, embedding, retrieval, and
> the recommender prompt end-to-end. The scheme names are real; the specific eligibility wording,
> amounts, and `source_url` values are **not verbatim official text** and may be outdated or
> simplified. **Replace these with the actual current circulars from official government sources
> before using this for anything beyond development/testing.**

## What's here

```
rag_demo_dataset/
├── demo_schemes/                      ← 7 demo scheme documents (the "documents used for retrieval")
│   ├── pm_kisan.md                    central · income_support
│   ├── pmfby.md                       central · insurance
│   ├── soil_health_card.md            central · general
│   ├── kcc.md                         central · credit
│   ├── karnataka_krishi_bhagya.md     state:karnataka · irrigation
│   ├── maharashtra_farm_mechanization.md   state:maharashtra · equipment
│   └── national_livestock_mission.md  central · livestock
├── ingest_schemes.py                  chunks + embeds + upserts the docs above into ChromaDB
└── eval_set.json                      5 hand-labeled (farmer_profile → expected_schemes) pairs
```

## How to run

```bash
pip install chromadb --break-system-packages
python ingest_schemes.py
```

This builds a local persistent ChromaDB collection (`scheme_eligibility_v1_demo`) in `./chroma_store/`,
using ChromaDB's default Sentence-Transformer embedding function. **First run needs internet access**
(it downloads the embedding model weights once) — that's a property of your own environment, not
something baked into this script.

After ingestion, use `eval_set.json` to sanity-check retrieval before wiring up the Grok synthesis
step described in the RAG documentation — for each entry, query the collection and confirm the
expected scheme(s) show up in the top-k results.

## Why 7 schemes across 3 jurisdictions

So that the jurisdiction metadata filter (`where={"jurisdiction": {"$in": [...]}}`) from the
retrieval doc has something real to filter against — a Karnataka farmer's query should surface the
Karnataka scheme but not the Maharashtra one, and central schemes should show up for both.
