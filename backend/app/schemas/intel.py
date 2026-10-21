from enum import Enum
from typing import Optional, List
from pydantic import BaseModel, Field

class SemakMuleQueryType(str, Enum):
    BANK_ACCOUNT = "bank_account"
    PHONE_NUMBER = "phone_number"

class SemakMuleRequest(BaseModel):
    query_type: SemakMuleQueryType = Field(
        default=SemakMuleQueryType.BANK_ACCOUNT,
        description="Type of entity being queried ('bank_account' or 'phone_number')"
    )
    value: str = Field(
        ...,
        description="Bank account number (e.g. '7012984123') or phone number (e.g. '+6013-2111222')"
    )
    bank_name: Optional[str] = Field(
        None,
        description="Optional bank institution name, e.g. 'CIMB Bank', 'Maybank', 'Public Bank'"
    )
    scenario_id: Optional[str] = Field(
        None,
        description="Active scenario ID for cross-referencing scenario-specific forensic artifacts"
    )

class SemakMuleResponse(BaseModel):
    query_type: str = Field(..., description="Query type queried ('bank_account' or 'phone_number')")
    query_value: str = Field(..., description="Original raw query input")
    normalized_value: str = Field(..., description="Normalized alphanumeric input used for database matching")
    is_flagged: bool = Field(..., description="Whether this entity has active CCID police scam reports")
    risk_level: str = Field(..., description="Risk tier: 'CRITICAL', 'HIGH', 'SUSPICIOUS', or 'CLEAN'")
    report_count: int = Field(default=0, description="Number of police reports filed against this entity")
    police_report_ids: List[str] = Field(default_factory=list, description="Anonymized PDRM JSJK police report reference IDs")
    scam_category: Optional[str] = Field(None, description="Classification of associated scam modus operandi")
    bank_name: Optional[str] = Field(None, description="Bank institution associated with this mule account")
    account_holder_mask: Optional[str] = Field(None, description="Masked account holder name (e.g. 'MOHD R**** B** H*****')")
    first_reported: Optional[str] = Field(None, description="First reported date string (YYYY-MM-DD)")
    last_reported: Optional[str] = Field(None, description="Latest reported date string (YYYY-MM-DD)")
    official_advisory_en: str = Field(..., description="Official PDRM CCID English advisory message")
    official_advisory_bm: Optional[str] = Field(None, description="Official PDRM CCID Bahasa Melayu advisory notice")
    official_advisory_zh: Optional[str] = Field(None, description="Official PDRM CCID Chinese advisory translation")
    ccid_action_prompt: str = Field(..., description="Standardized rapid guidance for the victim/player")
