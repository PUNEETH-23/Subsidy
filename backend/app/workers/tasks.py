"""Verification orchestrator + DBT task.

SUBMITTED → VERIFYING → (APPROVED | REJECTED | FLAGGED) → DISBURSED | DBT_FAILED

Each substep publishes a Redis event so the WebSocket endpoint can push live
progress to the browser.
"""

from __future__ import annotations

import logging
from datetime import datetime, timezone


from ..db import applications, farmers
from ..services import audit, cadastral, crop_data, dbt, events, fraud, ml, satellite


log = logging.getLogger(__name__)


APPROVAL_THRESHOLD = 0.6


def _decide(prob: float, flags: list[str]) -> str:
    if flags:
        return "FLAGGED"
    return "APPROVED" if prob >= APPROVAL_THRESHOLD else "REJECTED"


def _progress(app_id: str, step: str, detail: dict | None = None) -> None:
    events.publish(app_id, {"type": "progress", "application_id": app_id, "step": step, **(detail or {})})


def _run_verify(application_id: str) -> dict:
    guard = applications.find_one_and_update(
        {"application_id": application_id, "status": "SUBMITTED"},
        {"$set": {"status": "VERIFYING", "updated_at": datetime.now(timezone.utc)}},
    )
    if not guard:
        log.info("verify_application: app %s not in SUBMITTED, skipping", application_id)
        return {"skipped": True}
    audit.log(application_id, "SUBMITTED", "VERIFYING", "orchestrator", payload={})

    app = applications.find_one({"application_id": application_id})
    assert app is not None
    farmer = farmers.find_one({"farmer_id": app["farmer_id"]}) or {}

    _progress(application_id, "ndvi_fetch_start")
    ndvi = satellite.compute_ndvi(app["parcel_polygon"], app.get("declared_land_ha"))
    preview_url = satellite.persist_tile_record(application_id, ndvi)
    _progress(application_id, "ndvi_fetch_done", {
        "hectares": ndvi["hectares"],
        "mean_ndvi": ndvi["mean_ndvi"],
        "preview_url": preview_url,
    })

    _progress(application_id, "cadastral_fetch_start")
    cadastral_result = cadastral.lookup_by_polygon(app["parcel_polygon"])
    cadastral_ha = cadastral_result["hectares"]
    cadastral_parcel = cadastral_result["parcel"]
    cadastral_flags_from_registry = cadastral_result["flags"]
    _progress(application_id, "cadastral_fetch_done", {
        "cadastral_ha": cadastral_ha,
        "parcel_id": (cadastral_parcel or {}).get("parcel_id"),
        "match_kind": cadastral_result.get("match_kind"),
    })

    district = farmer.get("district", "")
    state = farmer.get("state", "")
    _progress(application_id, "crop_data_enrichment_start")
    gov_enrichment = crop_data.enrich_application(district, state, app["crop_type"])
    _progress(application_id, "crop_data_enrichment_done", {
        "enriched": gov_enrichment.get("data_gov_enriched", False),
    })

    last_crop = None
    ownership_years = None
    if cadastral_parcel:
        ch = cadastral_parcel.get("crop_history") or []
        last_crop = (ch[0] or {}).get("crop") if ch else None
        since = cadastral_parcel.get("ownership_since")
        if since:
            try:
                y = int(str(since)[:4])
                ownership_years = datetime.now(timezone.utc).year - y
            except Exception:
                ownership_years = None

    features = {
        # Core numeric features for ML
        "declared_land_ha": app["declared_land_ha"],
        "verified_land_ha": ndvi["hectares"],
        "cadastral_land_ha": cadastral_ha or 0.0,
        "mean_ndvi": ndvi["mean_ndvi"],
        "annual_income": app["annual_income"],
        "crop_type": app["crop_type"],
        # Extended context for 11-rule fraud engine
        "cadastral_parcel": cadastral_parcel,
        "farmer_id": app["farmer_id"],
        "application_id": application_id,
        "farmer_category": farmer.get("farmer_category", ""),
    }
    row = ml.to_row(features)

    _progress(application_id, "ml_inference_start")
    try:
        prob, explanation = ml.predict_and_explain(row)
    except Exception as exc:
        log.error("ML inference failed: %s", exc)
        prob, explanation = 0.0, f"Model unavailable: {exc}"
    _progress(application_id, "ml_inference_done", {"prob": prob, "explanation": explanation})

    # 11-rule fraud check (includes CROP_HISTORY_MISMATCH, DISPUTE, etc.)
    flags = fraud.rule_flags(features)
    flags += fraud.duplicate_parcel_flag(application_id, app["parcel_polygon"])
    flags += fraud.anomaly(row)
    flags += cadastral_flags_from_registry

    _progress(application_id, "market_check_start")
    mkt_flags, mkt_context = fraud.market_flags(
        state=state,
        district=district,
        crop=app["crop_type"],
        estimated_production=app.get("estimated_production"),
        declared_land_ha=app["declared_land_ha"],
    )
    flags += mkt_flags
    gov_enrichment["market_context"] = mkt_context
    _progress(application_id, "market_check_done", {
        "market_flags": mkt_flags,
        "has_mandi_data": mkt_context.get("mandi_benchmark", {}).get("available", False),
    })

    flags = list(dict.fromkeys(flags))

    from ..services.risk_scorecard import calculate_risk_score
    scorecard = calculate_risk_score(
        app=app,
        farmer=farmer,
        cadastral_parcel=cadastral_parcel,
        mean_ndvi=ndvi["mean_ndvi"]
    )

    if scorecard["risk_level"] in ("Review Required", "High Risk"):
        decision = "FLAGGED"
    else:
        decision = _decide(prob, flags)

    applications.update_one(
        {"application_id": application_id},
        {"$set": {
            "verified_land_ha": ndvi["hectares"],
            "cadastral_land_ha": cadastral_ha,
            "cadastral_parcel": cadastral_parcel,
            "cadastral_match_kind": cadastral_result.get("match_kind"),
            "mean_ndvi": ndvi["mean_ndvi"],
            "ndvi_tile_id": ndvi["tile_id"],
            "ndvi_cloud_cover": ndvi["cloud_cover"],
            "ndvi_preview_url": preview_url,
            "gov_crop_data": gov_enrichment,
            "eligibility_prob": prob,
            "shap_explanation": explanation,
            "fraud_flags": flags,
            "risk_score": scorecard["risk_score"],
            "risk_level": scorecard["risk_level"],
            "risk_breakdown": scorecard["risk_breakdown"],
            "status": decision,
            "updated_at": datetime.now(timezone.utc),
        }},
    )
    audit.log(
        application_id=application_id,
        from_state="VERIFYING",
        to_state=decision,
        triggered_by="ml-inference",
        payload={
            "prob": prob,
            "flags": flags,
            "features": features,
            "parcel_id": (cadastral_parcel or {}).get("parcel_id"),
            "risk_score": scorecard["risk_score"],
            "risk_level": scorecard["risk_level"]
        },
    )

    if decision == "APPROVED":
        dbt.execute_dbt(application_id)

    return {"status": decision, "prob": prob, "flags": flags, "risk_score": scorecard["risk_score"], "risk_level": scorecard["risk_level"]}


