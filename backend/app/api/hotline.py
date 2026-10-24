from typing import Optional
from fastapi import APIRouter, HTTPException, Header
from app.schemas.hotline import HotlineTurnRequest, HotlineTurnResponse
from app.agents.hotline_agent import HotlineAgent
from app.services.security import require_ai_access

router = APIRouter(prefix="/api/hotline", tags=["Hotline Agent"])

@router.post("/turn", response_model=HotlineTurnResponse, dependencies=[require_ai_access])
async def hotline_turn(
    request: HotlineTurnRequest,
    x_api_key: Optional[str] = Header(None, alias="X-Api-Key"),
    x_gemini_key: Optional[str] = Header(None, alias="X-Gemini-Key"),
    x_openai_key: Optional[str] = Header(None, alias="X-OpenAI-Key"),
    x_model_provider: Optional[str] = Header(None, alias="X-Model-Provider"),
    x_model_name: Optional[str] = Header(None, alias="X-Model-Name")
):
    """
    Executes a turn of dialogue with the Hotline Agent (role: 'nsrc' or 'bank').
    Enforces that required transaction details must be provided before acting,
    and strictly guarantees the officer never promises funds are recovered.
    """
    header_key = x_gemini_key or x_openai_key or x_api_key
    provider = x_model_provider
    if not provider and x_gemini_key:
        provider = "gemini"
    elif not provider and x_openai_key:
        provider = "openai"

    try:
        response = await HotlineAgent.process_turn(
            request=request,
            header_api_key=header_key,
            header_provider=provider,
            header_model=x_model_name
        )
        return response
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Hotline turn error: {str(e)}")
