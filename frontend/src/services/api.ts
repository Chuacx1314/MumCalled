import { toastService } from "./notificationService";
export interface ScenarioSummary {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  difficulty: string;
  initial_loss: string;
  victim_name: string;
  preview_message: string;
  phase?: string; // "pre_incident" | "post_incident"
  title_en?: string;
  subtitle_en?: string;
  news_source_citation?: string;
  is_benign?: boolean;
}

export interface ScenarioDetail extends ScenarioSummary {
  victim_persona: string;
  incident_outline: string;
  initial_chat_message: string;
  initial_call_opener: string;
  initial_chat_message_en?: string;
  initial_call_opener_en?: string;
  incident_outline_en?: string;
  is_benign?: boolean;
  benign_explanation_en?: string;
  victim_bank?: string;
  phase: string;
  phishing_artifact: {
    type: string;
    target: string;
    display_title: string;
    display_summary: string;
    threat_indicators: string[];
    payload_details?: Record<string, any>;
  };
  ground_truth_facts: Array<{
    id: string;
    fact: string;
    clue_category: string;
    trigger_keywords: string[];
  }>;
  recovery_trap: {
    trigger_turn: number;
    event_description: string;
    caller_name: string;
    fee_demanded: string;
    correct_response_guideline: string;
  };
  forensic_blueprint?: ForensicBlueprint;
  rubric_benchmarks?: Record<string, any>;
}

export interface ChatMessageItem {
  role: "user" | "assistant" | "system";
  content: string;
  timestamp?: string;
}

export interface ChatTurnRequest {
  scenario_id: string;
  user_message: string;
  conversation_history: ChatMessageItem[];
  disclosed_fact_ids: string[];
  turn_count: number;
  call_mode: boolean;
  language?: string;
  mood?: string;
}

export interface ChatTurnResponse {
  reply: string;
  emotional_state: string;
  emotional_label?: string;
  panic_index?: number;
  status_capsule?: string;
  new_disclosed_fact_ids: string[];
  recovery_trap_active: boolean;
  suggest_hangup: boolean;
  detected_intents: string[];
  crisis_escalated?: boolean;
  loss_amount?: string;
  phase_transition?: string;
  evidence_collected?: boolean;
  kill_switch_confirmed?: boolean;
  file_forwarded?: boolean;
  mule_bank?: string;
  mule_account?: string;
  mood?: string;
  debug_warning?: string;
}

export interface TyposquattingCheck {
  official_domain: string;
  spoofed_domain: string;
  domain_age_days: number;
  is_spoofed: boolean;
  details: string;
}

export interface FormActionAudit {
  target_bank: string;
  credential_harvesting_detected: boolean;
  harvested_fields: string[];
  notes: string;
}

export interface CandidateRedFlag {
  id: string;
  label_zh: string;
  label_en: string;
  is_critical_threat: boolean;
  explanation_zh: string;
  explanation_en: string;
}

export interface SurfaceMetadata {
  file_name: string;
  package_id_or_host: string;
  file_size_or_format: string;
  distribution_source: string;
  sha256_hash: string;
  social_anomaly_hint: string;
}

export interface ScanEngineResult {
  scan_ratio: string;
  has_heuristic_discrepancy: boolean;
  discrepancy_note_zh: string;
  discrepancy_note_en: string;
  decompiled_permissions: string[];
  decompiled_network_c2: string[];
  behavior_summary_zh: string;
  behavior_summary_en: string;
}

export interface WebSearchItem {
  title: string;
  source: string;
  snippet: string;
  date: string;
  tag: string;
}

export interface ForensicBlueprint {
  threat_score: number;
  risk_level: string;
  threat_verdict: string;
  actionable_remedies?: string[];
  social_engineering_clue?: string;
  surface_metadata: SurfaceMetadata;
  scan_engine_result: ScanEngineResult;
  web_search_results: WebSearchItem[];
  recommended_search_queries: string[];
  candidate_red_flags: CandidateRedFlag[];
  typosquatting_check?: TyposquattingCheck;
  form_action_audit?: FormActionAudit;
  tailored_call_advice: string;
}

export interface RubricCriterion {
  id: string;
  title: string;
  weight?: number;
  score_awarded?: number;
  status: "EXCELLENT" | "EFFECTIVE" | "PARTIAL" | "MISSED" | "PASS" | "FAIL";
  status_label?: string;
  quote: string;
  feedback: string;
}

