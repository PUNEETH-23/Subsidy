"""Rule-based fraud flags (11 rules) + Isolation Forest anomaly detection.

Flags raised:
  1  HIGH_OVERCLAIM            – satellite < 70 % of declared
  2  NON_CROPPED_LAND          – NDVI < 0.15 on high-vigor crop
  3  CADASTRAL_MISMATCH        – declared > 110 % of cadastral
  4  CADASTRAL_UNVERIFIED      – no cadastral record found
  5  CROP_HISTORY_MISMATCH     – declared crop not in parcel crop history
  6  CADASTRAL_DISPUTE_OPEN    – open dispute in land registry
  7  LAND_NOT_AGRICULTURAL     – parcel classified as non-agricultural
  8  INCOME_ANOMALY            – high income (>6L) claiming marginal farmer
  9  RAPID_REPEAT_APPLICATION  – same farmer/crop within 90 days
  10 GPS_BOUNDARY_EXCEEDED     – polygon > 2× satellite-verified area
  11 NO_MANDI_ACTIVITY         – zero mandi trade for crop in farmer's state
  +  ANOMALY                   – IsolationForest statistical outlier
"""

from __future__ import annotations

import logging
import os
from datetime import datetime, timezone, timedelta
from typing import Any

import joblib
import numpy as np

from ..config import settings
from ..db import applications
from . import crop_data


log = logging.getLogger(__name__)

HIGH_VIGOR = {"wheat", "rice", "sugarcane", "maize", "cotton"}


_iso = None


def _load_iso():
    global _iso
    if _iso is not None:
        return _iso
    if os.path.exists(settings.isoforest_path):
        try:
            _iso = joblib.load(settings.isoforest_path)
        except Exception as exc:
            log.warning("Isolation Forest load failed: %s", exc)
            _iso = None
    return _iso


def rule_flags(features: dict[str, Any]) -> list[str]:
    """Apply all 11 deterministic fraud rules and return triggered flag names."""
    flags: list[str] = []
    declared = float(features.get("declared_land_ha", 0) or 0)
    verified = float(features.get("verified_land_ha", 0) or 0)
    cadastral = float(features.get("cadastral_land_ha", 0) or 0)
    mean_ndvi = float(features.get("mean_ndvi", 0) or 0)
    crop = str(features.get("crop_type", "")).lower()
    annual_income = float(features.get("annual_income", 0) or 0)
    farmer_category = str(features.get("farmer_category", "")).lower()

    # ── Rule 1: High Overclaim ────────────────────────────────────────────────
    if declared > 0 and verified < 0.7 * declared:
        flags.append("HIGH_OVERCLAIM")

    # ── Rule 2: Non-Cropped Land ──────────────────────────────────────────────
    if mean_ndvi < 0.15 and crop in HIGH_VIGOR:
        flags.append("NON_CROPPED_LAND")

    # ── Rule 3: Cadastral Mismatch ────────────────────────────────────────────
    if cadastral > 0 and declared > 1.10 * cadastral:
        flags.append("CADASTRAL_MISMATCH")

    # ── Rule 4: Cadastral Unverified ──────────────────────────────────────────
    if cadastral == 0:
        flags.append("CADASTRAL_UNVERIFIED")

    # ── Rule 5: Crop History Mismatch ─────────────────────────────────────────
    parcel = features.get("cadastral_parcel") or {}
    crop_history = parcel.get("crop_history") or []
    if crop_history:
        known_crops = {str(c.get("crop", "")).lower() for c in crop_history}
        if crop and crop not in known_crops:
            flags.append("CROP_HISTORY_MISMATCH")

    # ── Rule 6: Open Land Dispute ─────────────────────────────────────────────
    disputes = parcel.get("disputes") or []
    if any(d.get("status") == "open" for d in disputes):
        flags.append("CADASTRAL_DISPUTE_OPEN")

    # ── Rule 7: Non-Agricultural Land ────────────────────────────────────────
    classification = str(parcel.get("classification", "")).lower()
    if classification and classification not in (
        "", "agricultural", "horticultural", "agri", "hort", "cultivated"
    ):
        flags.append("LAND_NOT_AGRICULTURAL")

    # ── Rule 8: Income Anomaly ────────────────────────────────────────────────
    if annual_income > 600_000 and "marginal" in farmer_category:
        flags.append("INCOME_ANOMALY")

    # ── Rule 9: Rapid Repeat Application ─────────────────────────────────────
    farmer_id = features.get("farmer_id", "")
    application_id = features.get("application_id", "")
    if farmer_id and crop:
        cutoff = datetime.now(timezone.utc) - timedelta(days=90)
        recent = applications.count_documents({
            "farmer_id": farmer_id,
            "crop_type": crop,
            "application_id": {"$ne": application_id},
            "created_at": {"$gte": cutoff},
        })
        if recent > 0:
            flags.append("RAPID_REPEAT_APPLICATION")

    # ── Rule 10: GPS Boundary Exceeded ───────────────────────────────────────
    if declared > 0 and verified > 0 and declared > 2.0 * verified:
        flags.append("GPS_BOUNDARY_EXCEEDED")

    return flags


