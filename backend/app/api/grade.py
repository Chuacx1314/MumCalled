from typing import Optional
from fastapi import APIRouter, HTTPException, Header
from app.schemas.grade import GradeRequest, GradeResponse
from app.services.scenario_service import scenario_service
from app.agents.grader_agent import GraderAgent
from app.services.security import require_ai_access

router = APIRouter(prefix="/api/grade", tags=["Grading"])

@router.post("", response_model=GradeResponse, dependencies=[require_ai_access])
async def grade_conversation(
    request: GradeRequest,
    x_api_key: Optional[str] = Header(None, alias="X-Api-Key"),
    x_gemini_key: Optional[str] = Header(None, alias="X-Gemini-Key"),
    x_openai_key: Optional[str] = Header(None, alias="X-OpenAI-Key"),
    x_model_provider: Optional[str] = Header(None, alias="X-Model-Provider"),
    x_model_name: Optional[str] = Header(None, alias="X-Model-Name")
):
    """
    Evaluates crisis conversation history against the 5 Malaysian Golden Response criteria.
    """
    scenario = scenario_service.get_scenario(request.scenario_id)
    if not scenario:
        raise HTTPException(status_code=404, detail=f"Scenario '{request.scenario_id}' not found.")

    header_key = x_gemini_key or x_openai_key or x_api_key

    try:
        scorecard = await GraderAgent.evaluate_dialogue(
            scenario=scenario,
            conversation_history=request.conversation_history,
            call_duration=request.call_duration,
            header_api_key=header_key,
            header_provider=x_model_provider,
            header_model=x_model_name
        )
        return scorecard
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Grading failed: {str(e)}")