export interface GradeResponse {
  scenario_id: string;
  phase?: string;
  tier_rank: string; // "SSS" | "SS" | "S" | "A" | "B" | "C"
  tactical_title: string;
  call_duration: string;
  containment_status: string;
  criteria_breakdown: RubricCriterion[];
  actionable_tips: string[];
  debrief_summary: string;
  total_score?: number;
  grade_level?: string;
  letter_grade?: string;
}

export interface BackendHealthResponse {
  status: string;
  service: string;
  version: string;
  llm?: {
    provider: string;
    model: string;
    call_model?: string;
    authoring_model?: string;
    base_url?: string | null;
    has_key: boolean;
  };
  has_gemini_key: boolean;
  has_openai_key?: boolean;
  has_elevenlabs_key?: boolean;
}

export const API_BASE = import.meta.env.VITE_API_BASE || "http://127.0.0.1:8000";

function getHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };

  const appToken = import.meta.env.VITE_APP_ACCESS_TOKEN || localStorage.getItem("app_access_token") || "";
  if (appToken) {
    headers["X-App-Security-Token"] = appToken;
  }

  const storedElevenLabsKey = localStorage.getItem("elevenlabs_api_key");
  if (storedElevenLabsKey) {
    headers["X-ElevenLabs-Key"] = storedElevenLabsKey;
  }

  const storedElevenLabsVoice = localStorage.getItem("elevenlabs_voice_id");
  if (storedElevenLabsVoice) {
    headers["X-ElevenLabs-Voice-Id"] = storedElevenLabsVoice;
  }

  return headers;
}

export async function checkTTSStatus() {
  try {
    const res = await fetch(`${API_BASE}/api/tts/status`, {
      headers: getHeaders(),
    });
    return await res.json();
  } catch (err) {
    console.warn("TTS status check failed:", err);
    return null;
  }
}

export async function checkBackendHealth(): Promise<BackendHealthResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/health`);
    return await res.json();
  } catch (err) {
    console.warn("Backend not reachable at", API_BASE, err);
    return null;
  }
}

export interface LLMTestResponse {
  success: boolean;
  provider: string;
  model: string;
  call_model?: string;
  authoring_model?: string;
  reply?: string;
  error?: string;
  latency_ms?: number;
}

export async function testLLMConnection(): Promise<LLMTestResponse> {
  try {
    const res = await fetch(`${API_BASE}/api/llm/test`, {
      method: "POST",
      headers: getHeaders(),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      return {
        success: false,
        provider: data?.provider || "unknown",
        model: data?.model || "unknown",
        error: data?.error || data?.detail || `Backend returned HTTP ${res.status}`,
      };
    }
    return data;
  } catch (err: any) {
    return {
      success: false,
      provider: "unknown",
      model: "unknown",
      error: err.message || "Failed to reach backend",
    };
  }
}

export async function fetchScenarios(phase?: string): Promise<ScenarioSummary[]> {
  const url = phase ? `${API_BASE}/api/scenarios?phase=${encodeURIComponent(phase)}` : `${API_BASE}/api/scenarios`;
  const res = await fetch(url, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to fetch scenarios: ${res.statusText}`);
  return res.json();
}

export async function fetchScenarioDetail(id: string): Promise<ScenarioDetail> {
  const res = await fetch(`${API_BASE}/api/scenarios/${id}`, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to fetch scenario details: ${res.statusText}`);
  return res.json();
}

export async function fetchRandomScenario(phase?: string): Promise<ScenarioDetail> {
  const url = phase ? `${API_BASE}/api/scenarios/random?phase=${encodeURIComponent(phase)}` : `${API_BASE}/api/scenarios/random`;
  const res = await fetch(url, {
    headers: getHeaders(),
  });
  if (!res.ok) throw new Error(`Failed to pick random scenario: ${res.statusText}`);
  return res.json();
}

export async function generateScamScenario(phase: string = "pre_incident", topic?: string): Promise<ScenarioDetail> {
  const res = await fetch(`${API_BASE}/api/scenarios/generate`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ phase, topic: topic || undefined }),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Scenario generation failed: ${res.status}`);
  }
  return res.json();
}

