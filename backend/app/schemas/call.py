from typing import List, Optional
from pydantic import BaseModel, Field

class CallState(BaseModel):
    call_id: str
    scenario_id: str
    disclosed_facts: List[str] = Field(default_factory=list)
    actions_taken: List[str] = Field(default_factory=list)
    money_lost: float = 0.0
    frozen: bool = False
    ended: bool = False

class StartCallRequest(BaseModel):
    scenario_id: str

class StartCallResponse(BaseModel):
    call_id: str
    scenario_id: str
    opening_line: str
    initial_loss: float
    state: CallState
