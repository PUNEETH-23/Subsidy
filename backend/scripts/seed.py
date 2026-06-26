"""Seed a set of realistic Indian agricultural schemes + an admin user.

Idempotent: safe to re-run. Will upsert schemes by scheme_id and create the
admin user only if one with phone 9999999999 does not already exist.
"""

from __future__ import annotations

import os
import sys
from datetime import datetime, timezone

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.db import farmers, government_profiles, land_records, schemes, ensure_indexes
from app.security import hash_password
from app.services.income import aadhaar_hash
from app.services.scheme_scraper import ALL_SCHEMES, upsert_schemes


# SCHEMES constant has been replaced by ALL_SCHEMES imported from scheme_scraper.py


SYNTHETIC_PROFILES = [
    {
        "aadhaar_number": "111122223333",
        "personal": {
            "full_name": "Rajendra Vithal Patil",
            "age": 44,
            "gender": "Male",
            "address": "Survey No. 245/A, Wagholi Village, Haveli Taluka, Pune District, Maharashtra – 412207",
            "contact_details": {"mobile": "9000000001"},
        },
        "land_records": [{
            "land_id": "LND-MH-PUN-001",
            "survey_number": "245/A",
            "ownership_details": "Self owned — Title deed registered 2015",
            "land_area_ha": 2.48,
            "soil_type": "black cotton",
            "irrigation_availability": "borewell",
            "village": "Wagholi",
            "taluk": "Haveli",
            "district": "Pune",
            "state": "Maharashtra",
            "owner_name": "Rajendra Vithal Patil",
            "polygon": {"type": "Polygon", "coordinates": [[[73.8567, 18.5204], [73.8588, 18.5204], [73.8588, 18.5221], [73.8567, 18.5221], [73.8567, 18.5204]]]},
        }],
        "financial": {
            "annual_income": 372000,
            "subsidy_history": [{"scheme_id": "pm-kisan", "year": 2025, "amount": 6000}],
            "loan_details": [{"bank": "State Bank of India", "type": "Kisan Credit Card", "outstanding": 85000}],
            "insurance_details": [{"scheme": "PMFBY", "crop": "wheat", "status": "active"}],
        },
        "agriculture": {
            "previously_cultivated_crops": ["wheat", "sugarcane", "vegetables"],
            "crop_history": [
                {"season": "rabi-2025", "crop": "wheat", "yield_t_per_ha": 3.6},
                {"season": "kharif-2024", "crop": "sugarcane", "yield_t_per_ha": 72.0},
            ],
            "yield_records": [{"crop": "wheat", "year": 2025, "yield_t_per_ha": 3.6}],
            "existing_government_scheme_benefits": ["pm-kisan", "pmfby"],
        },
        "farmer_category": "medium",
    },
    {
        "aadhaar_number": "222233334444",
        "personal": {
            "full_name": "Sunita Arvind Deshmukh",
            "age": 37,
            "gender": "Female",
            "address": "Gut No. 88/B, Niphad Village, Niphad Taluka, Nashik District, Maharashtra – 422303",
            "contact_details": {"mobile": "9000000002"},
        },
        "land_records": [{
            "land_id": "LND-MH-NAS-002",
            "survey_number": "88/B",
            "ownership_details": "Joint ownership with spouse",
            "land_area_ha": 1.15,
            "soil_type": "medium black",
            "irrigation_availability": "canal",
            "village": "Niphad",
            "taluk": "Niphad",
            "district": "Nashik",
            "state": "Maharashtra",
            "owner_name": "Sunita Arvind Deshmukh",
            "polygon": {"type": "Polygon", "coordinates": [[[73.7900, 20.0110], [73.7913, 20.0110], [73.7913, 20.0121], [73.7900, 20.0121], [73.7900, 20.0110]]]},
        }],
        "financial": {
            "annual_income": 210000,
            "subsidy_history": [],
            "loan_details": [],
            "insurance_details": [{"scheme": "PMFBY", "crop": "rice", "status": "expired"}],
        },
        "agriculture": {
            "previously_cultivated_crops": ["rice", "wheat", "pulses"],
            "crop_history": [
                {"season": "kharif-2025", "crop": "rice", "yield_t_per_ha": 4.1},
                {"season": "rabi-2024", "crop": "pulses", "yield_t_per_ha": 1.2},
            ],
            "yield_records": [{"crop": "rice", "year": 2025, "yield_t_per_ha": 4.1}],
            "existing_government_scheme_benefits": [],
        },
        "farmer_category": "small",
    },
    {
        "aadhaar_number": "333344445555",
        "personal": {
            "full_name": "Channappa Basavaraj Gowda",
            "age": 51,
            "gender": "Male",
            "address": "Hissa No. 17/C, Maddur Village, Maddur Taluka, Mandya District, Karnataka – 571428",
            "contact_details": {"mobile": "9000000003"},
        },
        "land_records": [{
            "land_id": "LND-KA-MAN-003",
            "survey_number": "17/C",
            "ownership_details": "Self owned — inherited from father",
            "land_area_ha": 3.7,
            "soil_type": "red loamy",
            "irrigation_availability": "canal",
            "village": "Maddur",
            "taluk": "Maddur",
            "district": "Mandya",
            "state": "Karnataka",
            "owner_name": "Channappa Basavaraj Gowda",
            "polygon": {"type": "Polygon", "coordinates": [[[77.0400, 12.5200], [77.0422, 12.5200], [77.0422, 12.5220], [77.0400, 12.5220], [77.0400, 12.5200]]]},
        }],
        "financial": {
            "annual_income": 560000,
            "subsidy_history": [{"scheme_id": "karnataka-krishi-bhagya", "year": 2024, "amount": 30000}],
            "loan_details": [{"bank": "Canara Bank", "type": "Crop loan", "outstanding": 130000}],
            "insurance_details": [],
        },
        "agriculture": {
            "previously_cultivated_crops": ["sugarcane", "maize", "ragi"],
            "crop_history": [
                {"season": "kharif-2025", "crop": "sugarcane", "yield_t_per_ha": 78.4},
                {"season": "kharif-2024", "crop": "maize", "yield_t_per_ha": 6.2},
            ],
            "yield_records": [{"crop": "sugarcane", "year": 2025, "yield_t_per_ha": 78.4}],
            "existing_government_scheme_benefits": ["karnataka-krishi-bhagya"],
        },
        "farmer_category": "medium",
    },
    {
        "aadhaar_number": "444455556666",
        "personal": {
            "full_name": "Gurpreet Kaur Sandhu",
            "age": 42,
            "gender": "Female",
            "address": "Murabba No. 34, Phillaur Village, Phillaur Tehsil, Jalandhar District, Punjab – 144410",
            "contact_details": {"mobile": "9000000004"},
        },
        "land_records": [{
            "land_id": "LND-PB-JAL-004",
            "survey_number": "34/A",
            "ownership_details": "Self owned",
            "land_area_ha": 4.05,
            "soil_type": "alluvial",
            "irrigation_availability": "tubewell",
            "village": "Phillaur",
            "taluk": "Phillaur",
            "district": "Jalandhar",
            "state": "Punjab",
            "owner_name": "Gurpreet Kaur Sandhu",
            "polygon": {"type": "Polygon", "coordinates": [[[75.7890, 31.0200], [75.7915, 31.0200], [75.7915, 31.0222], [75.7890, 31.0222], [75.7890, 31.0200]]]},
        }],
        "financial": {
            "annual_income": 680000,
            "subsidy_history": [
                {"scheme_id": "pmfby", "year": 2025, "amount": 15000},
                {"scheme_id": "pm-kisan", "year": 2024, "amount": 6000},
            ],
            "loan_details": [{"bank": "Punjab National Bank", "type": "KCC", "outstanding": 200000}],
            "insurance_details": [{"scheme": "PMFBY", "crop": "wheat", "status": "active"}],
        },
        "agriculture": {
            "previously_cultivated_crops": ["wheat", "rice", "mustard"],
            "crop_history": [
                {"season": "rabi-2025", "crop": "wheat", "yield_t_per_ha": 4.8},
                {"season": "kharif-2024", "crop": "rice", "yield_t_per_ha": 5.2},
            ],
            "yield_records": [{"crop": "wheat", "year": 2025, "yield_t_per_ha": 4.8}],
            "existing_government_scheme_benefits": ["pm-kisan", "pmfby"],
        },
        "farmer_category": "large",
    },
    {
        "aadhaar_number": "555566667777",
        "personal": {
            "full_name": "Mohan Lal Meena",
            "age": 58,
            "gender": "Male",
            "address": "Khasra No. 112, Tonk Road, Sawai Madhopur District, Rajasthan – 322001",
            "contact_details": {"mobile": "9000000005"},
        },
        "land_records": [{
            "land_id": "LND-RJ-SAW-005",
            "survey_number": "112/B",
            "ownership_details": "Self owned — patta issued 2012",
            "land_area_ha": 0.85,
            "soil_type": "sandy loam",
            "irrigation_availability": "rainfed",
            "village": "Chauth Ka Barwara",
            "taluk": "Sawai Madhopur",
            "district": "Sawai Madhopur",
            "state": "Rajasthan",
            "owner_name": "Mohan Lal Meena",
            "polygon": {"type": "Polygon", "coordinates": [[[76.3550, 26.0100], [76.3565, 26.0100], [76.3565, 26.0113], [76.3550, 26.0113], [76.3550, 26.0100]]]},
        }],
        "financial": {
            "annual_income": 145000,
            "subsidy_history": [],
            "loan_details": [{"bank": "Rajasthan Gramin Bank", "type": "Short-term crop loan", "outstanding": 30000}],
            "insurance_details": [],
        },
        "agriculture": {
            "previously_cultivated_crops": ["pulses", "vegetables", "maize"],
            "crop_history": [
                {"season": "kharif-2025", "crop": "maize", "yield_t_per_ha": 2.8},
                {"season": "rabi-2024", "crop": "pulses", "yield_t_per_ha": 0.9},
            ],
            "yield_records": [{"crop": "maize", "year": 2025, "yield_t_per_ha": 2.8}],
            "existing_government_scheme_benefits": [],
        },
        "farmer_category": "marginal",
    },
    {
        "aadhaar_number": "666677778888",
        "personal": {
            "full_name": "Annapurna Venkata Rao",
            "age": 46,
            "gender": "Female",
            "address": "D.No. 5-12, Guntur Rural Mandal, Guntur District, Andhra Pradesh – 522034",
            "contact_details": {"mobile": "9000000006"},
        },
        "land_records": [{
            "land_id": "LND-AP-GUN-006",
            "survey_number": "201/3",
            "ownership_details": "Joint ownership — self and husband",
            "land_area_ha": 1.62,
            "soil_type": "black cotton",
            "irrigation_availability": "drip irrigation",
            "village": "Tadepalle",
            "taluk": "Guntur Rural",
            "district": "Guntur",
            "state": "Andhra Pradesh",
            "owner_name": "Annapurna Venkata Rao",
            "polygon": {"type": "Polygon", "coordinates": [[[80.4350, 16.2900], [80.4370, 16.2900], [80.4370, 16.2918], [80.4350, 16.2918], [80.4350, 16.2900]]]},
        }],
        "financial": {
            "annual_income": 295000,
            "subsidy_history": [{"scheme_id": "kcc", "year": 2024, "amount": 5000}],
            "loan_details": [{"bank": "Andhra Pradesh Grameena Vikas Bank", "type": "Crop loan", "outstanding": 75000}],
            "insurance_details": [{"scheme": "PMFBY", "crop": "cotton", "status": "active"}],
        },
        "agriculture": {
            "previously_cultivated_crops": ["cotton", "chilli", "vegetables"],
            "crop_history": [
                {"season": "kharif-2025", "crop": "cotton", "yield_t_per_ha": 1.8},
                {"season": "kharif-2024", "crop": "chilli", "yield_t_per_ha": 3.5},
            ],
            "yield_records": [{"crop": "cotton", "year": 2025, "yield_t_per_ha": 1.8}],
            "existing_government_scheme_benefits": ["kcc"],
        },
        "farmer_category": "small",
    },
]