export async function sendChatTurn(payload: ChatTurnRequest): Promise<ChatTurnResponse> {
  const res = await fetch(`${API_BASE}/api/chat/turn`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    if (res.status === 429) {
      toastService.warning("Gemini Quota Exceeded (429)", "Free tier daily limit reached. Switched to offline response.");
    } else if (res.status === 503) {
      toastService.warning("AI Provider Busy (503)", "High demand encountered. Switched to offline response.");
    }
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Chat turn failed: ${res.status}`);
  }

  const data: ChatTurnResponse = await res.json();
  if (data.debug_warning) {
    toastService.warning("AI Diagnostic Notice", data.debug_warning);
  }
  return data;
}

export interface NSRCTurnRequest {
  user_message: string;
  victim_name?: string;
  victim_phone?: string;
  loss_amount?: string;
  mule_bank?: string;
  mule_account?: string;
  victim_bank?: string;
  conversation_history?: ChatMessageItem[];
  language?: string;
}

export interface NSRCTurnResponse {
  reply: string;
  freeze_confirmed: boolean;
  reference_id?: string;
  officer_name: string;
  mule_bank: string;
  mule_account: string;
  loss_amount: string;
  next_action_advice: string;
}

export async function sendNSRCTurn(payload: NSRCTurnRequest): Promise<NSRCTurnResponse> {
  const res = await fetch(`${API_BASE}/api/nsrc/turn`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `NSRC turn failed: ${res.status}`);
  }

  return res.json();
}

export interface HotlineTurnRequest {
  role?: string;
  user_message: string;
  call_id?: string;
  scenario_id?: string;
  victim_name?: string;
  victim_phone?: string;
  victim_bank?: string;
  mule_bank?: string;
  mule_account?: string;
  account_number?: string;
  victim_account?: string;
  loss_amount?: string;
  conversation_history?: ChatMessageItem[];
  language?: string;
}

export interface HotlineMenuOption {
  digit: string;
  label: string;
  description: string;
  transfer_to_person: boolean;
}

export interface HotlineMenuResponse {
  bank: string;
  hotline_number: string;
  menu_prompt: string;
  options: HotlineMenuOption[];
}

export async function fetchBankMenu(bank: string = "Maybank"): Promise<HotlineMenuResponse> {
  const res = await fetch(`${API_BASE}/api/hotline/menu?bank=${encodeURIComponent(bank)}`, {
    headers: getHeaders(),
  });
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Failed to fetch bank menu: ${res.status}`);
  }
  return res.json();
}


export interface HotlineTurnResponse {
  reply: string;
  role: string;
  freeze_confirmed: boolean;
  reference_id?: string;
  officer_name: string;
  required_details_missing?: string[];
  events?: Array<{ type: string; payload: any }>;
  mule_bank?: string;
  mule_account?: string;
  loss_amount?: string;
  next_action_advice?: string;
}

export async function sendHotlineTurn(payload: HotlineTurnRequest): Promise<HotlineTurnResponse> {
  const res = await fetch(`${API_BASE}/api/hotline/turn`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Hotline turn failed: ${res.status}`);
  }

  return res.json();
}

export interface SemakMuleRequest {
  query_type: "bank_account" | "phone_number";
  value: string;
  bank_name?: string;
  scenario_id?: string;
}

export interface SemakMuleResponse {
  query_type: string;
  query_value: string;
  normalized_value: string;
  is_flagged: boolean;
  risk_level: "CRITICAL" | "HIGH" | "SUSPICIOUS" | "CLEAN";
  report_count: number;
  police_report_ids: string[];
  scam_category?: string;
  bank_name?: string;
  account_holder_mask?: string;
  first_reported?: string;
  last_reported?: string;
  official_advisory_en: string;
  official_advisory_bm?: string;
  official_advisory_zh?: string;
}

export async function checkSemakMule(payload: SemakMuleRequest): Promise<SemakMuleResponse> {
  const res = await fetch(`${API_BASE}/api/intel/semakmule`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `SemakMule check failed: ${res.status}`);
  }

  return res.json();
}

export interface PrivacyMaskResponse {
  original_text: string;
  masked_text: string;
  gateway_url?: string | null;
  gateway_active: boolean;
  entities_detected: string[];
  /** Additive (F10-P4). Absent on older backends. */
  masked_by?: "gateway" | "regex" | null;
}

export async function fetchPrivacyDemo(): Promise<PrivacyMaskResponse> {
  const res = await fetch(`${API_BASE}/api/privacy/demo`, {
    headers: getHeaders(),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch privacy demo: ${res.status}`);
  }
  return res.json();
}

export async function maskPrivacyText(text: string): Promise<PrivacyMaskResponse> {
  const res = await fetch(`${API_BASE}/api/privacy/mask`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ text }),
  });
  if (!res.ok) {
    throw new Error(`Failed to mask text: ${res.status}`);
  }
  return res.json();
}

export interface CallState {
  call_id: string;
  scenario_id: string;
  disclosed_facts: string[];
  actions_taken: string[];
  money_lost: number;
  frozen: boolean;
  ended: boolean;
  mood?: string;
}

export interface StartCallResponse {
  call_id: string;
  scenario_id: string;
  opening_line: string;
  initial_loss: number;
  state: CallState;
}

