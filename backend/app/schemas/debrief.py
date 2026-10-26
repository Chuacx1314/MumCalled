from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field, field_validator

def format_ms_to_clock(t_ms: Optional[int]) -> str:
    if t_ms is None or t_ms < 0:
        return "00:00"
    total_seconds = t_ms // 1000
    minutes = total_seconds // 60
    seconds = total_seconds % 60
    return f"{minutes:02d}:{seconds:02d}"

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

class CritiqueItem(BaseModel):
    t_ms: Optional[int] = None
    time_formatted: Optional[str] = None
    what_happened: str
    what_to_do_instead: str
    source: str
    skipped_check_result: Optional[str] = None

class PastCallSummary(BaseModel):
    call_id: Optional[str] = None
    scenario_id: Optional[str] = None
    date: Optional[str] = None
    score: Optional[int] = None
    missed_milestones: List[str] = Field(default_factory=list)
    harmful_advice: List[str] = Field(default_factory=list)
    key_milestone_times: Dict[str, Any] = Field(default_factory=dict)

class DebriefRequest(BaseModel):
    scenario_id: str
    call_id: Optional[str] = None
    events: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    event_log: Optional[List[Dict[str, Any]]] = None
    call_duration: Optional[str] = None
    past_summaries: Optional[List[PastCallSummary]] = Field(default_factory=list)

    def get_events(self) -> List[Dict[str, Any]]:
        return self.events or self.event_log or []

class DebriefResponse(BaseModel):
    scenario_id: str
    call_id: Optional[str] = None
    milestones: List[MilestoneResult] = Field(default_factory=list)
    timeline: List[TimelineEvent] = Field(default_factory=list)
    critique: List[CritiqueItem] = Field(default_factory=list)
    harmful_advice: List[str] = Field(default_factory=list)
    repeated_mistakes: List[str] = Field(default_factory=list)
    total_milestones: int = 0
    reached_count: int = 0
    late_count: int = 0
    missed_count: int = 0
    debug_warning: Optional[str] = None

class DebriefQuestionRequest(BaseModel):
    scenario_id: str
    question: str
    events: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    event_log: Optional[List[Dict[str, Any]]] = None
    call_id: Optional[str] = None

    def get_events(self) -> List[Dict[str, Any]]:
        return self.events or self.event_log or []

class DebriefQuestionResponse(BaseModel):
    scenario_id: str
    call_id: Optional[str] = None
    question: str
    answer: str
    debug_warning: Optional[str] = None

class ExpertStep(BaseModel):
    say: str
    tool: Optional[Literal["semak_mule", "domain_lookup", "file_scan"]] = None
    spot: Optional[str] = None
    caption: Optional[str] = None
    query: Optional[str] = None
    mum: Optional[str] = None

    @field_validator("query", "mum", mode="before")
    @classmethod
    def normalize_blank_to_none(cls, v: Any) -> Optional[str]:
        if isinstance(v, dict):
            v = v.get("text") or v.get("reaction") or v.get("line") or v.get("say")
        if v is None or isinstance(v, bool) or not isinstance(v, (str, int, float)):
            return None
        v_str = str(v).strip()
        if not v_str or v_str.lower() in ("null", "none", "n/a", "undefined"):
            return None
        return v_str

class ExpertScriptRequest(BaseModel):
    scenario_id: str
    helper_timeline: Optional[List[Dict[str, Any]]] = None

class ExpertScriptResponse(BaseModel):
    steps: List[ExpertStep] = Field(default_factory=list)
