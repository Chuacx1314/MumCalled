from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field
from app.schemas.chat import ChatMessage

class RubricCriterion(BaseModel):
    id: str
    title: str
    status: str  # "EXCELLENT" | "EFFECTIVE" | "PARTIAL" | "MISSED"
    status_label: str  # e.g., "达成", "有效", "部分", "遗漏"
    quote: str
    feedback: str
    weight: Optional[int] = 20
    score_awarded: Optional[int] = 0

class GradeRequest(BaseModel):
    scenario_id: str
    conversation_history: List[ChatMessage]
    call_duration: str = "00:00"

class GradeResponse(BaseModel):
    scenario_id: str
    phase: str = "post_incident"  # "pre_incident" | "post_incident"
    tier_rank: str = "S"  # "SSS" | "SS" | "S" | "A" | "B" | "C"
    tactical_title: str = "Exemplary Response"
    call_duration: str
    containment_status: str
    criteria_breakdown: List[RubricCriterion]
    actionable_tips: List[str]
    debrief_summary: str
    total_score: Optional[int] = None
    letter_grade: Optional[str] = None
    grade_level: Optional[str] = None

