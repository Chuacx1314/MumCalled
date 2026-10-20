from typing import List, Dict, Any, Optional
from pydantic import BaseModel, Field

class CandidateRedFlag(BaseModel):
    id: str
    label_zh: str
    label_en: str
    is_critical_threat: bool
    explanation_zh: str
    explanation_en: str

class SurfaceMetadata(BaseModel):
    file_name: str
    package_id_or_host: str
    file_size_or_format: str
    distribution_source: str
    sha256_hash: str
    social_anomaly_hint: str

class ScanEngineResult(BaseModel):
    scan_ratio: str  # e.g. "59/70 引擎报毒 (Malicious)"
    has_heuristic_discrepancy: bool
    discrepancy_note_zh: str
    discrepancy_note_en: str
    decompiled_permissions: List[str]
    decompiled_network_c2: List[str]
    behavior_summary_zh: str
    behavior_summary_en: str

class WebSearchItem(BaseModel):
    title: str
    source: str  # e.g. "星洲日报 / Sin Chew", "PDRM CCID 公告"
    snippet: str
    date: str
    tag: str  # e.g. "官方警示" | "媒体曝光"

class InvestigateRequest(BaseModel):
    scenario_id: str
    target_artifact: Optional[str] = None
    language: Optional[str] = "chinese"

class TyposquattingCheck(BaseModel):
    official_domain: str
    spoofed_domain: str
    domain_age_days: int
    is_spoofed: bool
    details: str

class FormActionAudit(BaseModel):
    target_bank: str
    credential_harvesting_detected: bool
    harvested_fields: List[str]
    notes: str

class ForensicBlueprint(BaseModel):
    threat_score: int = Field(default=95, ge=0, le=100)
    risk_level: str = "CRITICAL"
    threat_verdict: str
    actionable_remedies: List[str] = []
    social_engineering_clue: Optional[str] = None
    surface_metadata: SurfaceMetadata
    scan_engine_result: ScanEngineResult
    web_search_results: List[WebSearchItem] = []
    recommended_search_queries: List[str] = []
    candidate_red_flags: List[CandidateRedFlag] = []
    typosquatting_check: Optional[TyposquattingCheck] = None
    form_action_audit: Optional[FormActionAudit] = None
    tailored_call_advice: str

class InvestigateResponse(BaseModel):
    scenario_id: str
    target: str
    artifact_type: str  # "url" | "apk" | "pdf" | "zip_vbs" | "email"
    display_title: str
    threat_score: int = Field(ge=0, le=100)  # e.g. 98
    risk_level: str  # "CRITICAL" | "HIGH" | "MEDIUM" | "SAFE"
    threat_verdict: str
    threat_indicators: List[str]
    typosquatting_check: Optional[TyposquattingCheck] = None
    form_action_audit: Optional[FormActionAudit] = None
    actionable_remedies: List[str]
    payload_details: Optional[Dict[str, Any]] = None
    social_engineering_clue: Optional[str] = None
    candidate_red_flags: List[CandidateRedFlag] = []
    surface_metadata: Optional[SurfaceMetadata] = None
    scan_engine_result: Optional[ScanEngineResult] = None
    web_search_results: List[WebSearchItem] = []
    recommended_search_queries: List[str] = []

class EvaluateVerdictRequest(BaseModel):
    scenario_id: str
    user_verdict: str  # "safe" | "suspicious" | "malicious"
    selected_indicators: List[str] = []
    language: Optional[str] = "chinese"

class EvaluateVerdictResponse(BaseModel):
    is_accurate: bool
    accuracy_score: int = Field(ge=0, le=100)
    official_verdict: str
    threat_score: int
    risk_level: str
    matched_threats: List[str]
    missed_threats: List[str]
    false_alarms: List[str]
    feedback_title: str
    feedback_details: str
    suggested_call_advice: str
