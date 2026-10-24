import { recordCallEvent, type CallEventItem, type CallEventType, type EventActor } from "./api";
import { readJson, writeJson } from "./safeStorage";

const STORAGE_KEY_LATEST_LOG = "mumcalled_latest_event_log";
const STORAGE_KEY_CALL_LOGS_PREFIX = "mumcalled_call_log_";

export class EventLogger {
  private events: CallEventItem[] = [];
  private answeredAt: number | null = null;
  private callId: string | null = null;
  // The backend call id events are posted to. Only set when the caller gives a real one.
  private serverCallId: string | null = null;

  startSession(answeredAtMs?: number, callId?: string): void {
    this.answeredAt = answeredAtMs !== undefined ? answeredAtMs : Date.now();
    this.callId = callId || `call_${Date.now()}`;
    this.serverCallId = callId || null;
    this.events = [];
  }

  getAnsweredAt(): number | null {
    return this.answeredAt;
  }

  getCallId(): string | null {
    return this.callId;
  }

  record(
    actor: EventActor,
    type: CallEventType,
    payload: Record<string, any> = {},
    customMs?: number,
    postToCallId?: string
  ): CallEventItem {
    const t_ms =
      customMs !== undefined
        ? customMs
        : this.answeredAt !== null
          ? Math.max(0, Date.now() - this.answeredAt)
          : 0;

    const record: CallEventItem = {
      t_ms,
      actor,
      type,
      payload,
    };

    this.events.push(record);

    const target = postToCallId ?? this.serverCallId;
    if (target) {
      recordCallEvent(target, record).catch((err) => {
        console.warn("Error dispatching event to backend:", err);
      });
    }

    return record;
  }

  recordMessage(actor: EventActor, text: string, customMs?: number): CallEventItem {
    return this.record(actor, "message", { text }, customMs);
  }

  recordFactRevealed(factId: string, payload: Record<string, any> = {}, customMs?: number): CallEventItem {
    return this.record("mum", "fact_revealed", { fact_id: factId, ...payload }, customMs);
  }

  recordEvidenceSent(evidenceId: string, payload: Record<string, any> = {}, customMs?: number): CallEventItem {
    return this.record("mum", "evidence_sent", { evidence_id: evidenceId, ...payload }, customMs);
  }

  recordActionTaken(actionId: string, cost?: number, payload: Record<string, any> = {}, customMs?: number): CallEventItem {
    return this.record("mum", "action_taken", { action_id: actionId, cost, ...payload }, customMs);
  }

  recordDial(number: string, target?: string, customMs?: number): CallEventItem {
    return this.record("helper", "dial", { number, target }, customMs);
  }

  recordHotlineMessage(
    actor: EventActor,
    text: string,
    role?: "nsrc" | "bank",
    freezeOrdered?: boolean,
    customMs?: number
  ): CallEventItem {
    return this.record(actor, "hotline_message", { text, role, freeze_ordered: freezeOrdered }, customMs);
  }

  recordToolOpened(tool: string, customMs?: number): CallEventItem {
    return this.record("helper", "tool_opened", { tool }, customMs);
  }

  recordToolQuery(tool: string, query: string, bank?: string, customMs?: number): CallEventItem {
    return this.record("helper", "tool_query", { tool, query, bank }, customMs);
  }

  recordToolResult(tool: string, result: any, found?: boolean, customMs?: number): CallEventItem {
    return this.record("system", "tool_result", { tool, result, found }, customMs);
  }

  recordLinkClicked(url: string, label?: string, isTrap?: boolean, customMs?: number): CallEventItem {
    return this.record("helper", "link_clicked", { url, label, is_trap: Boolean(isTrap) }, customMs);
  }

  recordCallEnded(reason: string = "hangup", by: EventActor = "helper", customMs?: number): CallEventItem {
    return this.record(by, "call_ended", { reason, by }, customMs);
  }

  getEvents(): CallEventItem[] {
    return [...this.events];
  }

  endSession(reason: string = "hangup", by: EventActor = "helper"): CallEventItem[] {
    this.recordCallEnded(reason, by);
    const finalEvents = [...this.events];

    writeJson(STORAGE_KEY_LATEST_LOG, finalEvents);
    if (this.callId) {
      writeJson(`${STORAGE_KEY_CALL_LOGS_PREFIX}${this.callId}`, finalEvents);
    }

    return finalEvents;
  }

  getLatestFinishedLog(): CallEventItem[] | null {
    if (this.events.length > 0 && this.events.some((e) => e.type === "call_ended")) {
      return [...this.events];
    }
    return readJson<CallEventItem[]>(STORAGE_KEY_LATEST_LOG);
  }

  getStoredLogForCall(callId: string): CallEventItem[] | null {
    return readJson<CallEventItem[]>(`${STORAGE_KEY_CALL_LOGS_PREFIX}${callId}`);
  }
}

// Global default singleton instance for app-wide sharing
export const globalEventLogger = new EventLogger();

// Used by MockBrowserModal to record an event against the call that is currently running.
export function recordEvent(
  event: {
    actor?: EventActor;
    type: string;
    payload?: Record<string, any>;
    t_ms?: number;
  },
  callId?: string
): CallEventItem {
  const actor = event.actor || "helper";
  const type = event.type as CallEventType;
  const payload = event.payload || {};
  // record() posts once: to callId when given, otherwise to the session's call id.
  return globalEventLogger.record(actor, type, payload, event.t_ms, callId);
}
