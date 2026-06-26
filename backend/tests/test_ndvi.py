from app.services import satellite
from app.utils.geo import polygon_area_hectares


SQUARE_100M = {
    "type": "Polygon",
    "coordinates": [[
        [73.8567, 18.5204],
        [73.8577, 18.5204],
        [73.8577, 18.5214],
        [73.8567, 18.5214],
        [73.8567, 18.5204],
    ]],
}


def test_polygon_area_hectares_sanity():
    ha = polygon_area_hectares(SQUARE_100M["coordinates"])
    assert 0.5 < ha < 20.0


def test_mock_ndvi_is_deterministic():
    a = satellite.compute_ndvi(SQUARE_100M, declared_ha=1.0)
    b = satellite.compute_ndvi(SQUARE_100M, declared_ha=1.0)
    assert a["hectares"] == b["hectares"]
    assert a["mean_ndvi"] == b["mean_ndvi"]
    assert a["tile_id"] == b["tile_id"]


def test_mock_ndvi_returns_expected_keys():
    r = satellite.compute_ndvi(SQUARE_100M, declared_ha=1.0)
    for key in ("hectares", "mean_ndvi", "tile_id", "cloud_cover", "acquired_at"):
        assert key in r
    assert 0.0 <= r["mean_ndvi"] <= 1.0
    assert 0.0 <= r["cloud_cover"] <= 1.0


def test_real_ndvi_client_flow(monkeypatch):
    import numpy as np
    from app.services.copernicus import get_client

    # Force configure environment to trigger real NDVI path code execution
    monkeypatch.setenv("CDSE_CLIENT_ID", "fake-client-id")
    monkeypatch.setenv("CDSE_CLIENT_SECRET", "fake-client-secret")
    monkeypatch.setenv("MOCK_MODE", "false")

    # Mock SentinelHubRequest's get_data method
    # It should return a list of numpy arrays, e.g. a single 10x10x1 array representing NDVI values
    fake_ndvi_array = np.full((10, 10, 1), 0.45, dtype=np.float32)

    monkeypatch.setattr(
        "app.services.copernicus.SentinelHubRequest.get_data",
        lambda self: [fake_ndvi_array]
    )

    client = get_client()
    res = client.fetch_ndvi(SQUARE_100M, within_days=15)

    assert res["mean_ndvi"] == 0.45
    assert res["hectares"] > 0.0
    assert res["preview_png"] is not None
    assert "acquired_at" in res
