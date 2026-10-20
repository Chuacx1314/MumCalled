from typing import Optional
from fastapi import APIRouter, HTTPException, Header
from app.schemas.investigate import (
    InvestigateRequest,
    InvestigateResponse,
    EvaluateVerdictRequest,
    EvaluateVerdictResponse,
)
from app.services.scenario_service import scenario_service
from app.agents.investigate_agent import InvestigateAgent

router = APIRouter(prefix="/api/investigate", tags=["Investigation"])

@router.post("", response_model=InvestigateResponse)
async def investigate_artifact(
    request: InvestigateRequest,
    x_api_key: Optional[str] = Header(None, alias="X-Api-Key"),
    x_gemini_key: Optional[str] = Header(None, alias="X-Gemini-Key"),
    x_openai_key: Optional[str] = Header(None, alias="X-OpenAI-Key"),
    x_model_provider: Optional[str] = Header(None, alias="X-Model-Provider"),
    x_model_name: Optional[str] = Header(None, alias="X-Model-Name")
):
    """
    Performs real-time threat investigation and sandbox analysis on a scam artifact with bilingual support.
    """
    scenario = scenario_service.get_scenario(request.scenario_id)
    if not scenario:
        raise HTTPException(status_code=404, detail=f"Scenario '{request.scenario_id}' not found.")

    header_key = x_gemini_key or x_openai_key or x_api_key

    try:
        report = await InvestigateAgent.analyze_artifact(
            scenario=scenario,
            target_override=request.target_artifact,
            language=request.language,
            header_api_key=header_key,
            header_provider=x_model_provider,
            header_model=x_model_name
        )
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Investigation failed: {str(e)}")


@router.post("/evaluate", response_model=EvaluateVerdictResponse)
async def evaluate_user_verdict(
    request: EvaluateVerdictRequest
):
    """
    Evaluates the user's interactive forensic assessment and returns accuracy scoring, threat breakdown, and advice.
    """
    scenario = scenario_service.get_scenario(request.scenario_id)
    if not scenario:
        raise HTTPException(status_code=404, detail=f"Scenario '{request.scenario_id}' not found.")

    try:
        result = InvestigateAgent.evaluate_user_verdict(request, scenario)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Evaluation failed: {str(e)}")
