from typing import Optional, List
from fastapi import APIRouter, HTTPException, Header, Query
from app.schemas.hotline import HotlineTurnRequest, HotlineTurnResponse, HotlineMenuResponse, HotlineMenuOption
from app.agents.hotline_agent import HotlineAgent
from app.services.security import require_ai_access

router = APIRouter(prefix="/api/hotline", tags=["Hotline Agent"])

@router.get("/menu", response_model=HotlineMenuResponse)
def get_bank_menu(bank: Optional[str] = Query("Maybank")):
    """
    Returns IVR interactive menu options for dialing the bank fraud hotline.
    Dialing bank gives a menu first, with option 1 transferring to a fraud officer.
    """
    bank_clean = (bank or "Maybank").strip()
    hotline_map = {
        "maybank": "03-5891 4744",
        "cimb": "03-6204 7788",
        "public bank": "03-2170 8000",
        "rhb": "03-9206 8118",
        "hong leong": "03-7626 8899",
        "ambank": "03-2178 8888",
    }
    key = next((k for k in hotline_map if k in bank_clean.lower()), "maybank")
    number = hotline_map[key]

    return HotlineMenuResponse(
        bank=bank_clean,
        hotline_number=number,
        menu_prompt=f"Welcome to {bank_clean} 24/7 Fraud Response Centre. Please listen carefully to the following options:",
        options=[
            HotlineMenuOption(
                digit="1",
                label="Emergency Account Freeze / Report Scam",
                description="Immediately connect with a Fraud Operations Specialist to activate Kill Switch and freeze compromised accounts",
                transfer_to_person=True
            ),
            HotlineMenuOption(
                digit="2",
                label="Report Lost / Stolen ATM or Debit Card",
                description="Block physical cards immediately",
                transfer_to_person=False
            ),
            HotlineMenuOption(
                digit="3",
                label="General Online Banking & MAE Support",
                description="General customer service inquiries",
                transfer_to_person=False
            )
        ]
    )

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
