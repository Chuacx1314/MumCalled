from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, Header
from pydantic import BaseModel
from app.schemas.scenario import ScenarioSummary, ScenarioDetail
from app.services.scenario_service import scenario_service
from app.services.scam_generator_service import scam_generator_service
from app.services.security import require_ai_access

router = APIRouter(prefix="/api/scenarios", tags=["Scenarios"])

class GenerateScenarioRequest(BaseModel):
    phase: str = "pre_incident"
    topic: Optional[str] = None

@router.get("", response_model=List[ScenarioSummary])
def list_scenarios(phase: Optional[str] = Query(None, description="Filter scenarios by phase ('pre_incident' | 'post_incident')")):
    """Returns a list of all available Malaysian scam scenarios, optionally filtered by phase."""
    return scenario_service.list_scenarios(phase=phase)

@router.get("/random", response_model=ScenarioDetail)
def get_random_scenario(phase: Optional[str] = Query(None, description="Optional phase filter ('pre_incident' | 'post_incident')")):
    """Returns a random scenario detail, optionally constrained to a specific phase."""
    scenario = scenario_service.get_random_scenario(phase=phase)
    if not scenario:
        raise HTTPException(status_code=404, detail="No scenario available for the selected phase.")
    return scenario

@router.post("/generate", response_model=ScenarioDetail, dependencies=[require_ai_access])
async def generate_scenario(
    request: GenerateScenarioRequest,
    x_api_key: Optional[str] = Header(None),
    x_provider: Optional[str] = Header(None),
    x_model: Optional[str] = Header(None)
):
    """Dynamically synthesizes and permanently saves a new real-world Malaysian scam scenario."""
    try:
        scenario = await scam_generator_service.generate_scam_scenario(
            phase=request.phase,
            header_api_key=x_api_key,
            header_provider=x_provider,
            header_model=x_model
        )
        return scenario
    except ValueError as val_err:
        raise HTTPException(status_code=429, detail=str(val_err))
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Failed to generate scam scenario: {str(exc)}")

@router.get("/{scenario_id}", response_model=ScenarioDetail)
def get_scenario(scenario_id: str):
    """Returns full details for a specific scenario by ID."""
    scenario = scenario_service.get_scenario(scenario_id)
    if not scenario:
        raise HTTPException(status_code=404, detail=f"Scenario '{scenario_id}' not found.")
    return scenario

