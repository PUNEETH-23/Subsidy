from typing import Any, Literal
from ..db import applications, farmers


def calculate_risk_score(
    app: dict[str, Any], 
    farmer: dict[str, Any], 
    cadastral_parcel: dict[str, Any] | None = None,
    mean_ndvi: float | None = None,
    farm_visit_result: dict[str, Any] | None = None
) -> dict[str, Any]:
    """Calculate the 8-row Risk Scorecard score and breakdown.
    
    Max score: 270.
    Bands:
      - 0 - 30: Low Risk (Green)
      - 31 - 65: Review Required (Orange)
      - 66 - 270: High Risk (Red)
    """
    breakdown = {
        "OCR Mismatch": 0,
        "Ownership Mismatch": 0,
        "Duplicate Farm ID": 0,
        "No/Low Cultivation (NDVI)": 0,
        "Previous Fraud/Rejection": 0,
        "GPS Location Mismatch": 0,
        "Crop Detection Mismatch": 0,
        "EXIF/GPS Tamper Signal": 0
    }

    # 1. OCR Mismatch (+20)
    # Trigger: farmer name !== OCR-extracted name or farmer's KYC status is manual_review
    if farmer.get("kyc_status") == "manual_review" or farmer.get("ocr_mismatch") is True:
        breakdown["OCR Mismatch"] = 20

    # 2. Ownership Mismatch (+40)
    # Trigger: cadastral owner name !== farmer's name
    if cadastral_parcel:
        owner_name = cadastral_parcel.get("owner_name", "").strip().lower()
        farmer_username = farmer.get("username", "").strip().lower()
        farmer_fullname = farmer.get("full_name", "").strip().lower()
        
        # Check if the cadastral owner matches either the username or full_name
        if owner_name and (owner_name != farmer_username and owner_name != farmer_fullname):
            breakdown["Ownership Mismatch"] = 40

    # 3. Duplicate Farm ID (+50)
    # Trigger: duplicate parcel check triggers
    # Check if there is another application with the exact same parcel polygon
    poly = app.get("parcel_polygon")
    if poly:
        dup_count = applications.count_documents({
            "parcel_polygon": poly,
            "application_id": {"$ne": app["application_id"]}
        })
        if dup_count > 0:
            breakdown["Duplicate Farm ID"] = 50

    # 4. No/Low Cultivation (NDVI) (+30)
    # Trigger: mean NDVI < 0.15
    ndvi_val = mean_ndvi if mean_ndvi is not None else app.get("mean_ndvi")
    if ndvi_val is not None and ndvi_val < 0.15:
        breakdown["No/Low Cultivation (NDVI)"] = 30

    # 5. Previous Fraud/Rejection (+40)
    # Trigger: farmer has prior rejected applications
    prior_rejections = applications.count_documents({
        "farmer_id": farmer.get("farmer_id"),
        "status": "REJECTED",
        "application_id": {"$ne": app["application_id"]}
    })
    if prior_rejections > 0:
        breakdown["Previous Fraud/Rejection"] = 40

    # If farm visit verification result is provided, apply the new farm-visit rows
    fv_res = farm_visit_result or app.get("farm_visit_result")
    if fv_res:
        # 6. GPS Location Mismatch (+30)
        # Trigger: photo GPS outside geofence radius/polygon for the registered parcel
        if fv_res.get("gps_within_geofence") is False:
            breakdown["GPS Location Mismatch"] = 30

        # 7. Crop Detection Mismatch (+25)
        # Trigger: no vegetation detected, or detected crop != declared crop
        if fv_res.get("crop_detected") is False or fv_res.get("crop_match") is False:
            breakdown["Crop Detection Mismatch"] = 25

        # 8. EXIF/GPS Tamper Signal (+35)
        # Trigger: EXIF GPS vs. browser GPS mismatch beyond threshold (exif_gps_consistent == False)
        if fv_res.get("exif_gps_consistent") is False:
            breakdown["EXIF/GPS Tamper Signal"] = 35

    total_score = sum(breakdown.values())
    
    if total_score <= 30:
        level = "Low Risk"
    elif total_score <= 65:
        level = "Review Required"
    else:
        level = "High Risk"

    return {
        "risk_score": total_score,
        "risk_level": level,
        "risk_breakdown": breakdown
    }
