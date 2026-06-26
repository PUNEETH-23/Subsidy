import base64
import io
import logging
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException
from PIL import Image

from ..db import applications, farmers
from ..models import FarmVisitSubmission, FarmVisitVerificationResult
from ..security import get_current_active_user
from ..services.geofence import point_in_geofence, haversine_distance
from ..services.crop_vision import detect_crop_presence
from ..workers.tasks import recompute_risk_scorecard

router = APIRouter()
log = logging.getLogger(__name__)


def get_exif_gps(img: Image.Image) -> Optional[tuple[float, float]]:
    """Helper to extract GPS latitude/longitude coordinates from PIL Image EXIF tags if present."""
    try:
        exif = img._getexif()
        if not exif:
            return None
        # Tag 34853 corresponds to GPSInfo
        gps_info = exif.get(34853)
        if not gps_info:
            return None
        
        # GPS tags keys within GPSInfo:
        # 1: GPSLatitudeRef, 2: GPSLatitude, 3: GPSLongitudeRef, 4: GPSLongitude
        lat_ref = gps_info.get(1)
        lat = gps_info.get(2)
        lon_ref = gps_info.get(3)
        lon = gps_info.get(4)
        
        if not lat or not lon or not lat_ref or not lon_ref:
            return None
            
        def to_degrees(value):
            d = float(value[0])
            m = float(value[1])
            s = float(value[2])
            return d + (m / 60.0) + (s / 3600.0)
            
        lat_val = to_degrees(lat)
        if lat_ref != 'N':
            lat_val = -lat_val
            
        lon_val = to_degrees(lon)
        if lon_ref != 'E':
            lon_val = -lon_val
            
        return lat_val, lon_val
    except Exception:
        return None


@router.post("/{application_id}/farm-visit", response_model=FarmVisitVerificationResult)
def submit_farm_visit(
    application_id: str,
    body: FarmVisitSubmission,
    current_user: dict = Depends(get_current_active_user)
):
    # Fetch application
    app = applications.find_one({"application_id": application_id})
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
        
    # Check authorization (only the applying farmer or admin can submit)
    if current_user.get("role") != "admin" and app.get("farmer_id") != current_user["sub"]:
        raise HTTPException(status_code=403, detail="Not authorized to submit farm visit for this application")

    log.info("Processing farm-visit for application_id=%s, declared_crop=%s", application_id, body.declared_crop)

    # 1. Geofence Check
    # Check if GPS coordinates are inside the parcel polygon or within 150m of centroid
    gps_within_geofence, distance_m = point_in_geofence(body.latitude, body.longitude, app)

    # 2. Crop/Vegetation Check
    # Decode base64 photo
    try:
        photo_data = body.photo_base64
        if "," in photo_data:
            photo_data = photo_data.split(",")[1]
        image_bytes = base64.b64decode(photo_data)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid photo_base64 encoding")

    vision_res = detect_crop_presence(image_bytes, body.declared_crop)

    # 3. EXIF Check
    exif_gps_consistent = None
    try:
        img = Image.open(io.BytesIO(image_bytes))
        exif_gps = get_exif_gps(img)
        if exif_gps:
            exif_lat, exif_lon = exif_gps
            # If coordinates are within 100 meters, it's consistent
            dist_exif = haversine_distance(body.latitude, body.longitude, exif_lat, exif_lon)
            exif_gps_consistent = dist_exif <= 100.0
            log.info("EXIF GPS found. Distance to browser GPS: %.2f meters. Consistent: %s", dist_exif, exif_gps_consistent)
        else:
            log.info("No EXIF GPS metadata found in photo.")
    except Exception as e:
        log.error("Error reading image EXIF: %s", e)

    # Build result model
    result = FarmVisitVerificationResult(
        gps_within_geofence=gps_within_geofence,
        distance_from_parcel_m=round(distance_m, 2),
        crop_detected=vision_res["detected"],
        crop_match=vision_res["crop_match"],
        detection_confidence=vision_res["confidence"],
        exif_gps_consistent=exif_gps_consistent
    )

    # Save photo locally
    from pathlib import Path
    try:
        upload_dir = Path("data_uploads")
        upload_dir.mkdir(exist_ok=True)
        file_path = upload_dir / f"farm_visit_{application_id}.jpg"
        file_path.write_bytes(image_bytes)
        log.info("Saved farm-visit photo to %s", file_path)
    except Exception as e:
        log.error("Failed to save farm-visit photo: %s", e)

    # Persist the farm visit submission and verification result on the application
    applications.update_one(
        {"application_id": application_id},
        {"$set": {
            "farm_visit_submission": {
                "latitude": body.latitude,
                "longitude": body.longitude,
                "gps_accuracy_m": body.gps_accuracy_m,
                "captured_at": body.captured_at,
                "declared_crop": body.declared_crop,
                "submitted_at": datetime.now(timezone.utc),
                "photo_url": f"/data-uploads/farm_visit_{application_id}.jpg"
            },
            "farm_visit_result": result.model_dump()
        }}
    )

    # Trigger risk-score recompute
    recompute_risk_scorecard(application_id)

    return result
