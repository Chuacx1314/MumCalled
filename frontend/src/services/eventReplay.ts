export type EventActor = "helper" | "mum" | "nsrc" | "bank" | "system";

export type CallEventType =
  | "message"
  | "fact_revealed"
  | "evidence_sent"
  | "action_taken"
  | "dial"
  | "hotline_message"
  | "tool_opened"
  | "tool_query"
  | "tool_result"
  | "link_clicked"
  | "call_ended";

export interface CallEventRecord {
  t_ms: number;
  actor: EventActor;
  type: CallEventType;
  payload: Record<string, any>;
}

export interface ReplayedMessage {
  actor: EventActor;
  text: string;
  t_ms: number;
}

export interface ReplayedHotlineMessage {
  actor: EventActor;
  text: string;
  role?: string;
  t_ms: number;
}

export interface ReplayedToolQuery {
  tool: string;
  query: string;
  bank?: string;
  t_ms: number;
}

export interface ReplayedClickedLink {
  url: string;
  label?: string;
  is_trap?: boolean;
  t_ms: number;
}

export interface ScreenState {
  elapsedMs: number;
  callActive: boolean;
  callEnded: boolean;
  callEndReason: string | null;
  messages: ReplayedMessage[];
  disclosedFacts: string[];
  evidenceList: Record<string, any>[];
  hasForwardedEvidence: boolean;
  actionsTaken: string[];
  moneyLost: number;
  accountFrozen: boolean;
  dialedNumber: string | null;
  hotlineActive: boolean;
  hotlineRole: "nsrc" | "bank" | null;
  hotlineMessages: ReplayedHotlineMessage[];
  browserOpen: boolean;
  activeTool: string | null;
  toolQueries: ReplayedToolQuery[];
  lastToolResult: Record<string, any> | null;
  clickedLinks: ReplayedClickedLink[];
}

export function replayScreenState(
  events: CallEventRecord[],
  atTimeMs?: number
): ScreenState {
  const cutoff = atTimeMs !== undefined ? atTimeMs : Number.POSITIVE_INFINITY;
  const filteredEvents = events
    .filter((e) => e.t_ms <= cutoff)
    .sort((a, b) => a.t_ms - b.t_ms);

  let callActive = true;
  let callEnded = false;
  let callEndReason: string | null = null;
  const messages: ReplayedMessage[] = [];
  const disclosedFacts: string[] = [];
  const evidenceList: Record<string, any>[] = [];
  let hasForwardedEvidence = false;
  const actionsTaken: string[] = [];
  let moneyLost = 0;
  let accountFrozen = false;

  let dialedNumber: string | null = null;
  let hotlineActive = false;
  let hotlineRole: "nsrc" | "bank" | null = null;
  const hotlineMessages: ReplayedHotlineMessage[] = [];

  let browserOpen = false;
  let activeTool: string | null = null;
  const toolQueries: ReplayedToolQuery[] = [];
  let lastToolResult: Record<string, any> | null = null;
  const clickedLinks: ReplayedClickedLink[] = [];

  for (const event of filteredEvents) {
    switch (event.type) {
      case "message":
        messages.push({
          actor: event.actor,
          text: event.payload.text || "",
          t_ms: event.t_ms,
        });
        break;

      case "fact_revealed":
        if (event.payload.fact_id && !disclosedFacts.includes(event.payload.fact_id)) {
          disclosedFacts.push(event.payload.fact_id);
        }
        break;

      case "evidence_sent":
        hasForwardedEvidence = true;
        evidenceList.push({
          t_ms: event.t_ms,
          ...event.payload,
        });
        break;

      case "action_taken":
        if (event.payload.action_id && !actionsTaken.includes(event.payload.action_id)) {
          actionsTaken.push(event.payload.action_id);
        }
        if (typeof event.payload.cost === "number") {
          moneyLost += event.payload.cost;
        }
        if (event.payload.freezes_account) {
          accountFrozen = true;
        }
        break;

      case "dial":
        dialedNumber = event.payload.number || "";
        hotlineActive = true;
        if (event.payload.target === "nsrc" || event.payload.number === "997") {
          hotlineRole = "nsrc";
        } else if (event.payload.target === "bank" || event.payload.role === "bank") {
          hotlineRole = "bank";
        }
        break;

      case "hotline_message":
        hotlineActive = true;
        if (event.payload.role) {
          hotlineRole = event.payload.role as "nsrc" | "bank";
        }
        hotlineMessages.push({
          actor: event.actor,
          text: event.payload.text || "",
          role: event.payload.role,
          t_ms: event.t_ms,
        });
        if (event.payload.freeze_ordered || event.payload.account_frozen) {
          accountFrozen = true;
        }
        break;

      case "tool_opened":
        browserOpen = true;
        activeTool = event.payload.tool || null;
        break;

      case "tool_query":
        browserOpen = true;
        if (event.payload.tool) {
          activeTool = event.payload.tool;
        }
        toolQueries.push({
          tool: event.payload.tool || activeTool || "",
          query: event.payload.query || "",
          bank: event.payload.bank,
          t_ms: event.t_ms,
        });
        break;

      case "tool_result":
        lastToolResult = event.payload.result || event.payload;
        break;

      case "link_clicked":
        clickedLinks.push({
          url: event.payload.url || "",
          label: event.payload.label,
          is_trap: Boolean(event.payload.is_trap),
          t_ms: event.t_ms,
        });
        break;

      case "call_ended":
        callActive = false;
        callEnded = true;
        callEndReason = event.payload.reason || "hangup";
        break;
    }
  }

  return {
    elapsedMs: atTimeMs !== undefined ? atTimeMs : (filteredEvents[filteredEvents.length - 1]?.t_ms || 0),
    callActive,
    callEnded,
    callEndReason,
    messages,
    disclosedFacts,
    evidenceList,
    hasForwardedEvidence,
    actionsTaken,
    moneyLost,
    accountFrozen,
    dialedNumber,
    hotlineActive,
    hotlineRole,
    hotlineMessages,
    browserOpen,
    activeTool,
    toolQueries,
    lastToolResult,
    clickedLinks,
  };
}
