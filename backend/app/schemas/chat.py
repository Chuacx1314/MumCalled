from typing import List, Optional, Dict, Any, Literal
from pydantic import BaseModel, Field

class ChatMessage(BaseModel):
    role: str  # "user" | "assistant" | "system"
    content: str
    timestamp: Optional[str] = None

class ChatTurnRequest(BaseModel):
    scenario_id: str
    user_message: str
    conversation_history: List[ChatMessage] = Field(default_factory=list)
    disclosed_fact_ids: List[str] = Field(default_factory=list)
    turn_count: int = 1
    call_mode: bool = True  # True if inside phone call dialog, False if WhatsApp text
    language: str = "english"  # "english" | "chinese"
    call_id: Optional[str] = None
    mood: Optional[str] = "panicked"

class ChatTurnResponse(BaseModel):
    reply: str
    emotional_state: str  # "PANIC_MAX" | "DISTRESSED" | "SUSPICIOUS" | "CALMED" | "RESOLVED"
    emotional_label: Optional[str] = None  # e.g. "极度恐慌" / "逐渐平静" / "Critical Panic"
    panic_index: Optional[int] = None      # 0 to 100 integer
    status_capsule: Optional[str] = None   # e.g. "听从劝阻 • 准备删木马" / "Deterred • Deleting payload"
    new_disclosed_fact_ids: List[str] = Field(default_factory=list)
    recovery_trap_active: bool = False
    suggest_hangup: bool = False  # Set to True when Mum feels relieved and says she will activate Kill Switch & call 997
    detected_intents: List[str] = Field(default_factory=list)
    crisis_escalated: bool = False
    loss_amount: Optional[str] = None
    phase_transition: Optional[str] = None
    evidence_collected: bool = False
    kill_switch_confirmed: bool = False
    file_forwarded: bool = False
    mule_bank: Optional[str] = None
    mule_account: Optional[str] = None
    events: List[Dict[str, Any]] = Field(default_factory=list)
    mood: Literal["panicked", "anxious", "calmer", "calm"] = "panicked"
    debug_warning: Optional[str] = None

class NSRCTurnRequest(BaseModel):
    user_message: str
    victim_name: Optional[str] = "Mum"
    victim_phone: Optional[str] = "+60 12-883 4912"
    loss_amount: Optional[str] = "RM 3,800.00"
    mule_bank: Optional[str] = "CIMB Bank"
    mule_account: Optional[str] = "7029-1082-8812"
    victim_bank: Optional[str] = None
    conversation_history: List[ChatMessage] = Field(default_factory=list)
    language: str = "english"

class NSRCTurnResponse(BaseModel):
    reply: str
    freeze_confirmed: bool = False
    reference_id: Optional[str] = None
    officer_name: str = "Insp. Rozlan (NSRC / CCID)"
    mule_bank: str = "CIMB Bank"
    mule_account: str = "7029-1082-8812"
    loss_amount: str = "RM 3,800.00"
    next_action_advice: str = "Call your mother back immediately to confirm Maybank Kill Switch is active, then proceed to the nearest police station with this reference number."