def duplicate_parcel_flag(application_id: str, polygon: dict) -> list[str]:
    """Near-duplicate detection on the GeoJSON polygon dict."""
    cnt = applications.count_documents(
        {"parcel_polygon": polygon, "application_id": {"$ne": application_id}}
    )
    return ["DUPLICATE_PARCEL"] if cnt > 0 else []


def market_flags(
    state: str,
    district: str,
    crop: str,
    estimated_production: float | None = None,
    declared_land_ha: float = 0,
) -> tuple[list[str], dict[str, Any]]:
    """Rule 11: Check crop against live mandi data. Returns (flags, price_context)."""
    flags: list[str] = []
    context: dict[str, Any] = {}

    if not settings.data_gov_api_key or not state or not crop:
        return flags, context

    benchmark = crop_data.get_crop_price_benchmark(state, district, crop)
    context["mandi_benchmark"] = benchmark

    if not benchmark.get("available"):
        records = crop_data.fetch_mandi_prices(state, commodity=crop)
        if not records:
            # Rule 11: NO_MANDI_ACTIVITY
            flags.append("NO_MANDI_ACTIVITY")
        else:
            context["state_level_records"] = len(records)

    if (
        estimated_production
        and estimated_production > 0
        and benchmark.get("available")
        and benchmark.get("avg_modal_price", 0) > 0
        and declared_land_ha > 0
    ):
        value_per_ha = (estimated_production * benchmark["avg_modal_price"]) / declared_land_ha
        context["estimated_value_per_ha"] = round(value_per_ha, 2)
        if value_per_ha > 500_000:
            flags.append("UNREALISTIC_PRODUCTION_VALUE")

    return flags, context


def anomaly(row: list[float]) -> list[str]:
    """IsolationForest statistical anomaly detection (flag #12 / ANOMALY)."""
    iso = _load_iso()
    if iso is None:
        return []
    try:
        pred = iso.predict(np.array([row]))
        return ["ANOMALY"] if int(pred[0]) == -1 else []
    except Exception as exc:
        log.warning("Isolation Forest predict failed: %s", exc)
        return []


def summarise_flags(flags: list[str]) -> dict[str, Any]:
    """Return a human-readable summary of triggered flags."""
    SEVERITY: dict[str, str] = {
        "HIGH_OVERCLAIM":            "critical",
        "NON_CROPPED_LAND":          "critical",
        "DUPLICATE_PARCEL":          "critical",
        "CADASTRAL_DISPUTE_OPEN":    "critical",
        "LAND_NOT_AGRICULTURAL":     "critical",
        "CADASTRAL_MISMATCH":        "warning",
        "CROP_HISTORY_MISMATCH":     "warning",
        "INCOME_ANOMALY":            "warning",
        "RAPID_REPEAT_APPLICATION":  "warning",
        "GPS_BOUNDARY_EXCEEDED":     "warning",
        "ANOMALY":                   "warning",
        "CADASTRAL_UNVERIFIED":      "info",
        "CADASTRAL_API_ERROR":       "info",
        "NO_MANDI_ACTIVITY":         "warning",
        "UNREALISTIC_PRODUCTION_VALUE": "warning",
    }
    return {
        "total": len(flags),
        "critical": sum(1 for f in flags if SEVERITY.get(f) == "critical"),
        "warning":  sum(1 for f in flags if SEVERITY.get(f) == "warning"),
        "info":     sum(1 for f in flags if SEVERITY.get(f) == "info"),
    }
