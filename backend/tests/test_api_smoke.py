"""Lightweight API smoke test — exercises register + login against a live Mongo.

Skipped automatically when MONGO_URI is unreachable, so `pytest` passes in
environments without Docker running.
"""

import os
import pytest
from fastapi.testclient import TestClient


def _mongo_reachable() -> bool:
    try:
        from pymongo import MongoClient
        from app.config import settings
        MongoClient(settings.mongo_uri, serverSelectionTimeoutMS=500).server_info()
        return True
    except Exception:
        return False


pytestmark = pytest.mark.skipif(not _mongo_reachable(), reason="Mongo not reachable")


@pytest.fixture(scope="module")
def client():
    from app.main import app
    return TestClient(app)


def test_health(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    data = r.json()
    assert "status" in data and "mongo" in data


def test_register_login_flow(client):
    phone = "9000000099"
    client.post("/api/auth/register", json={
        "full_name": "Test Farmer",
        "phone": phone,
        "password": "secret123",
        "state": "Maharashtra",
        "district": "Pune",
        "land_id": "LND-0000000001",
    })

    r = client.post(
        "/api/auth/login",
        data={"username": phone, "password": "secret123"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    assert r.status_code == 200
    assert "access_token" in r.json()


def test_apply_requires_jwt(client):
    r = client.post("/api/applications/", json={})
    assert r.status_code == 401


def test_bank_details_endpoint(client):
    phone = "9111111199"
    # Register
    client.post("/api/auth/register", json={
        "full_name": "Test Bank Farmer",
        "phone": phone,
        "password": "secret123",
        "state": "Maharashtra",
        "district": "Pune",
        "land_id": "LND-0000000002",
    })

    # Login
    r = client.post(
        "/api/auth/login",
        data={"username": phone, "password": "secret123"},
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    token = r.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Submit bank details
    bank_data = {
        "bank_name": "State Bank of India",
        "account_number": "123456789012",
        "ifsc": "SBIN0001234",
        "account_holder": "Test Bank Farmer",
    }
    r = client.post("/api/auth/bank-details", json=bank_data, headers=headers)
    assert r.status_code == 200
    assert r.json()["status"] == "success"

    # Get /me and check bank_details
    r = client.get("/api/auth/me", headers=headers)
    assert r.status_code == 200
    me_data = r.json()
    assert "bank_details" in me_data
    assert me_data["bank_details"]["bank_name"] == "State Bank of India"
    assert me_data["bank_details"]["account_number"] == "123456789012"
    assert me_data["bank_details"]["ifsc"] == "SBIN0001234"
    assert me_data["bank_details"]["account_holder"] == "Test Bank Farmer"

