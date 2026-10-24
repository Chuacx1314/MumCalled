from typing import Optional
from fastapi import APIRouter, Query
from app.schemas.tools import ToolLookupRequest, ToolLookupResponse
from app.services.training_tool_service import training_tool_service

router = APIRouter(prefix="/api/tools", tags=["Training Tools"])

@router.post("/lookup", response_model=ToolLookupResponse)
def lookup_tool_post(request: ToolLookupRequest):
    tool_name = request.get_tool_name()
    scenario_id = request.get_scenario_id()
    res = training_tool_service.lookup(
        name=tool_name,
        input_value=request.input,
        scenario_id=scenario_id
    )
    return res

@router.get("/lookup", response_model=ToolLookupResponse)
def lookup_tool_get(
    name: str = Query("semak_mule", description="Name of training tool (semak_mule, domain_lookup, file_scan)"),
    input: str = Query(..., description="Query input string (account number, phone, domain, filename)"),
    scenario: Optional[str] = Query(None, description="Active scenario ID")
):
    res = training_tool_service.lookup(
        name=name,
        input_value=input,
        scenario_id=scenario
    )
    return res
