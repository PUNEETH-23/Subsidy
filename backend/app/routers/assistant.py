import logging
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel

from ..db import applications, farmers, schemes
from ..security import get_current_active_user
from ..services.grok_client import ask_grok

router = APIRouter()
log = logging.getLogger(__name__)


class ChatRequest(BaseModel):
    message: str


class ChatResponse(BaseModel):
    response: str


@router.post("/chat", response_model=ChatResponse)
async def chat_assistant(body: ChatRequest, current_user: dict = Depends(get_current_active_user)):
    farmer = farmers.find_one({"farmer_id": current_user["sub"]})
    if not farmer:
        raise HTTPException(status_code=404, detail="Farmer profile not found")

    # Fetch farmer's latest application status
    latest_app = applications.find_one(
        {"farmer_id": current_user["sub"]},
        sort=[("created_at", -1)]
    )

    app_context = "No active application has been submitted yet."
    if latest_app:
        scheme = schemes.find_one({"scheme_id": latest_app["scheme_id"]})
        scheme_name = scheme["scheme_name"] if scheme else latest_app["scheme_id"]
        app_context = (
            f"Active Application ID: {latest_app['application_id']}\n"
            f"Scheme Applied: {scheme_name}\n"
            f"Current Status: {latest_app['status']}\n"
            f"Land Declared (hectares): {latest_app['declared_land_ha']}\n"
            f"Crop Declared: {latest_app['crop_type']}\n"
            f"Date Submitted: {latest_app['created_at'].isoformat() if latest_app.get('created_at') else 'N/A'}"
        )

    system_prompt = (
        "You are an AI Farmer Assistant on the AI Agricultural Subsidy Platform.\n"
        "Your goal is to answer the farmer's questions about general subsidy guidelines, documents, "
        "and help explain their application status, using natural and clear language.\n\n"
        f"Farmer Profile:\n- Username: {farmer.get('username')}\n- State: {farmer.get('state', 'N/A')}\n"
        f"- District: {farmer.get('district', 'N/A')}\n- KYC Status: {farmer.get('kyc_status', 'pending')}\n\n"
        f"Farmer's Application Context:\n{app_context}\n\n"
        "CRITICAL ARCHITECTURAL GUARDRAILS:\n"
        "1. You are an advisory layer ONLY. You cannot decide eligibility, approve, or reject applications.\n"
        "2. Do NOT disclose raw risk scorecard formulas, specific mathematical weights of fraud checks, "
        "or internal scorecard metrics to prevent gaming the system. Explain status constructively (e.g., "
        "if status is FLAGGED, explain that it requires administrative review or document verification "
        "for parcel borders, crop records, or NDVI satellite updates).\n"
        "3. Always keep your response supportive and advisory. Suggest contacting administrative officers if "
        "they need final manual overrides."
    )

    try:
        response_text = await ask_grok(system_prompt, body.message)
    except Exception as exc:
        log.warning("Grok AI assistant failed: %s. Falling back to dynamic database rules assistant.", exc)
        response_text = dynamic_rules_assistant(body.message, farmer, latest_app)

    return ChatResponse(response=response_text)


def dynamic_rules_assistant(message: str, farmer: dict, latest_app: dict | None) -> str:
    """Fallback rule-based assistant answering questions dynamically using actual DB details."""
    msg_lower = message.lower()
    
    if "status" in msg_lower or "application" in msg_lower or "app" in msg_lower or "progress" in msg_lower:
        if not latest_app:
            return "Hello! I checked our records, but you haven't submitted any subsidy applications yet. Once you submit one, I can track its verification process here."
        
        status = latest_app.get("status", "SUBMITTED")
        scheme_id = latest_app.get("scheme_id", "the selected scheme")
        
        status_explanations = {
            "SUBMITTED": "has been submitted and is in the queue for processing.",
            "VERIFYING": "is currently undergoing satellite crop NDVI validation and geofencing checks.",
            "APPROVED": "has been verified and approved by the agriculture officer. Payout disbursement is queued.",
            "DISBURSED": "has been successfully processed! The direct benefit transfer (DBT) payout has been sent to your Aadhaar-linked bank account.",
            "REJECTED": "has been rejected. This might be due to eligibility conflicts, land size mismatch, or ownership discrepancies.",
            "FLAGGED": "has been flagged for manual verification by an officer. This happens if there's a minor discrepancy in parcel boundaries or crop validation.",
            "DBT_FAILED": "approved, but the bank transaction failed. Please verify your banking details."
        }
        explanation = status_explanations.get(status, "is in progress.")
        return f"Your latest application for {scheme_id} is currently in {status} status. This means it {explanation} If you have any documents to update, please review them in the status console."

    if "kyc" in msg_lower or "verify" in msg_lower or "identity" in msg_lower or "aadhaar" in msg_lower:
        kyc_status = farmer.get("kyc_status", "pending")
        if kyc_status == "verified":
            return "Your KYC profile is fully verified! You are eligible to apply for any active subsidy schemes on the platform."
        elif kyc_status == "pending":
            return "Your account KYC is currently pending. Please go to the KYC verification page, upload your Farmer ID card, and verify your Aadhaar to activate application permissions."
        elif kyc_status == "ocr_submitted":
            return "You have submitted your card details, and they are awaiting Aadhaar linking verification. Please complete the linking steps."
        else:
            return f"Your current KYC status is {kyc_status}. Please review your profile details or contact support for help."

    if "document" in msg_lower or "need" in msg_lower or "apply" in msg_lower or "requirement" in msg_lower:
        return "To apply for subsidies on Kisan Seva Portal, you generally need: 1. Aadhaar Card (linked to mobile), 2. Farmer Identification Card, 3. Cadastral Land Ownership records (Khata/Survey numbers), and 4. Active bank account details."

    return (
        f"Hello {farmer.get('username', 'Farmer')}! I am your AI assistant. "
        "I can help explain your application status, check your KYC status, or guide you through required documents. "
        "Feel free to ask questions like: 'What is my application status?' or 'What documents do I need?'"
    )
