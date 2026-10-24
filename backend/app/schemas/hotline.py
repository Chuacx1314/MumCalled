from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field
from app.schemas.chat import ChatMessage

class HotlineTurnRequest(BaseModel):
    role: str = "nsrc"  # "nsrc" | "bank"
    user_message: str
    call_id: Optional[str] = None
    scenario_id: Optional[str] = None
    victim_name: Optional[str] = "Mum"
    victim_phone: Optional[str] = "+60 12-883 4912"
    victim_bank: Optional[str] = "Maybank"
    mule_bank: Optional[str] = None
    mule_account: Optional[str] = None
    account_number: Optional[str] = None
    victim_account: Optional[str] = None
    loss_amount: Optional[str] = None
    conversation_history: List[ChatMessage] = Field(default_factory=list)
    language: str = "english"

class HotlineTurnResponse(BaseModel):
    reply: str
    role: str = "nsrc"
    freeze_confirmed: bool = False
    reference_id: Optional[str] = None
    officer_name: str = "Insp. Rozlan (NSRC / CCID)"
    required_details_missing: List[str] = Field(default_factory=list)
    events: List[Dict[str, Any]] = Field(default_factory=list)
    mule_bank: Optional[str] = None
    mule_account: Optional[str] = None
    account_number: Optional[str] = None
    victim_account: Optional[str] = None
    loss_amount: Optional[str] = None
    next_action_advice: Optional[str] = None

class HotlineMenuOption(BaseModel):
    digit: str
    label: str
    description: str
    transfer_to_person: bool

class HotlineMenuResponse(BaseModel):
    bank: str
    hotline_number: str
    menu_prompt: str
    options: List[HotlineMenuOption]
