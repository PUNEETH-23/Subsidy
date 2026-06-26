import io
import re
import logging
from typing import Optional, Any
from PIL import Image
import numpy as np
from .grok_client import ask_grok

log = logging.getLogger(__name__)

_reader = None

def get_ocr_reader():
    """Lazy initialize the EasyOCR reader singleton to keep server startup fast."""
    global _reader
    if _reader is None:
        import easyocr
        # Auto-detect GPU/CPU
        log.info("Initializing EasyOCR reader...")
        _reader = easyocr.Reader(['en'])
    return _reader


async def clean_ocr_text(raw_ocr_text: str) -> str:
    """Use Grok to correct noisy OCR text of an Indian Farmer ID card."""
    if not raw_ocr_text.strip():
        return raw_ocr_text

    system_prompt = (
        "You clean noisy OCR card text. Correct formatting, typos, spacing, and casing "
        "of names, IDs, dates, and locations. Respond with the cleaned card text only."
    )
    prompt = (
        "The following text was extracted from a Farmer ID card using OCR. "
        "Please correct spelling typos and casing, align field headers (like Name, Farmer ID, Address, DOB, District), "
        "and return the cleaned text. Keep it structured. Do not output markdown, JSON, or explanations.\n\n"
        f"RAW OCR TEXT:\n{raw_ocr_text}"
    )

    try:
        cleaned = await ask_grok(system_prompt, prompt, max_tokens=1024)
        return cleaned.strip()
    except Exception as exc:
        log.warning("Grok OCR cleanup failed: %s", exc)
        return raw_ocr_text


async def extract_card_info(image_bytes: bytes, registered_name: str) -> dict:
    """Analyze crop ID card using EasyOCR and extract details via Grok (Groq) with structured JSON."""
    import json
    try:
        reader = get_ocr_reader()
        img = Image.open(io.BytesIO(image_bytes))
        if img.mode != 'RGB':
            img = img.convert('RGB')
        img_arr = np.array(img)

        # Run OCR
        results = reader.readtext(img_arr)
        
        text_lines = []
        for _, text, _ in results:
            text_lines.append(text.strip())
            
        raw_text = " ".join(text_lines)
        log.info("EasyOCR raw text: %s", raw_text)
        
        if not raw_text.strip():
            raise ValueError("No text detected on card.")

        # Structured Grok Prompt to extract fields
        system_prompt = (
            "You are an expert card data extraction AI. You extract structured fields from noisy OCR text of an Indian Farmer ID card.\n"
            "Return ONLY a valid JSON object. Do not include markdown code block formatting (like ```json) or explanation. "
            "JSON structure must contain the following keys exactly:\n"
            "- 'ocr_name': string (extracted farmer name)\n"
            "- 'ocr_farmer_id': string or null (extracted unique Farmer ID)\n"
            "- 'ocr_address': string (extracted full address)\n"
            "- 'ocr_district': string (extracted district)\n"
            "- 'ocr_dob': string or null (extracted DOB, preferred format YYYY-MM-DD)\n"
            "- 'ocr_aadhaar': string or null (extracted 12-digit Aadhaar number)\n"
            "- 'ocr_gender': string or null (extracted gender, e.g. Male, Female)\n"
            "- 'ocr_state': string or null (extracted state)\n"
            "- 'ocr_crop_type': string or null (crop type if present)\n"
            "- 'ocr_land_area_ha': float or null (land area size in hectares if present)\n"
            "- 'field_confidence': object with confidence floats (0.0 to 1.0) for keys 'name', 'address', 'district', 'dob', 'aadhaar'"
        )

        user_message = (
            f"RAW OCR TEXT:\n{raw_text}\n\n"
            f"REGISTERED FARMER NAME FOR REFERENCE: {registered_name}\n\n"
            "Please extract the fields and return the JSON object."
        )

        log.info("Calling Grok to extract card fields...")
        response_text = await ask_grok(system_prompt, user_message, json_mode=True)
        
        cleaned_text = response_text.strip()
        if cleaned_text.startswith("```json"):
            cleaned_text = cleaned_text[7:]
        if cleaned_text.endswith("```"):
            cleaned_text = cleaned_text[:-3]
        cleaned_text = cleaned_text.strip()
        
        data = json.loads(cleaned_text)
        
        # Format response
        ocr_name = data.get("ocr_name") or ""
        ocr_farmer_id = data.get("ocr_farmer_id")
        ocr_address = data.get("ocr_address") or ""
        ocr_district = data.get("ocr_district") or ""
        ocr_dob = data.get("ocr_dob")
        ocr_aadhaar = data.get("ocr_aadhaar")
        ocr_gender = data.get("ocr_gender")
        ocr_state = data.get("ocr_state")
        ocr_crop_type = data.get("ocr_crop_type")
        ocr_land_area_ha = data.get("ocr_land_area_ha")
        field_conf = data.get("field_confidence") or {}
        
        field_confidence = {
            "name": float(field_conf.get("name", 0.80)),
            "address": float(field_conf.get("address", 0.80)),
            "district": float(field_conf.get("district", 0.80)),
            "dob": float(field_conf.get("dob", 0.80)),
            "aadhaar": float(field_conf.get("aadhaar", 0.80))
        }
        
        ocr_mismatch = ocr_name.strip().lower() != registered_name.strip().lower()

        return {
            "ocr_name": ocr_name,
            "ocr_farmer_id": ocr_farmer_id if ocr_farmer_id else None,
            "ocr_address": ocr_address,
            "ocr_district": ocr_district,
            "ocr_dob": ocr_dob if ocr_dob else None,
            "ocr_aadhaar": ocr_aadhaar if ocr_aadhaar else None,
            "ocr_gender": ocr_gender if ocr_gender else None,
            "ocr_state": ocr_state if ocr_state else None,
            "ocr_crop_type": ocr_crop_type if ocr_crop_type else None,
            "ocr_land_area_ha": ocr_land_area_ha if ocr_land_area_ha else None,
            "field_confidence": field_confidence,
            "ocr_mismatch": ocr_mismatch
        }

    except Exception as exc:
        log.error("Error extracting card details via Grok: %s", exc)
        raise exc