export interface CallEvent {
  type: string;
  payload: Record<string, any>;
  t_ms?: number;
}

export interface PrivacyPreview {
  masked_text: string;
  masked_by?: string | null;
}

export interface CallTurnResponse {
  call_id: string;
  reply: string;
  events: CallEvent[];
  state: CallState;
  privacy_preview?: PrivacyPreview | null;
  debug_warning?: string;
}

export async function startCall(scenarioId: string): Promise<StartCallResponse> {
  const res = await fetch(`${API_BASE}/api/calls/start`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ scenario_id: scenarioId }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Start call failed: ${res.status}`);
  }

  return res.json();
}

export async function resumeCall(callId: string): Promise<CallState> {
  const res = await fetch(`${API_BASE}/api/calls/${callId}/resume`, {
    method: "POST",
    headers: getHeaders(),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Resume call failed: ${res.status}`);
  }

  return res.json();
}

export async function sendCallMessage(
  callId: string,
  message: string,
  t_ms: number = 0,
  interruptedText?: string
): Promise<CallTurnResponse> {
  const res = await fetch(`${API_BASE}/api/calls/${callId}/message`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      message,
      t_ms,
      ...(interruptedText ? { interrupted_text: interruptedText } : {}),
    }),
  });

  if (!res.ok) {
    if (res.status === 429) {
      toastService.warning("Gemini Quota Exceeded (429)", "Free tier daily limit reached. Switched to offline response.");
    } else if (res.status === 503) {
      toastService.warning("AI Provider Busy (503)", "High demand encountered. Switched to offline response.");
    }
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Send call message failed: ${res.status}`);
  }

  const data: CallTurnResponse = await res.json();
  if (data.debug_warning) {
    toastService.warning("AI Diagnostic Notice", data.debug_warning);
  }
  return data;
}

export async function mumActsAlone(
  callId: string,
  t_ms: number = 0
): Promise<CallTurnResponse> {
  const res = await fetch(`${API_BASE}/api/calls/${callId}/acts-alone`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ t_ms }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Mum acts alone failed: ${res.status}`);
  }

  return res.json();
}

export interface PressureEventItem {
  id: string;
  kind: "sms" | "email" | "call_waiting";
  sender: string;
  subject?: string | null;
  text: string;
}

export interface PressureResponse {
  events: PressureEventItem[];
  reply: string | null;
  state?: CallState;
  events_raw?: CallEvent[];
}

// Scripted scammer pressure: returns events due at t_ms (each delivered once) and Mum's reaction.
export async function fetchPressureEvents(callId: string, t_ms: number = 0): Promise<PressureResponse> {
  const res = await fetch(`${API_BASE}/api/calls/${callId}/pressure`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({ t_ms }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Pressure events failed: ${res.status}`);
  }

  return res.json();
}

export interface ToolLookupRequest {
  name?: string;
  tool_name?: string;
  input: string;
  scenario?: string;
  scenario_id?: string;
}

export interface ToolLookupResponse {
  tool: string;
  input: string;
  scenario_id: string;
  found: boolean;
  result: Record<string, any>;
}

export async function lookupTrainingTool(payload: ToolLookupRequest): Promise<ToolLookupResponse> {
  const res = await fetch(`${API_BASE}/api/tools/lookup`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Tool lookup failed: ${res.status}`);
  }

  return res.json();
}

export type EventActor = "helper" | "mum" | "nsrc" | "bank" | "system" | "victim";

export type CallEventType =
  | "call_started"
  | "message"
  | "fact_revealed"
  | "evidence_sent"
  | "action_taken"
  | "tool_rejected"
  | "dial"
  | "hotline_message"
  | "tool_opened"
  | "tool_query"
  | "tool_result"
  | "link_clicked"
  | "call_ended";

export interface CallEventItem {
  t_ms: number;
  actor: EventActor;
  type: CallEventType;
  payload: Record<string, any>;
}

export async function recordCallEvent(callId: string, event: CallEventItem): Promise<CallEventItem> {
  if (!callId) {
    return event;
  }
  const res = await fetch(`${API_BASE}/api/calls/${callId}/events`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify(event),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    console.warn(`Failed to record call event: ${res.status}`, errData);
    return event;
  }

  return res.json();
}

export interface DebriefMilestoneResult {
  id: string;
  goal: string;
  status: "reached" | "late" | "missed";
  t_ms?: number | null;
  time_seconds?: number | null;
  time_formatted?: string | null;
  deadline_seconds?: number | null;
  source: string;
  details?: string | null;
}

export interface DebriefTimelineEvent {
  t_ms: number;
  time_formatted: string;
  actor: string;
  type: string;
  description: string;
  payload: Record<string, any>;
}

