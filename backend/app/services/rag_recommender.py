import json
import logging
from typing import Any
from ..db import schemes
from .grok_client import ask_grok

log = logging.getLogger(__name__)


async def recommend_subsidies(farmer: dict[str, Any]) -> list[dict[str, Any]]:
    """Recommend eligible subsidies for a farmer based on their profile data using Grok reasoning.
    
    Advisory only. Outputs:
      - list of {scheme_name: str, match_reason: str, confidence: float}
    """
    try:
        # Fetch all available schemes from DB
        db_schemes = list(schemes.find({}, {"_id": 0}))
        
        # Get land size
        land_size = 0.0
        if farmer.get('land_records') and len(farmer['land_records']) > 0:
            land_size = float(farmer['land_records'][0].get('land_area_ha', 0.0) or 0.0)
        elif farmer.get('land_cards') and len(farmer['land_cards']) > 0:
            land_size = float(farmer['land_cards'][0].get('land_area_ha', 0.0) or 0.0)

        # Extract crop list from crop history list (which can contain strings or dictionaries)
        crop_list = []
        if isinstance(farmer.get('crop_history'), list):
            for c in farmer['crop_history']:
                if isinstance(c, dict):
                    val = c.get('crop') or c.get('crop_type')
                    if val:
                        crop_list.append(str(val))
                elif c:
                    crop_list.append(str(c))
        crop_history_str = ', '.join(crop_list) if crop_list else 'N/A'

        # Build farmer profile context
        profile_str = (
            f"Farmer State: {farmer.get('state', 'N/A')}\n"
            f"Farmer District: {farmer.get('district', 'N/A')}\n"
            f"Annual Income: Rs. {farmer.get('annual_income', 0)}\n"
            f"Land Size (hectares): {land_size}\n"
            f"Farmer Category: {farmer.get('farmer_category', 'marginal')}\n"
            f"Crop History: {crop_history_str}"
        )
        
        schemes_str = ""
        for i, s in enumerate(db_schemes):
            schemes_str += (
                f"\nScheme {i+1}:\n"
                f"- ID: {s.get('scheme_id')}\n"
                f"- Name: {s.get('scheme_name')}\n"
                f"- Description: {s.get('description')}\n"
                f"- Crop Required: {s.get('crop_required')}\n"
                f"- Hectares Range: {s.get('min_land_hectares')} to {s.get('max_land_hectares')}\n"
                f"- Max Income Limit: Rs. {s.get('max_income')}\n"
                f"- Eligible States: {s.get('eligible_states')}\n"
            )

        system_prompt = (
            "You are a structured JSON recommendation agent. Your task is to match a farmer's profile against "
            "available agricultural schemes and return a ranked list of recommended schemes.\n\n"
            "Respond ONLY with a JSON list of objects. Do not include markdown code block syntax (like ```json) or explanation. "
            "Each object must have the following keys:\n"
            "- 'scheme_name': the exact name of the scheme\n"
            "- 'match_reason': a friendly 1-2 sentence explanation of why this scheme matches the farmer's land size, location, crop history, or income\n"
            "- 'confidence': a float between 0.0 and 1.0 representing how strongly it fits the criteria\n\n"
            "Format example:\n"
            "[\n"
            "  {\"scheme_name\": \"PM-KISAN\", \"match_reason\": \"Since you have 1.2 hectares of land, you qualify for this income support.\", \"confidence\": 0.95}\n"
            "]"
        )
        
        user_message = (
            f"FARMER PROFILE:\n{profile_str}\n\n"
            f"AVAILABLE SCHEMES:\n{schemes_str}\n\n"
            "Please analyze and return the matched schemes list as JSON."
        )

        response_text = await ask_grok(system_prompt, user_message, json_mode=True)
        
        # Parse JSON output
        cleaned_text = response_text.strip()
        if cleaned_text.startswith("```json"):
            cleaned_text = cleaned_text[7:]
        if cleaned_text.endswith("```"):
            cleaned_text = cleaned_text[:-3]
        cleaned_text = cleaned_text.strip()
        
        recommendations = json.loads(cleaned_text)
        if isinstance(recommendations, list):
            return recommendations
        return []
    except Exception as exc:
        log.warning("Failed to recommend subsidies using RAG: %s. Attempting dynamic database fallback.", exc)
        try:
            return dynamic_rule_based_recommendations(farmer, db_schemes)
        except Exception as fallback_exc:
            log.error("Dynamic fallback failed: %s", fallback_exc)
            raise exc


def dynamic_rule_based_recommendations(farmer: dict[str, Any], db_schemes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Determine eligible schemes purely by matching profile coordinates, land sizes, and crop types dynamically."""
    results = []
    farmer_land = 0.0
    if farmer.get('land_records') and isinstance(farmer['land_records'], list) and len(farmer['land_records']) > 0:
        farmer_land = float(farmer['land_records'][0].get('land_area_ha', 0.0) or 0.0)
    elif farmer.get('land_cards') and isinstance(farmer['land_cards'], list) and len(farmer['land_cards']) > 0:
        farmer_land = float(farmer['land_cards'][0].get('land_area_ha', 0.0) or 0.0)
        
    farmer_income = float(farmer.get('annual_income', 0.0) or 0.0)

    farmer_crops = []
    if isinstance(farmer.get('crop_history'), list):
        for c in farmer['crop_history']:
            if isinstance(c, dict):
                val = c.get('crop') or c.get('crop_type')
                if val:
                    farmer_crops.append(str(val).lower())
            elif c:
                farmer_crops.append(str(c).lower())

    farmer_state = str(farmer.get('state', '')).lower()

    for s in db_schemes:
        # Check land boundary
        try:
            min_land = float(s.get('min_land_hectares') or 0.0)
            max_land = float(s.get('max_land_hectares') or 999999.0)
            if not (min_land <= farmer_land <= max_land):
                continue
        except Exception:
            pass

        # Check income threshold
        try:
            max_income = float(s.get('max_income') or 99999999.0)
            if farmer_income > max_income:
                continue
        except Exception:
            pass

        # Check crop constraints
        crop_req = str(s.get('crop_required', '')).lower()
        if crop_req and crop_req != 'any' and crop_req not in farmer_crops:
            continue

        # Check state constraints
        eligible_states = [str(st).lower() for st in s.get('eligible_states', [])] if isinstance(s.get('eligible_states'), list) else []
        if eligible_states and 'all' not in eligible_states and farmer_state not in eligible_states:
            continue

        results.append({
            "scheme_name": s.get("scheme_name"),
            "match_reason": f"Matches your declared land size ({farmer_land} ha) and regional eligibility criteria.",
            "confidence": 0.80
        })
    return results[:3]
