from typing import Optional, Dict, Any
from pydantic import BaseModel, Field, ConfigDict

class ToolLookupRequest(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    name: Optional[str] = Field(None, alias="tool_name")
    tool_name: Optional[str] = None
    input: str = Field(..., alias="query")
    scenario: Optional[str] = Field(None, alias="scenario_id")
    scenario_id: Optional[str] = None

    def get_tool_name(self) -> str:
        return self.name or self.tool_name or "semak_mule"

    def get_scenario_id(self) -> Optional[str]:
        return self.scenario or self.scenario_id

class ToolLookupResponse(BaseModel):
    tool: str
    input: str
    scenario_id: str
    found: bool
    result: Dict[str, Any]
