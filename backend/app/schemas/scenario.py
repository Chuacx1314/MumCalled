from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field
from app.schemas.investigate import ForensicBlueprint

class HiddenFact(BaseModel):
    id: str
    fact: str  # The ground truth fact that Mum knows in her memory
    clue_category: str  # e.g., "credentials", "tac", "device_state", "transaction"
    trigger_keywords: List[str]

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
    ground_truth_facts: List[HiddenFact]
    recovery_trap: RecoveryTrap
    rubric_benchmarks: Dict[str, Any]
    forensic_blueprint: Optional[ForensicBlueprint] = None
    is_benign: Optional[bool] = False
    benign_explanation_en: Optional[str] = None
