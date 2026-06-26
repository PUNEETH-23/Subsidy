from __future__ import annotations

import logging
from datetime import datetime, timezone
from typing import Any

log = logging.getLogger(__name__)

# Only the 7 verified schemes that have RAG circular documents in the DOCS folder
ALL_SCHEMES: list[dict[str, Any]] = [
    {
        "scheme_id": "pm-kisan",
        "scheme_name": "PM-KISAN Samman Nidhi",
        "description": "₹6,000/year income support in three instalments to all landholding farmer families across India.",
        "crop_required": "any",
        "min_land_hectares": 0.0,
        "max_land_hectares": 100.0,
        "max_income": 1500000.0,
        "eligible_states": [],
        "benefit_amount": 6000.0,
        "scheme_type": "central",
        "ministry": "Ministry of Agriculture & Farmers Welfare",
        "category": "income_support",
        "source_url": "https://pmkisan.gov.in",
    },
    {
        "scheme_id": "pmfby",
        "scheme_name": "PMFBY (Pradhan Mantri Fasal Bima Yojana)",
        "description": "Crop insurance covering crop losses from sowing to post-harvest due to non-preventable natural risks.",
        "crop_required": "any",
        "min_land_hectares": 0.1,
        "max_land_hectares": 100.0,
        "max_income": 1500000.0,
        "eligible_states": [],
        "benefit_amount": 15000.0,
        "scheme_type": "central",
        "ministry": "Ministry of Agriculture & Farmers Welfare",
        "category": "insurance",
        "source_url": "https://pmfby.gov.in",
    },
    {
        "scheme_id": "soil-health-card",
        "scheme_name": "Soil Health Card Scheme",
        "description": "Free soil health card every 2 years with crop-wise fertilizer recommendations.",
        "crop_required": "any",
        "min_land_hectares": 0.1,
        "max_land_hectares": 100.0,
        "max_income": 1500000.0,
        "eligible_states": [],
        "benefit_amount": 500.0,
        "scheme_type": "central",
        "ministry": "Ministry of Agriculture & Farmers Welfare",
        "category": "general",
        "source_url": "https://soilhealth.dac.gov.in",
    },
    {
        "scheme_id": "kcc",
        "scheme_name": "KCC (Kisan Credit Card)",
        "description": "Short-term credit for agricultural needs, crop production, post-harvest, and farm asset maintenance.",
        "crop_required": "any",
        "min_land_hectares": 0.1,
        "max_land_hectares": 100.0,
        "max_income": 1500000.0,
        "eligible_states": [],
        "benefit_amount": 5000.0,
        "scheme_type": "central",
        "ministry": "Ministry of Finance / NABARD",
        "category": "credit",
        "source_url": "https://www.nabard.org",
    },
    {
        "scheme_id": "karnataka-krishi-bhagya",
        "scheme_name": "Karnataka Krishi Bhagya",
        "description": "Support for dryland/rainfed farmers in Karnataka to construct farm ponds and install micro-irrigation sets.",
        "crop_required": "any",
        "min_land_hectares": 0.5,
        "max_land_hectares": 5.0,
        "max_income": 600000.0,
        "eligible_states": ["Karnataka"],
        "benefit_amount": 30000.0,
        "scheme_type": "state",
        "ministry": "Karnataka Agriculture Department",
        "category": "irrigation",
        "source_url": "https://raitamitra.karnataka.gov.in",
    },
    {
        "scheme_id": "maharashtra-farm-mechanization",
        "scheme_name": "Maharashtra Krishi Yantrikikaran",
        "description": "Capital subsidy on the purchase of agricultural machinery and equipment for Maharashtra farmers.",
        "crop_required": "any",
        "min_land_hectares": 0.1,
        "max_land_hectares": 20.0,
        "max_income": 900000.0,
        "eligible_states": ["Maharashtra"],
        "benefit_amount": 40000.0,
        "scheme_type": "state",
        "ministry": "Maharashtra Agriculture Department",
        "category": "equipment",
        "source_url": "https://mahadbt.maharashtra.gov.in",
    },
    {
        "scheme_id": "national-livestock-mission",
        "scheme_name": "National Livestock Mission",
        "description": "Capital subsidy for establishing or expanding poultry, sheep/goat, or piggery rearing units.",
        "crop_required": "any",
        "min_land_hectares": 0.0,
        "max_land_hectares": 100.0,
        "max_income": 1000000.0,
        "eligible_states": [],
        "benefit_amount": 50000.0,
        "scheme_type": "central",
        "ministry": "Ministry of Agriculture & Farmers Welfare",
        "category": "livestock",
        "source_url": "https://dahd.nic.in",
    },
]


def fetch_all_schemes() -> list[dict[str, Any]]:
    """Return the defined 7 schemes directly without live scraping."""
    return ALL_SCHEMES


def upsert_schemes(scheme_list: list[dict[str, Any]]) -> int:
    """Upsert schemes into MongoDB. Returns count upserted."""
    from ..db import schemes as schemes_col

    count = 0
    for s in scheme_list:
        schemes_col.update_one(
            {"scheme_id": s["scheme_id"]},
            {"$set": {**s, "updated_at": datetime.now(timezone.utc)}},
            upsert=True,
        )
        count += 1
    return count
