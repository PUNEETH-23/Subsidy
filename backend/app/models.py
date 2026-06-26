from datetime import datetime
from typing import Any, Literal, Optional
from pydantic import BaseModel, Field, field_validator


class RegisterRequest(BaseModel):
    phone: str = Field(min_length=10, max_length=15)
    username: Optional[str] = None
    password: str = Field(min_length=6)
    aadhaar_number: Optional[str] = Field(default=None, min_length=12, max_length=12)
    full_name: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    land_id: Optional[str] = None

    @field_validator("phone")
    @classmethod
    def digits_only(cls, v: str) -> str:
        digits = "".join(c for c in v if c.isdigit())
        if len(digits) < 10:
            raise ValueError("phone must contain at least 10 digits")
        return digits

    @field_validator("aadhaar_number")
    @classmethod
    def aadhaar_validation(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        digits = "".join(c for c in v if c.isdigit())
        if len(digits) != 12:
            raise ValueError("aadhaar_number must contain exactly 12 digits")
        return digits




class FarmerOut(BaseModel):
    farmer_id: str
    phone: str
    username: str
    aadhaar_masked: str
    kyc_status: Literal["pending", "ocr_submitted", "verified", "failed", "manual_review"]


class OCRCardUploadResponse(BaseModel):
    ocr_name: str
    ocr_farmer_id: Optional[str] = None
    ocr_address: str
    ocr_district: str
    ocr_dob: Optional[str] = None
    ocr_aadhaar: Optional[str] = None
    ocr_gender: Optional[str] = None
    ocr_state: Optional[str] = None
    ocr_crop_type: Optional[str] = None
    ocr_land_area_ha: Optional[float] = None
    field_confidence: dict[str, float]
    ocr_mismatch: bool


class GeoJSONPolygon(BaseModel):
    type: Literal["Polygon"] = "Polygon"
    coordinates: list[list[list[float]]]

    @field_validator("coordinates")
    @classmethod
    def non_empty_ring(cls, v):
        if not v or not v[0] or len(v[0]) < 4:
            raise ValueError("Polygon ring must have at least 4 coordinates (closed)")
        return v


class LandCardCreate(BaseModel):
    land_id: str
    state: str
    district: str
    taluka: str
    village: str
    survey_number: str
    land_area_ha: float
    owner_name: str
    nitrogen_rating: Optional[str] = None
    phosphorus_rating: Optional[str] = None
    potassium_rating: Optional[str] = None
    ph_value: Optional[float] = None
    soil_type: Optional[str] = None
    polygon: Optional[GeoJSONPolygon] = None


class EKYCVerifyRequest(BaseModel):
    confirmed_fields: dict[str, str]
    aadhaar_last4: str


class EKYCVerifyResponse(BaseModel):
    ekyc_status: Literal["verified", "failed", "manual_review"]
    match_score: float


class FarmVisitSubmission(BaseModel):
    application_id: str
    latitude: float
    longitude: float
    gps_accuracy_m: float
    photo_base64: str
    captured_at: datetime
    declared_crop: str


class FarmVisitVerificationResult(BaseModel):
    gps_within_geofence: bool
    distance_from_parcel_m: float
    crop_detected: bool
    crop_match: bool
    detection_confidence: float
    exif_gps_consistent: Optional[bool] = None


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    role: str
    farmer_id: str
    kyc_status: str


class AadhaarOtpStartRequest(BaseModel):
    aadhaar_number: str = Field(min_length=12, max_length=12)
    full_name: Optional[str] = None

    @field_validator("aadhaar_number")
    @classmethod
    def aadhaar_digits_only(cls, v: str) -> str:
        digits = "".join(c for c in v if c.isdigit())
        if len(digits) != 12:
            raise ValueError("aadhaar_number must contain exactly 12 digits")
        return digits


class AadhaarOtpVerifyRequest(BaseModel):
    session_id: str
    otp: str = Field(min_length=4, max_length=8)


class SchemeOut(BaseModel):
    scheme_id: str
    scheme_name: str
    description: str
    crop_required: str
    min_land_hectares: float
    max_land_hectares: float
    max_income: float
    eligible_states: list[str]
    benefit_amount: float
    scheme_type: Optional[str] = None       # "central" | "state"
    ministry: Optional[str] = None
    category: Optional[str] = None          # income_support, insurance, irrigation, …
    source_url: Optional[str] = None


class ApplicationCreate(BaseModel):
    scheme_id: str
    land_id: str
    parcel_polygon: GeoJSONPolygon
    declared_land_ha: float = Field(gt=0.09, description="Must be at least 0.1 ha to be resolvable by Sentinel-2")
    crop_type: str
    crop_season: Optional[str] = None
    irrigation_method: Optional[str] = None
    fertilizer_usage: Optional[str] = None
    estimated_production: Optional[float] = Field(default=None, ge=0)
    annual_income: float = Field(ge=0)


class ApplicationOut(BaseModel):
    application_id: str
    farmer_id: str
    scheme_id: str
    land_id: Optional[str] = None
    status: str
    declared_land_ha: float
    verified_land_ha: Optional[float] = None
    cadastral_land_ha: Optional[float] = None
    mean_ndvi: Optional[float] = None
    eligibility_prob: Optional[float] = None
    shap_explanation: Optional[str] = None
    fraud_flags: list[str] = []
    crop_type: str
    annual_income: float
    dbt_status: Optional[str] = None
    dbt_txn_id: Optional[str] = None
    ndvi_preview_url: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    risk_score: Optional[int] = None
    risk_level: Optional[str] = None
    risk_breakdown: Optional[dict[str, int]] = None


class AuditEntry(BaseModel):
    application_id: str
    from_state: Optional[str]
    to_state: str
    triggered_by: str
    timestamp: datetime
    payload_hash: Optional[str] = None
    note: Optional[str] = None


class AdminOverride(BaseModel):
    decision: str
    note: str = Field(min_length=3)
    priority: Optional[str] = None       # "high" | "normal" | "low"
    clear_flags: bool = False            # also wipe fraud_flags on override

    @field_validator("decision")
    @classmethod
    def valid_decision(cls, v: str) -> str:
        valid = {
            "APPROVED", "REJECTED", "FLAGGED", "SUBMITTED",
            "VERIFYING", "DISBURSED", "DBT_FAILED",
            "INFO_REQUESTED", "UNDER_REVIEW",
        }
        if v not in valid:
            raise ValueError(f"decision must be one of {sorted(valid)}")
        return v


class HealthOut(BaseModel):
    status: str
    mongo: bool
    model_loaded: bool
    mock_mode: bool


class RAGVerifyRequest(BaseModel):
    land_id: str
    scheme_id: str


class RAGVerifyResponse(BaseModel):
    eligible: bool
    match_explanation: str
    confidence: float
    warnings: list[str] = []


class BankDetailsUpdateRequest(BaseModel):
    bank_name: str = Field(min_length=2)
    account_number: str = Field(min_length=8)
    ifsc: str = Field(min_length=11, max_length=11)
    account_holder: str = Field(min_length=2)

    @field_validator("account_number")
    @classmethod
    def validate_account_number(cls, v: str) -> str:
        digits = "".join(c for c in v if c.isdigit())
        if len(digits) < 8 or len(digits) > 18:
            raise ValueError("account_number must contain between 8 and 18 digits")
        return digits

    @field_validator("ifsc")
    @classmethod
    def validate_ifsc(cls, v: str) -> str:
        v = v.strip().upper()
        if len(v) != 11:
            raise ValueError("IFSC must be exactly 11 characters")
        return v

