"""Seed a demo farmer with a forest GPS location, matching gov land cards, and mock bank mapping.

Run:
    python scripts/seed_demo_user.py
"""

from __future__ import annotations
import sys
import os
import hashlib
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db import db, farmers, government_profiles, gov_land_registry
from app.security import hash_password
from app.services.income import aadhaar_hash

# ── Demo configuration ────────────────────────────────────────────────────────
PHONE = "9876543210"
PASSWORD = "Password@123"
AADHAAR = "998765432109"
FARMER_ID = "FRM-DEMO-FOREST"
LAND_ID = "LND-FOREST-01"
SURVEY_NO = "777/F"
STATE = "uttarakhand"
DISTRICT = "nainital"
TALUKA = "ramnagar"
VILLAGE = "sundarkhal"
CROP = "wheat"

# Forest Coordinates: Buffer zone of Jim Corbett National Park (Uttarakhand)
# This will return high NDVI vegetation values on Sentinel-2 satellite analysis.
FOREST_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [78.9490, 29.5290],
            [78.9505, 29.5290],
            [78.9505, 29.5305],
            [78.9490, 29.5305],
            [78.9490, 29.5290]
        ]
    ]
}

def seed_demo_user():
    print("Seeding demo farmer...")
    
    # 1. Gov Land Registry record
    gov_land_registry.delete_many({"parcel_id": "UK-NTL-777"})
    gov_parcel = {
        "parcel_id": "UK-NTL-777",
        "survey_no": SURVEY_NO,
        "khata_no": "KH-9011",
        "state": STATE,
        "district": DISTRICT,
        "taluka": TALUKA,
        "village": VILLAGE,
        "area_ha": 2.5,
        "land_type": "agricultural",
        "owner_name": "Rajesh Kumar Aranya",
        "ownership_since": "2015",
        "soil_type": "loamy",
        "irrigation_source": "borewell",
        "crop_history": [CROP, "maize"]
    }
    gov_land_registry.insert_one(gov_parcel)
    print("+ Seeding Government Land Registry entry for survey number", SURVEY_NO)

    # 2. Government identity profile
    ah = aadhaar_hash(AADHAAR)
    government_profiles.delete_many({"aadhaar_hash": ah})
    gov_profile = {
        "aadhaar_hash": ah,
        "personal": {
            "full_name": "Rajesh Kumar Aranya",
            "age": 45,
            "gender": "Male",
            "address": "Sundarkhal Village, Ramnagar, Nainital, Uttarakhand - 244715",
            "contact_details": {"mobile": PHONE}
        },
        "land_records": [{
            "land_id": LAND_ID,
            "survey_number": SURVEY_NO,
            "ownership_details": "Self owned",
            "land_area_ha": 2.5,
            "soil_type": "loamy",
            "irrigation_availability": "borewell",
            "village": VILLAGE,
            "taluk": TALUKA,
            "district": DISTRICT,
            "state": STATE,
            "owner_name": "Rajesh Kumar Aranya",
            "polygon": FOREST_POLYGON
        }],
        "financial": {
            "annual_income": 120000,
            "subsidy_history": [],
            "loan_details": [],
            "insurance_details": []
        },
        "agriculture": {
            "previously_cultivated_crops": [CROP, "maize"],
            "crop_history": [{"season": "rabi-2025", "crop": CROP, "yield_t_per_ha": 3.2}],
            "yield_records": [{"crop": CROP, "year": 2025, "yield_t_per_ha": 3.2}],
            "existing_government_scheme_benefits": []
        },
        "farmer_category": "small",
        "linked_at": datetime.now(timezone.utc),
        "source": "synthetic-government-database"
    }
    government_profiles.insert_one(gov_profile)
    print("+ Seeding Government Profile for Aadhaar", AADHAAR)

    # 3. Demo Bank Account mapping
    db.demo_bank_accounts.delete_many({"farmer_id": FARMER_ID})
    account_no = "31298765432"
    ifsc = "SBIN0001234"
    db_account_hash = hashlib.sha256(f"{account_no}:{ifsc}".encode()).hexdigest()[:20]
    bank_account = {
        "account_id": "ACC-DEMO-FOREST",
        "account_number": account_no,
        "account_masked": "XXXX8765432",
        "ifsc": ifsc,
        "account_holder": "Rajesh Kumar Aranya",
        "bank_name": "State Bank of India",
        "branch": "Demo Branch, Ramnagar",
        "farmer_id": FARMER_ID,
        "balance": 10000.0,
        "currency": "INR",
        "status": "active",
        "kyc_verified": True,
        "npci_linked": True,
        "created_at": datetime.now(timezone.utc),
        "account_hash": db_account_hash
    }
    db.demo_bank_accounts.insert_one(bank_account)
    print("+ Seeding Demo Bank Account with initial balance INR 10,000")

    # Mocks Database bank account sync
    mocks_db = db.client["mocks"]
    mocks_db.bank_accounts.delete_many({"farmer_id": FARMER_ID})
    mocks_db.bank_accounts.insert_one({
        "farmer_id": FARMER_ID,
        "account_number_hash": "sha256:" + hashlib.sha256(f"ACCOUNT-{account_no}".encode()).hexdigest()[:16],
        "account_number_masked": "XXXX" + account_no[-4:],
        "bank_name": "State Bank of India",
        "ifsc": ifsc,
        "name_on_account": "Rajesh Kumar Aranya",
        "kyc_status": "VERIFIED",
        "balance": 10000.0,
        "frozen": False,
        "created_at": datetime.now(timezone.utc)
    })
    print("+ Seeding sync record in mock bank database")

    # 4. Farmer user profile
    farmers.delete_many({"farmer_id": FARMER_ID})
    farmer_doc = {
        "farmer_id": FARMER_ID,
        "phone": PHONE,
        "username": "Rajesh Kumar Aranya",
        "full_name": "Rajesh Kumar Aranya",
        "hashed_password": hash_password(PASSWORD),
        "aadhaar_hash": ah,
        "aadhaar_masked": "XXXX-XXXX-2109",
        "kyc_status": "verified",
        "role": "farmer",
        "created_at": datetime.now(timezone.utc),
        "state": STATE,
        "district": DISTRICT,
        "taluka": TALUKA,
        "village": VILLAGE,
        "annual_income": 120000.0,
        "farmer_category": "small",
        "bank_details": {
            "bank_name": "State Bank of India",
            "account_number": account_no,
            "ifsc": ifsc,
            "account_holder": "Rajesh Kumar Aranya",
            "updated_at": datetime.now(timezone.utc)
        },
        "land_cards": [{
            "land_id": LAND_ID,
            "state": STATE,
            "district": DISTRICT,
            "taluka": TALUKA,
            "village": VILLAGE,
            "survey_number": SURVEY_NO,
            "land_area_ha": 2.5,
            "owner_name": "Rajesh Kumar Aranya",
            "nitrogen_rating": "Good",
            "phosphorus_rating": "Good",
            "potassium_rating": "Medium",
            "ph_value": 6.8,
            "soil_type": "loamy",
            "polygon": FOREST_POLYGON,
            "created_at": datetime.now(timezone.utc)
        }],
        "land_records": [{
            "land_id": LAND_ID,
            "survey_number": SURVEY_NO,
            "ownership_details": "Self owned",
            "land_area_ha": 2.5,
            "soil_type": "loamy",
            "irrigation_availability": "borewell",
            "village": VILLAGE,
            "taluk": TALUKA,
            "district": DISTRICT,
            "state": STATE,
            "owner_name": "Rajesh Kumar Aranya",
            "polygon": FOREST_POLYGON
        }]
    }
    farmers.insert_one(farmer_doc)
    print("+ Seeding Active Farmer user account")

    # Clean old applications for this demo farmer
    db.applications.delete_many({"farmer_id": FARMER_ID})
    
    print("\n" + "="*50)
    print("DEMO FARMER SEEDED SUCCESSFULLY!")
    print("="*50)
    print(f"Login Phone:       {PHONE}")
    print(f"Login Password:    {PASSWORD}")
    print(f"Aadhaar Number:    {AADHAAR}")
    print(f"State/District:    {STATE} / {DISTRICT}")
    print(f"Survey Number:     {SURVEY_NO}")
    print(f"Crop Type:         {CROP}")
    print(f"Bank details:      Account {account_no} (SBI)")
    print(f"GPS Polygon coordinates:")
    print(f"  {FOREST_POLYGON['coordinates']}")
    print("="*50 + "\n")

if __name__ == "__main__":
    seed_demo_user()
