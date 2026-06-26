"""Copernicus Data Space Ecosystem client — real Sentinel-2 NDVI using sentinelhub SDK.

Uses the Sentinel Hub Process API hosted on CDSE.
Authenticates via OAuth2 client-credentials flow using the sentinelhub SDK.
Calculates NDVI using the user-provided evalscript.
"""

from __future__ import annotations

import logging
import os
from datetime import datetime, timedelta, timezone
from typing import Any
import io

import numpy as np
from sentinelhub import (
    SHConfig,
    SentinelHubRequest,
    DataCollection,
    MimeType,
    CRS,
    BBox
)

from ..config import settings

log = logging.getLogger(__name__)


def _ndvi_to_rgb(arr: np.ndarray) -> np.ndarray:
    """Map a float NDVI array [-1..1] to an (H,W,3) uint8 RGB image."""
    out = np.zeros((*arr.shape, 3), dtype="uint8")
    colors = [
        (-1.0, (139, 90, 43)),
        (0.15, (214, 180, 100)),
        (0.30, (255, 230, 130)),
        (0.45, (170, 210, 100)),
        (0.60, (90, 180, 90)),
        (0.75, (40, 140, 60)),
        (1.0, (20, 95, 40)),
    ]
    for t, rgb in colors:
        out[arr <= t] = rgb
    out[arr > 0.75] = colors[-1][1]
    return out


def _render_preview_from_array(arr: np.ndarray) -> bytes | None:
    """Generate a colorised NDVI preview from a numpy array."""
    try:
        from PIL import Image
    except ImportError:
        return None
    if arr.ndim == 3 and arr.shape[-1] == 1:
        arr = arr.squeeze(-1)
    arr_clipped = np.clip(arr, -1.0, 1.0)
    rgb = _ndvi_to_rgb(arr_clipped)
    img = Image.fromarray(rgb, mode="RGB")
    # Resize to 128x128 using NEAREST neighborhood so the pixels are crisp
    img = img.resize((128, 128), resample=Image.Resampling.NEAREST)
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


class CDSEClient:
    def _is_configured(self) -> bool:
        return bool(os.getenv("CDSE_CLIENT_ID") and os.getenv("CDSE_CLIENT_SECRET"))

    def fetch_ndvi(self, polygon: dict, within_days: int = 15) -> dict[str, Any]:
        if not self._is_configured():
            raise RuntimeError(
                "CDSE_CLIENT_ID / CDSE_CLIENT_SECRET not set — "
                "either enable MOCK_MODE=true or configure Copernicus creds."
            )

        # 1. Setup config
        config = SHConfig()
        config.sh_client_id = os.getenv("CDSE_CLIENT_ID")
        config.sh_client_secret = os.getenv("CDSE_CLIENT_SECRET")
        config.sh_base_url = 'https://sh.dataspace.copernicus.eu'

        # 2. Extract centroid lat/lon from polygon
        from shapely.geometry import Polygon as ShapelyPolygon
        try:
            coords = polygon["coordinates"]
            if not coords or not coords[0]:
                raise ValueError("Polygon has no coordinates")
            poly = ShapelyPolygon(coords[0])
            centroid = poly.centroid
            lon, lat = centroid.x, centroid.y
        except Exception as e:
            log.warning("Centroid calculation failed, using average: %s", e)
            ring = polygon["coordinates"][0]
            pts = ring[:-1] if ring[0] == ring[-1] else ring
            lon = sum(p[0] for p in pts) / len(pts)
            lat = sum(p[1] for p in pts) / len(pts)

        # 3. Create a small 100m x 100m bounding box around the point
        buffer = 0.001
        bbox = BBox(
            bbox=[lon - buffer, lat - buffer, lon + buffer, lat + buffer],
            crs=CRS.WGS84
        )

        evalscript = """
        //VERSION=3
        function setup() {
            return {
                input: ["B04", "B08"], // Band 4 (Red), Band 8 (NIR)
                output: { bands: 1, sampleType: "FLOAT32" }
            };
        }
        function evaluatePixel(sample) {
            let ndvi = (sample.B08 - sample.B04) / (sample.B08 + sample.B04);
            return [ndvi];
        }
        """

        # Calculate time interval
        to_dt = datetime.now(timezone.utc)
        from_dt = to_dt - timedelta(days=within_days)
        time_interval = (from_dt.strftime('%Y-%m-%d'), to_dt.strftime('%Y-%m-%d'))

        # 4. Formulate the request
        request = SentinelHubRequest(
            evalscript=evalscript,
            input_data=[SentinelHubRequest.input_data(
                data_collection=DataCollection.SENTINEL2_L2A,
                time_interval=time_interval,
                maxcc=0.1
            )],
            responses=[SentinelHubRequest.output_response('default', MimeType.TIFF)],
            bbox=bbox,
            size=(10, 10),
            config=config
        )

        # 5. Fetch the data array
        data_images = request.get_data()
        if not data_images:
            raise RuntimeError("No satellite images returned from SentinelHub")

        latest_image = data_images[-1] # shape is (10, 10, 1)

        # Calculate statistics
        avg_ndvi = float(np.nanmean(latest_image))

        # Calculate vegetation hectares from the polygon area
        from ..utils.geo import polygon_area_hectares
        poly_area = polygon_area_hectares(polygon["coordinates"]) or 1.0

        arr = latest_image.squeeze()
        mask = (arr > 0.3) & np.isfinite(arr)
        hectares = float(mask.sum() / arr.size) * poly_area

        # Render preview PNG
        preview_png = _render_preview_from_array(latest_image)

        return {
            "hectares": round(hectares, 3),
            "mean_ndvi": round(avg_ndvi, 3),
            "acquired_at": datetime.now(timezone.utc),
            "preview_png": preview_png,
        }


_client: CDSEClient | None = None


def get_client() -> CDSEClient:
    global _client
    if _client is None:
        _client = CDSEClient()
    return _client