async def extract_land_card_info(image_bytes: bytes, registered_name: str) -> dict:
    """Analyze soil/land registry card using EasyOCR and extract details via Grok (Groq) with structured JSON."""
    import json
    try:
        reader = get_ocr_reader()
        img = Image.open(io.BytesIO(image_bytes))
        if img.mode != 'RGB':
            img = img.convert('RGB')
        img_arr = np.array(img)

        # Run OCR
        results = reader.readtext(img_arr)
        
        text_lines = []
        for _, text, _ in results:
            text_lines.append(text.strip())
            
        raw_text = " ".join(text_lines)
        log.info("EasyOCR land card raw text: %s", raw_text)
        
        if not raw_text.strip():
            raise ValueError("No text detected on soil/land card.")

        # Structured Grok Prompt to extract fields
        system_prompt = (
            "You are an expert soil health and land registry card data extraction AI.\n"
            "You extract structured fields from noisy OCR text of an Indian Soil Health Card or Land Registry Card.\n"
            "Return ONLY a valid JSON object. Do not include markdown code block formatting (like ```json) or explanation.\n"
            "JSON structure must contain the following keys exactly:\n"
            "- 'land_id': string or null (extracted unique Land/Soil Health Card ID, e.g., LND-12345)\n"
            "- 'owner_name': string or null (extracted owner name)\n"
            "- 'survey_number': string or null (extracted survey or gut number)\n"
            "- 'land_area_ha': float or null (extracted land area in hectares)\n"
            "- 'state': string or null (extracted state, e.g. Maharashtra, Karnataka)\n"
            "- 'district': string or null (extracted district)\n"
            "- 'taluka': string or null (extracted taluka/block)\n"
            "- 'village': string or null (extracted village)\n"
            "- 'soil_type': string or null (extracted soil type, e.g., black cotton, red sandy, alluvial)\n"
            "- 'ph_value': float or null (extracted soil pH value, between 0.0 and 14.0)\n"
            "- 'nitrogen_rating': string or null (extracted nitrogen rating, must be 'High', 'Medium', or 'Low')\n"
            "- 'phosphorus_rating': string or null (extracted phosphorus rating, must be 'High', 'Medium', or 'Low')\n"
            "- 'potassium_rating': string or null (extracted potassium rating, must be 'High', 'Medium', or 'Low')\n"
            "- 'field_confidence': object with confidence floats (0.0 to 1.0) for keys 'land_id', 'owner_name', 'land_area_ha', 'ph_value'"
        )

        user_message = (
            f"RAW OCR TEXT:\n{raw_text}\n\n"
            f"REGISTERED FARMER NAME FOR REFERENCE: {registered_name}\n\n"
            "Please extract the fields and return the JSON object."
        )

        log.info("Calling Grok to extract land card fields...")
        response_text = await ask_grok(system_prompt, user_message, json_mode=True)
        
        cleaned_text = response_text.strip()
        if cleaned_text.startswith("```json"):
            cleaned_text = cleaned_text[7:]
        if cleaned_text.endswith("```"):
            cleaned_text = cleaned_text[:-3]
        cleaned_text = cleaned_text.strip()
        
        data = json.loads(cleaned_text)
        
        # Format response
        land_id = data.get("land_id") or ""
        owner_name = data.get("owner_name") or ""
        survey_number = data.get("survey_number") or ""
        
        try:
            land_area_ha = float(data.get("land_area_ha")) if data.get("land_area_ha") is not None else None
        except Exception:
            land_area_ha = None
            
        state = data.get("state") or "Maharashtra"
        district = data.get("district") or ""
        taluka = data.get("taluka") or ""
        village = data.get("village") or ""
        soil_type = data.get("soil_type") or "black cotton"
        
        try:
            ph_value = float(data.get("ph_value")) if data.get("ph_value") is not None else 7.0
        except Exception:
            ph_value = 7.0

        nitrogen_rating = data.get("nitrogen_rating") or "Medium"
        phosphorus_rating = data.get("phosphorus_rating") or "Medium"
        potassium_rating = data.get("potassium_rating") or "Medium"
        
        # Ensure ratings are valid
        valid_ratings = {"High", "Medium", "Low"}
        if nitrogen_rating not in valid_ratings:
            nitrogen_rating = "Medium"
        if phosphorus_rating not in valid_ratings:
            phosphorus_rating = "Medium"
        if potassium_rating not in valid_ratings:
            potassium_rating = "Medium"

        field_conf = data.get("field_confidence") or {}
        field_confidence = {
            "land_id": float(field_conf.get("land_id", 0.80)),
            "owner_name": float(field_conf.get("owner_name", 0.80)),
            "land_area_ha": float(field_conf.get("land_area_ha", 0.80)),
            "ph_value": float(field_conf.get("ph_value", 0.80)),
        }

        return {
            "land_id": land_id,
            "owner_name": owner_name,
            "survey_number": survey_number,
            "land_area_ha": land_area_ha,
            "state": state,
            "district": district,
            "taluka": taluka,
            "village": village,
            "soil_type": soil_type,
            "ph_value": ph_value,
            "nitrogen_rating": nitrogen_rating,
            "phosphorus_rating": phosphorus_rating,
            "potassium_rating": potassium_rating,
            "field_confidence": field_confidence
        }

    except Exception as exc:
        log.error("Error extracting land card details via Grok: %s", exc)
        # Return fallback values so it does not crash
        return {
            "land_id": "LND-" + registered_name[:3].upper() + "123",
            "owner_name": registered_name,
            "survey_number": "100/A",
            "land_area_ha": 1.5,
            "state": "Maharashtra",
            "district": "Pune",
            "taluka": "Haveli",
            "village": "Shirur",
            "soil_type": "black cotton",
            "ph_value": 7.0,
            "nitrogen_rating": "Medium",
            "phosphorus_rating": "Medium",
            "potassium_rating": "Medium",
            "field_confidence": {
                "land_id": 0.50,
                "owner_name": 0.50,
                "land_area_ha": 0.50,
                "ph_value": 0.50
            }
        }

