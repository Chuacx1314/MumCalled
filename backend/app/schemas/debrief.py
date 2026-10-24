from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field

class MilestoneResult(BaseModel):
    id: str
    goal: str
    status: str  # "reached" | "late" | "missed"
    t_ms: Optional[int] = None
    time_seconds: Optional[int] = None
    time_formatted: Optional[str] = None
    deadline_seconds: Optional[int] = None
    source: str
    details: Optional[str] = None

class TimelineEvent(BaseModel):
    t_ms: int
    time_formatted: str  # e.g. "00:15"
    actor: str  # "helper" | "mum" | "nsrc" | "bank" | "system"
    type: str
    description: str
    payload: Dict[str, Any] = Field(default_factory=dict)

class DebriefRequest(BaseModel):
    scenario_id: str
    call_id: Optional[str] = None
    events: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    event_log: Optional[List[Dict[str, Any]]] = None
    call_duration: Optional[str] = None

    def get_events(self) -> List[Dict[str, Any]]:
        return self.events or self.event_log or []

class DebriefResponse(BaseModel):
    scenario_id: str
    call_id: Optional[str] = None
    milestones: List[MilestoneResult] = Field(default_factory=list)
    timeline: List[TimelineEvent] = Field(default_factory=list)
    total_milestones: int = 0
    reached_count: int = 0
    late_count: int = 0
    missed_count: int = 0