export interface DebriefCritiqueItem {
  t_ms?: number | null;
  time_formatted?: string | null;
  what_happened: string;
  what_to_do_instead: string;
  source: string;
  skipped_check_result?: string | null;
}

export interface DebriefEvaluationResponse {
  scenario_id: string;
  call_id?: string;
  milestones: DebriefMilestoneResult[];
  timeline: DebriefTimelineEvent[];
  critique?: DebriefCritiqueItem[];
  harmful_advice?: string[];
  repeated_mistakes?: string[];
  total_milestones: number;
  reached_count: number;
  late_count: number;
  missed_count: number;
  debug_warning?: string;
}

export interface PastCallSummaryPayload {
  call_id: string;
  scenario_id: string;
  date: string;
  score: number | null;
  missed_milestones: string[];
  harmful_advice: string[];
  key_milestone_times: Record<string, string>;
}

export async function fetchDebriefEvaluation(
  scenarioId: string,
  eventLog: CallEventItem[] = [],
  callId?: string,
  pastSummaries?: PastCallSummaryPayload[]
): Promise<DebriefEvaluationResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${API_BASE}/api/debrief`, {
      method: "POST",
      headers: getHeaders(),
      signal: controller.signal,
      body: JSON.stringify({
        scenario_id: scenarioId,
        events: eventLog,
        call_id: callId,
        past_summaries: pastSummaries || [],
      }),
    });

    if (!res.ok) {
      if (res.status === 429) {
        toastService.warning("Gemini Quota Exceeded (429)", "Free tier daily limit reached. Switched to offline deterministic review.");
      } else if (res.status === 503) {
        toastService.warning("AI Provider Busy (503)", "High demand encountered. Switched to offline deterministic review.");
      }
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Debrief evaluation failed: ${res.status}`);
    }

    const data: DebriefEvaluationResponse = await res.json();
    if (data.debug_warning) {
      toastService.warning("Debrief Notice", data.debug_warning);
    }
    return data;
  } catch (err: any) {
    if (err?.name === "AbortError") {
      toastService.info("Request Timed Out", "Debrief calculation took over 12s. Offline deterministic review active.");
    } else if (err?.message?.includes("429") || err?.message?.includes("RESOURCE_EXHAUSTED")) {
      toastService.warning("Gemini Quota Exceeded (429)", "Free tier daily limit reached. Switched to offline deterministic review.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export interface DebriefQuestionResponse {
  scenario_id: string;
  call_id?: string;
  question: string;
  answer: string;
  debug_warning?: string;
}

export async function askDebriefQuestion(
  scenarioId: string,
  question: string,
  eventLog: CallEventItem[] = [],
  callId?: string
): Promise<DebriefQuestionResponse> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(`${API_BASE}/api/debrief/question`, {
      method: "POST",
      headers: getHeaders(),
      signal: controller.signal,
      body: JSON.stringify({
        scenario_id: scenarioId,
        question,
        events: eventLog,
        call_id: callId,
      }),
    });

    if (!res.ok) {
      if (res.status === 429) {
        toastService.warning("Gemini Quota Exceeded (429)", "Free tier limit reached. Generated deterministic answer.");
      }
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.detail || `Debrief question failed: ${res.status}`);
    }

    const data: DebriefQuestionResponse = await res.json();
    if (data.debug_warning) {
      toastService.warning("Debrief Notice", data.debug_warning);
    }
    return data;
  } catch (err: any) {
    if (err?.name === "AbortError") {
      toastService.info("Request Timed Out", "Question took over 12s to answer.");
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

export type ExpertToolType = "semak_mule" | "domain_lookup" | "file_scan";

export type ExpertSpotType =
  | "semak-reports"
  | "whois-registrar"
  | "whois-age"
  | "scan-detections"
  | "scan-real-type";

export interface ExpertStep {
  say: string;
  tool?: ExpertToolType | null;
  spot?: ExpertSpotType | string | null;
  caption?: string | null;
  query?: string | number | null;
  mum?: string | null;
}

export interface ExpertScriptResponse {
  steps: ExpertStep[];
}

export async function fetchExpertScript(
  scenarioId: string,
  helperTimeline?: CallEventItem[]
): Promise<ExpertScriptResponse> {
  const res = await fetch(`${API_BASE}/api/debrief/expert-script`, {
    method: "POST",
    headers: getHeaders(),
    body: JSON.stringify({
      scenario_id: scenarioId,
      helper_timeline: helperTimeline,
    }),
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.detail || `Expert script request failed: ${res.status}`);
  }

  return res.json();
}
