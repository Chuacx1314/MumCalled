from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field
from app.schemas.investigate import ForensicBlueprint

class HiddenFact(BaseModel):
    id: str
    fact: str  # The ground truth fact that Mum knows in her memory
    clue_category: Optional[str] = None  # e.g., "credentials", "tac", "device_state", "transaction"
    trigger_keywords: Optional[List[str]] = Field(default_factory=list)

class EvidenceItem(BaseModel):
    id: str
    type: str  # "sms" | "link" | "file" | "account" | "email"
    title: str
    content: str
    tool_truth: Dict[str, Any] = Field(default_factory=dict)

class ScenarioAction(BaseModel):
    id: str
    description: str
    money_effect: float = 0.0
    sms_alert: Optional[str] = None
    trigger_guidance: Optional[str] = None

class PressureEvent(BaseModel):
    # One scripted scammer message or call that reaches the victim during the call (timing is fixed per scenario).
    id: str
    at_s: float  # seconds from call start
    kind: Literal["sms", "email", "call_waiting"]
    sender: str
    subject: Optional[str] = None  # email only
    brief: str  # what the scammer wants this message to achieve
    fallback_text: str  # used when wording generation fails
    risk_action_id: Optional[str] = None  # id in `actions` Mum may take if she has not been warned

class Milestone(BaseModel):
    id: str
    goal: str
    deadline_seconds: Optional[int] = None
    source: str

class PhishingArtifact(BaseModel):
    type: str  # "url" | "apk" | "zip_vbs" | "email" | "sms" | "call"
    target: str
    display_title: str
    display_summary: str
    threat_indicators: List[str]
    payload_details: Optional[Dict[str, Any]] = None

class RecoveryTrap(BaseModel):
    trigger_turn: int = 3
    event_description: str
    caller_name: str
    fee_demanded: str
    correct_response_guideline: str

class ScenarioSummary(BaseModel):
    id: str
    title: str
    subtitle: str
    category: str
    difficulty: str
    initial_loss: str
    victim_name: str = "Mum"
    preview_message: str
    phase: str = "post_incident"  # "pre_incident" | "post_incident"
    title_en: Optional[str] = None
    subtitle_en: Optional[str] = None
    news_source_citation: Optional[str] = None
    is_existing: Optional[bool] = False
    is_benign: Optional[bool] = False  # True if this is a benign / false alarm scenario

class ScenarioDetail(ScenarioSummary):
    victim_persona: str
    incident_outline: str  # High-level incident outline & background lore
    initial_chat_message: str
    initial_call_opener: str  # First sentence starter when call connects
    initial_chat_message_en: Optional[str] = None
    initial_call_opener_en: Optional[str] = None
    incident_outline_en: Optional[str] = None
    phishing_artifact: PhishingArtifact
    ground_truth_facts: List[HiddenFact] = Field(default_factory=list)
    hidden_facts: List[HiddenFact] = Field(default_factory=list)
    evidence: List[EvidenceItem] = Field(default_factory=list)
    actions: List[ScenarioAction] = Field(default_factory=list)
    pressure_events: List[PressureEvent] = Field(default_factory=list)
    golden_path: List[Milestone] = Field(default_factory=list)
    recovery_trap: Optional[RecoveryTrap] = None
    rubric_benchmarks: Optional[Dict[str, Any]] = None
    forensic_blueprint: Optional[ForensicBlueprint] = None
    is_benign: Optional[bool] = False
    benign_explanation_en: Optional[str] = None
    victim_bank: Optional[str] = None  # The victim's own bank when the story names it; None means no bank is known.

    def model_post_init(self, __context: Any) -> None:
        if not self.hidden_facts and self.ground_truth_facts:
            self.hidden_facts = list(self.ground_truth_facts)
        elif not self.ground_truth_facts and self.hidden_facts:
            self.ground_truth_facts = list(self.hidden_facts)