def seed_schemes() -> None:
    # Clear old schemes first to ensure no non-RAG schemes remain
    schemes.delete_many({})
    count = upsert_schemes(ALL_SCHEMES)
    print(f"Upserted {count} schemes ({sum(1 for s in ALL_SCHEMES if s.get('scheme_type')=='central')} central, "
          f"{sum(1 for s in ALL_SCHEMES if s.get('scheme_type')=='state')} state).")


def seed_admin() -> None:
    admin = farmers.find_one({"phone": "9999999999"})
    doc = {
        "farmer_id": "ADMIN-0001",
        "full_name": "System Admin",
        "phone": "9999999999",
        "hashed_password": hash_password("admin123"),
        "state": "Maharashtra",
        "district": "Pune",
        "annual_income": 0.0,
        "role": "admin",
    }
    if admin:
        farmers.update_one({"phone": "9999999999"}, {"$set": doc})
        print("Updated existing admin password.")
    else:
        doc["created_at"] = datetime.now(timezone.utc)
        farmers.insert_one(doc)
        print("Created admin: phone=9999999999  password=admin123")


def seed_government_profiles() -> None:
    for profile in SYNTHETIC_PROFILES:
        aadhaar_number = profile["aadhaar_number"]
        profile_body = {k: v for k, v in profile.items() if k != "aadhaar_number"}
        doc = {
            **profile_body,
            "aadhaar_hash": aadhaar_hash(aadhaar_number),
            "source": "synthetic-government-database",
            "updated_at": datetime.now(timezone.utc),
        }
        government_profiles.update_one({"aadhaar_hash": doc["aadhaar_hash"]}, {"$set": doc}, upsert=True)
        for land in doc["land_records"]:
            land_records.update_one(
                {"land_id": land["land_id"]},
                {"$set": {
                    **land,
                    "farmer_aadhaar_hash": doc["aadhaar_hash"],
                    "cadastral_land_ha": land["land_area_ha"],
                    "soil_type": land["soil_type"],
                    "parcel_polygon": land["polygon"],
                }},
                upsert=True,
            )
    print(f"Upserted {len(SYNTHETIC_PROFILES)} synthetic Aadhaar-linked government profiles.")


if __name__ == "__main__":
    ensure_indexes()
    seed_schemes()
    seed_government_profiles()
    seed_admin()
    print("Seed complete.")
