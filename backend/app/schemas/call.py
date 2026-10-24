from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class CallEvent(BaseModel):
    t_ms: int = 0
    actor: str = "helper"
    type: str
    payload: Dict[str, Any] = Field(default_factory=dict)

class CallState(BaseModel):
    call_id: str
    scenario_id: str
    disclosed_facts: List[str] = Field(default_factory=list)
    actions_taken: List[str] = Field(default_factory=list)
    money_lost: float = 0.0
    frozen: bool = False
    ended: bool = False
    events: List[Dict[str, Any]] = Field(default_factory=list)

class StartCallRequest(BaseModel):
    scenario_id: str

class StartCallResponse(BaseModel):
    call_id: str
    scenario_id: str
    opening_line: str
    initial_loss: float
    state: CallState
