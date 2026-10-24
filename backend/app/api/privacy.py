from fastapi import APIRouter
from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from app.services.privacy import PrivacyService
from app.config import settings

router = APIRouter(prefix="/api/privacy", tags=["Privacy & DLP Masking"])

class MaskRequest(BaseModel):
    text: str = Field(..., description="Raw text containing potential personal information to mask.")

class MaskResponse(BaseModel):
    original_text: str
    masked_text: str
    gateway_url: Optional[str] = None
    gateway_active: bool = False
    entities_detected: List[str] = []
    # Additive (F10-P4): "gateway" only when the DLP gateway's output was used, else "regex".
    masked_by: Optional[str] = None

DEMO_ORIGINAL_TEXT = (
    "Hi Mum, my IC is 850102-14-5566 and phone is 012-3456789. "
    "Please pay the fine of RM 300 to Maybank account 114012345678 "
    "or email confirmation to officer@pdrm-saman.my"
)

def detect_masked_entities(original: str, masked: str) -> List[str]:
    detected = []
    if "[IC MASKED]" in masked:
        detected.append("ic")
    if "[PHONE MASKED]" in masked:
        detected.append("phone")
    if "[ACCOUNT MASKED]" in masked:
        detected.append("account")
    if "[EMAIL MASKED]" in masked:
        detected.append("email")
    return detected

@router.get("/demo", response_model=MaskResponse)
async def get_privacy_demo():
    """
    Returns a pre-configured Malaysian scam PII before/after masking example for the pitch demo.
    """
    masked, masked_by = await PrivacyService.mask_text_with_source_async(DEMO_ORIGINAL_TEXT)
    gateway_url = settings.DLP_GATEWAY_URL
    return MaskResponse(
        original_text=DEMO_ORIGINAL_TEXT,
        masked_text=masked,
        gateway_url=gateway_url,
        gateway_active=bool(gateway_url),
        entities_detected=detect_masked_entities(DEMO_ORIGINAL_TEXT, masked),
        masked_by=masked_by,
    )

@router.post("/mask", response_model=MaskResponse)
async def mask_privacy_text(req: MaskRequest):
    """
    Masks user-provided text through the DLP gateway or fallback regex masker on-the-fly.
    """
    masked, masked_by = await PrivacyService.mask_text_with_source_async(req.text)
    gateway_url = settings.DLP_GATEWAY_URL
    return MaskResponse(
        original_text=req.text,
        masked_text=masked,
        gateway_url=gateway_url,
        gateway_active=bool(gateway_url),
        entities_detected=detect_masked_entities(req.text, masked),
        masked_by=masked_by,
    )
