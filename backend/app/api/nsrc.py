from typing import Optional
from fastapi import APIRouter, HTTPException, Header
from app.schemas.chat import NSRCTurnRequest, NSRCTurnResponse
from app.agents.nsrc_agent import NSRCAgent
from app.services.security import require_ai_access

router = APIRouter(prefix="/api/nsrc", tags=["NSRC Hotline"])

@router.post("/turn", response_model=NSRCTurnResponse, dependencies=[require_ai_access])
async def nsrc_turn(
    request: NSRCTurnRequest,
    x_api_key: Optional[str] = Header(None, alias="X-Api-Key"),
    x_gemini_key: Optional[str] = Header(None, alias="X-Gemini-Key"),
    x_openai_key: Optional[str] = Header(None, alias="X-OpenAI-Key"),
    x_model_provider: Optional[str] = Header(None, alias="X-Model-Provider"),
    x_model_name: Optional[str] = Header(None, alias="X-Model-Name")
):
    """
    Executes a turn of dialogue with Inspector Rozlan from NSRC 997 Hotline.
    Handles evidence collection, PayNet rapid inter-bank freeze order issuance,
    and returns official reference tracking numbers.
    """
    header_key = x_gemini_key or x_openai_key or x_api_key
    provider = x_model_provider
    if not provider and x_gemini_key:
        provider = "gemini"
    elif not provider and x_openai_key:
        provider = "openai"

    try:
        response = await NSRCAgent.process_turn(
            request=request,
            header_api_key=header_key,
            header_provider=provider,
            header_model=x_model_name
        )
        return response
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"NSRC Hotline turn error: {str(e)}")