def verify_application(application_id: str) -> dict:
    return _run_verify(application_id)


def recompute_risk_scorecard(application_id: str) -> dict:
    app = applications.find_one({"application_id": application_id})
    if not app:
        return {}
    farmer = farmers.find_one({"farmer_id": app["farmer_id"]}) or {}
    
    from ..services.risk_scorecard import calculate_risk_score
    scorecard = calculate_risk_score(
        app=app,
        farmer=farmer,
        cadastral_parcel=app.get("cadastral_parcel"),
        mean_ndvi=app.get("mean_ndvi"),
        farm_visit_result=app.get("farm_visit_result")
    )
    
    flags = app.get("fraud_flags") or []
    fv_res = app.get("farm_visit_result")
    if fv_res:
        if fv_res.get("gps_within_geofence") is False:
            flags.append("GPS_MISMATCH")
        if fv_res.get("crop_detected") is False or fv_res.get("crop_match") is False:
            flags.append("CROP_MISMATCH")
        if fv_res.get("exif_gps_consistent") is False:
            flags.append("EXIF_TAMPER")
    flags = list(dict.fromkeys(flags))

    if scorecard["risk_level"] in ("Review Required", "High Risk"):
        new_status = "FLAGGED"
    else:
        prob = app.get("eligibility_prob", 0.0)
        new_status = _decide(prob, flags)
        
    applications.update_one(
        {"application_id": application_id},
        {"$set": {
            "risk_score": scorecard["risk_score"],
            "risk_level": scorecard["risk_level"],
            "risk_breakdown": scorecard["risk_breakdown"],
            "fraud_flags": flags,
            "status": new_status,
            "updated_at": datetime.now(timezone.utc)
        }}
    )
    
    audit.log(
        application_id=application_id,
        from_state=app["status"],
        to_state=new_status,
        triggered_by="farm-visit-recompute",
        payload=scorecard
    )
    
    # If the application now moves to APPROVED, run DBT execution
    if new_status == "APPROVED" and app["status"] != "APPROVED":
        dbt.execute_dbt(application_id)
        
    return scorecard

