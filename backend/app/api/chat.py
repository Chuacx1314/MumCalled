from typing import Optional
from fastapi import APIRouter, HTTPException, Header
from app.schemas.chat import ChatTurnRequest, ChatTurnResponse
from app.services.scenario_service import scenario_service
from app.agents.victim_agent import VictimAgent
from app.services.security import require_ai_access

router = APIRouter(prefix="/api/chat", tags=["Chat"])

@router.post("/turn", response_model=ChatTurnResponse, dependencies=[require_ai_access])
async def chat_turn(
    request: ChatTurnRequest,
    x_api_key: Optional[str] = Header(None, alias="X-Api-Key"),
    x_gemini_key: Optional[str] = Header(None, alias="X-Gemini-Key"),
    x_openai_key: Optional[str] = Header(None, alias="X-OpenAI-Key"),
    x_model_provider: Optional[str] = Header(None, alias="X-Model-Provider"),
    x_model_name: Optional[str] = Header(None, alias="X-Model-Name")
):
    """
    Executes a single turn of conversation with the Mum Victim Agent.
    Supports API keys passed via headers or backend .env.
    """
    scenario = scenario_service.get_scenario(request.scenario_id)
    if not scenario:
        # Graceful fallback to default scenario to avoid freezing UI or dropping calls on unknown/corrupted IDs
        scenario = scenario_service.get_scenario("wedding_invitation_apk")
        if not scenario and scenario_service._scenarios:
            scenario = next(iter(scenario_service._scenarios.values()))
        if not scenario:
            raise HTTPException(status_code=404, detail=f"Scenario '{request.scenario_id}' not found.")

    # Determine passed key
    header_key = x_gemini_key or x_openai_key or x_api_key
    provider = x_model_provider
    if not provider and x_gemini_key:
        provider = "gemini"
    elif not provider and x_openai_key:
        provider = "openai"

    try:
        response = await VictimAgent.process_turn(
            scenario=scenario,
            user_message=request.user_message,
            conversation_history=request.conversation_history,
            disclosed_fact_ids=request.disclosed_fact_ids,
            turn_count=request.turn_count,
            call_mode=request.call_mode,
            language=request.language,
            header_api_key=header_key,
            header_provider=provider,
            header_model=x_model_name,
            call_id=request.call_id,
            mood=request.mood,
        )
        return response
    except ValueError as ve:
        raise HTTPException(status_code=401, detail=str(ve))
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Turn processing error: {str(e)}")
