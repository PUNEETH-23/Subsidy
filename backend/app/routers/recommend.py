import logging
from fastapi import APIRouter, Depends, HTTPException
from typing import List, Dict, Any

from ..db import farmers
from ..security import get_current_active_user
from ..services.rag_recommender import recommend_subsidies

router = APIRouter()
log = logging.getLogger(__name__)


@router.post("/recommend", response_model=List[Dict[str, Any]])
@router.get("/recommend", response_model=List[Dict[str, Any]])
async def recommend_matches(current_user: dict = Depends(get_current_active_user)):
    farmer = farmers.find_one({"farmer_id": current_user["sub"]})
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer profile not found")

    # Check if user has any land records or land cards registered
    has_land_cards = len(farmer.get("land_cards") or []) > 0
    has_land_records = len(farmer.get("land_records") or []) > 0
    if not (has_land_cards or has_land_records):
        raise HTTPException(
            status_code=400,
            detail="No registered land records or land cards found. Please add a Soil/Land Health Card first to check matched subsidies."
        )

    log.info("Computing subsidy recommendations for farmer_id=%s", current_user["sub"])
    matches = await recommend_subsidies(farmer)
    return matches
