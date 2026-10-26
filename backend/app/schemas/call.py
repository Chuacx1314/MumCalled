from typing import List, Optional, Dict, Any, Literal, Union
from pydantic import BaseModel, Field

# The actors that can appear in a call's event log (same list as the frontend's EventActor).
CallActor = Literal["helper", "mum", "nsrc", "bank", "system", "victim"]
CallMood = Literal["panicked", "anxious", "calmer", "calm"]

class CallEvent(BaseModel):
    type: str  # e.g. "fact_revealed", "evidence_sent", "call_ended", "action_taken", "tool_rejected", "link_clicked"
    payload: Dict[str, Any] = Field(default_factory=dict)
    t_ms: Optional[int] = 0
    actor: CallActor = "system"

class CallState(BaseModel):
    call_id: str
    scenario_id: str
    disclosed_facts: List[str] = Field(default_factory=list)
    actions_taken: List[str] = Field(default_factory=list)
    money_lost: float = 0.0
    frozen: bool = False
    ended: bool = False
    events: List[CallEvent] = Field(default_factory=list)
    delivered_pressure_ids: List[str] = Field(default_factory=list)  # scripted pressure events already delivered
    mood: CallMood = "panicked"

class StartCallRequest(BaseModel):
    scenario_id: str

class StartCallResponse(BaseModel):
    call_id: str
    scenario_id: str
    opening_line: str
    initial_loss: float
    state: CallState

class CallTurnRequest(BaseModel):
    message: Optional[str] = None
    user_message: Optional[str] = None
    t_ms: Optional[int] = 0
    conversation_history: Optional[List[Dict[str, Any]]] = Field(default_factory=list)
    # Set when the helper cut Mum off: the part of her last line she got out before the interruption.
    interrupted_text: Optional[str] = None

    def get_message(self) -> str:
        return self.message or self.user_message or ""

class PrivacyPreview(BaseModel):
    # What the AI actually received for the helper's typed message, after DLP masking.
    masked_text: str
    masked_by: Optional[str] = None

class CallTurnResponse(BaseModel):
    call_id: str
    reply: str
    events: List[CallEvent] = Field(default_factory=list)
    state: CallState
    privacy_preview: Optional[PrivacyPreview] = None
    debug_warning: Optional[str] = None

class PressureRequest(BaseModel):
    t_ms: int = 0  # call time in milliseconds

class PressureEventOut(BaseModel):
    # One scripted scammer message or call delivered to the victim's phone, with its wording.
    id: str
    kind: Literal["sms", "email", "call_waiting"]
    sender: str
    subject: Optional[str] = None
    text: str

class PressureResponse(BaseModel):
    events: List[PressureEventOut] = Field(default_factory=list)
    reply: Optional[str] = None  # Mum's reaction to the new events, if any
    state: CallState
    events_raw: List[CallEvent] = Field(default_factory=list)  # CallEvents from Mum's reaction turn

class ActsAloneRequest(BaseModel):
    t_ms: Optional[Union[int, float]] = Field(default=0, ge=0)
