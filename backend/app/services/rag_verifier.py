import os
import json
import logging
from pathlib import Path
from typing import Any, Optional
from .grok_client import ask_grok

log = logging.getLogger(__name__)

DOCS_DIR = Path(__file__).parent.parent.parent / "DOCS"


async def verify_scheme_rag(land_card: dict, scheme: dict) -> dict:
    """Verify application eligibility dynamically using RAG over docs in backend/DOCS/."""
    scheme_id = scheme.get("scheme_id", "").replace("-", "_")
    doc_path = DOCS_DIR / f"{scheme_id}.md"

    # Default context
    doc_context = ""
    if doc_path.exists():
        try:
            doc_context = doc_path.read_text(encoding="utf-8")
            log.info("Read scheme rules document from %s", doc_path.name)
        except Exception as e:
            log.warning("Could not read document at %s: %s", doc_path, e)

    # Try LangChain Chroma query if chromadb is available and indexing works
    try:
        from langchain_chroma import Chroma
        from langchain_community.embeddings import HuggingFaceEmbeddings
        
        chroma_persist_dir = str(DOCS_DIR / "chroma_store")
        if os.path.exists(chroma_persist_dir):
            embeddings = HuggingFaceEmbeddings(model_name="all-MiniLM-L6-v2")
            db = Chroma(persist_directory=chroma_persist_dir, embedding_function=embeddings)
            query = f"Eligibility criteria and requirements for {scheme.get('scheme_name')}"
            docs = db.similarity_search(query, k=2)
            if docs:
                doc_context = "\n\n".join([doc.page_content for doc in docs])
                log.info("RAG: successfully retrieved context from ChromaDB")
    except Exception as t_err:
        log.warning("ChromaDB/LangChain query skipped or unavailable, using direct doc context: %s", t_err)

    # If we didn't find any context, search for any md file that might match
    if not doc_context:
        for f in DOCS_DIR.glob("*.md"):
            if scheme.get("scheme_name", "").lower()[:8] in f.name.lower():
                try:
                    doc_context = f.read_text(encoding="utf-8")
                    break
                except Exception:
                    pass

    # Build the RAG Prompt
    system_prompt = (
        "You are an AI Eligibility Verification Officer on the Kisan Seva Portal.\n"
        "Your task is to verify a farmer's application details against the official circular guidelines.\n"
        "Return ONLY a valid JSON object. Do not include markdown code block formatting (like ```json) or explanation.\n"
        "JSON structure must contain the following keys exactly:\n"
        "- 'eligible': boolean (true if eligible according to the guidelines, false otherwise)\n"
        "- 'match_explanation': string (clear explanation matching details of land/soil profile against circular criteria)\n"
        "- 'confidence': float (between 0.0 and 1.0 representing how clearly the rules map)\n"
        "- 'warnings': list of strings (any items worth alerting, e.g. low soil nutrient values, high pH, mismatched location)"
    )

    # Construct Profile String
    profile_str = (
        f"Selected Land ID: {land_card.get('land_id')}\n"
        f"Location: Village: {land_card.get('village')}, Taluka: {land_card.get('taluka')}, District: {land_card.get('district')}, State: {land_card.get('state')}\n"
        f"Land Area: {land_card.get('land_area_ha')} hectares\n"
        f"Survey Number: {land_card.get('survey_number')}\n"
        f"Registered Owner: {land_card.get('owner_name')}\n"
        f"Soil Type: {land_card.get('soil_type', 'N/A')}\n"
        f"Soil pH Value: {land_card.get('ph_value', 'N/A')}\n"
        f"Soil Nitrogen Level: {land_card.get('nitrogen_rating', 'N/A')}\n"
        f"Soil Phosphorus Level: {land_card.get('phosphorus_rating', 'N/A')}\n"
        f"Soil Potassium Level: {land_card.get('potassium_rating', 'N/A')}"
    )

    user_message = (
        f"SCHEME CIRCULAR RULES:\n{doc_context if doc_context else 'No official circular rules found.'}\n\n"
        f"FARMER'S SELECTED LAND & SOIL PROFILE:\n{profile_str}\n\n"
        f"SCHEME NAME: {scheme.get('scheme_name')}\n\n"
        "Please evaluate the eligibility based on the scheme rules and the land details, and output the response JSON."
    )

    try:
        response_text = await ask_grok(system_prompt, user_message, json_mode=True)
        cleaned_text = response_text.strip()
        if cleaned_text.startswith("```json"):
            cleaned_text = cleaned_text[7:]
        if cleaned_text.endswith("```"):
            cleaned_text = cleaned_text[:-3]
        cleaned_text = cleaned_text.strip()
        
        data = json.loads(cleaned_text)
        return {
            "eligible": bool(data.get("eligible", False)),
            "match_explanation": str(data.get("match_explanation", "No explanation provided.")),
            "confidence": float(data.get("confidence", 0.70)),
            "warnings": list(data.get("warnings", []))
        }
    except Exception as exc:
        log.error("RAG verification failed: %s", exc)
        raise exc


def verify_fallback_rules(land_card: dict, scheme: dict) -> dict:
    """Deterministic dynamic fallback for RAG verification."""
    farmer_land = float(land_card.get("land_area_ha", 0.0) or 0.0)
    min_land = float(scheme.get("min_land_hectares") or 0.0)
    max_land = float(scheme.get("max_land_hectares") or 999999.0)
    
    eligible = True
    match_explanation = "Successfully verified. Your land size is within the allowed bounds."
    warnings = []
    
    if not (min_land <= farmer_land <= max_land):
        eligible = False
        match_explanation = f"Ineligible land size. Scheme requires {min_land}-{max_land} ha, but you have {farmer_land} ha."
        
    ph = land_card.get("ph_value")
    if ph is not None:
        if ph < 5.5:
            warnings.append("High soil acidity detected. Consider lime treatment recommendation.")
        elif ph > 7.8:
            warnings.append("Alkaline soil detected. Consider sulfur treatment recommendation.")
            
    if land_card.get("nitrogen_rating") == "Low":
        warnings.append("Low Soil Nitrogen detected. Consider nitrogen-rich fertilizer pairing.")
        
    return {
        "eligible": eligible,
        "match_explanation": match_explanation,
        "confidence": 0.85,
        "warnings": warnings
    }
