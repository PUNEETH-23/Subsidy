"""Government Land Registry cross-verification service.

Fuzzy-matches OCR-extracted land card fields against the official
`gov_land_registry` MongoDB collection.
"""

from __future__ import annotations

import logging
from difflib import SequenceMatcher
from typing import Any

from ..db import gov_land_registry

log = logging.getLogger(__name__)


def _normalize(s: str | None) -> str:
    return str(s or "").strip().lower()


def _fuzzy(a: str, b: str) -> float:
    """SequenceMatcher ratio 0.0-1.0."""
    return SequenceMatcher(None, a, b).ratio()


def verify_land_card(
    survey_no: str | None,
    district: str | None,
    state: str | None,
    owner_name: str | None,
    area_ha: float | None = None,
) -> dict[str, Any]:
    """Cross-check OCR-extracted land card fields against the gov_land_registry.

    Strategy:
      1. Query by (survey_no + district) for an exact candidate.
      2. If not found, broaden search to just district + state.
      3. Score owner name fuzzy match + area tolerance.

    Returns:
        {
          match: bool,
          match_score: float (0.0–1.0),
          parcel_id: str | None,
          matched_fields: list[str],
          discrepancies: list[str],
        }
    """
    result: dict[str, Any] = {
        "match": False,
        "match_score": 0.0,
        "parcel_id": None,
        "matched_fields": [],
        "discrepancies": [],
    }

    if not any([survey_no, district, state]):
        result["discrepancies"].append("Insufficient OCR data for registry lookup")
        return result

    # ── Step 1: Exact survey_no + district query ──────────────────────────────
    candidate = None
    if survey_no and district:
        candidate = gov_land_registry.find_one({
            "survey_no": {"$regex": f"^{_normalize(survey_no)}$", "$options": "i"},
            "district": {"$regex": _normalize(district), "$options": "i"},
        })

    # ── Step 2: Broader district + state query ────────────────────────────────
    if candidate is None and district:
        docs = list(gov_land_registry.find({
            "district": {"$regex": _normalize(district), "$options": "i"},
            "state": {"$regex": _normalize(state or ""), "$options": "i"},
        }).limit(10))
        # Pick highest name-similarity candidate
        best_score = 0.0
        for doc in docs:
            name_score = _fuzzy(_normalize(owner_name), _normalize(doc.get("owner_name")))
            if name_score > best_score:
                best_score = name_score
                candidate = doc

    if candidate is None:
        result["discrepancies"].append("No matching parcel found in government land registry")
        return result

    # ── Score matched fields ──────────────────────────────────────────────────
    matched: list[str] = []
    discrepancies: list[str] = []
    score_parts: list[float] = []

    # Survey number
    if survey_no:
        sv_match = _fuzzy(_normalize(survey_no), _normalize(candidate.get("survey_no")))
        if sv_match > 0.85:
            matched.append("survey_no")
            score_parts.append(0.35 * sv_match)
        else:
            discrepancies.append(f"Survey no mismatch: OCR={survey_no}, Registry={candidate.get('survey_no')}")
            score_parts.append(0.0)
    
    # District
    if district:
        dist_match = _fuzzy(_normalize(district), _normalize(candidate.get("district")))
        if dist_match > 0.75:
            matched.append("district")
            score_parts.append(0.20 * dist_match)
        else:
            discrepancies.append(f"District mismatch: OCR={district}, Registry={candidate.get('district')}")

    # State
    if state:
        state_match = _fuzzy(_normalize(state), _normalize(candidate.get("state")))
        if state_match > 0.75:
            matched.append("state")
            score_parts.append(0.15 * state_match)

    # Owner name (fuzzy)
    if owner_name:
        name_match = _fuzzy(_normalize(owner_name), _normalize(candidate.get("owner_name")))
        if name_match > 0.70:
            matched.append("owner_name")
            score_parts.append(0.30 * name_match)
        else:
            discrepancies.append(
                f"Owner name mismatch: OCR='{owner_name}', Registry='{candidate.get('owner_name')}'"
            )

    # Area (within 10%)
    if area_ha is not None and area_ha > 0:
        registry_area = float(candidate.get("area_ha") or 0)
        if registry_area > 0:
            ratio = area_ha / registry_area
            if 0.90 <= ratio <= 1.10:
                matched.append("area_ha")
                score_parts.append(0.10)
            else:
                discrepancies.append(
                    f"Area mismatch: OCR={area_ha:.2f}ha, Registry={registry_area:.2f}ha"
                )

    total_score = min(1.0, sum(score_parts))

    result.update({
        "match": total_score >= 0.55,
        "match_score": round(total_score, 3),
        "parcel_id": candidate.get("parcel_id"),
        "matched_fields": matched,
        "discrepancies": discrepancies,
        "registry_owner": candidate.get("owner_name"),
        "registry_area_ha": candidate.get("area_ha"),
        "registry_land_type": candidate.get("land_type"),
        "registry_crop_history": candidate.get("crop_history", []),
    })
    return result
