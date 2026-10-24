import type { CallEventRecord, EventActor, CallEventType } from "./eventReplay";
import { recordCallEvent, type CallEventItem } from "./api";

const STORAGE_KEY_LATEST_LOG = "mumcalled_latest_event_log";
const STORAGE_KEY_CALL_LOGS_PREFIX = "mumcalled_call_log_";

export class EventLogger {
  private events: CallEventRecord[] = [];
  private answeredAt: number | null = null;
  private callId: string | null = null;

  startSession(answeredAtMs?: number, callId?: string): void {
    this.answeredAt = answeredAtMs !== undefined ? answeredAtMs : Date.now();
    this.callId = callId || `call_${Date.now()}`;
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
    customMs?: number
  ): CallEventRecord {
    const t_ms =
      customMs !== undefined
        ? customMs
        : this.answeredAt !== null
          ? Math.max(0, Date.now() - this.answeredAt)
          : 0;

    const record: CallEventRecord = {
      t_ms,
      actor,
      type,
      payload,
    };

    this.events.push(record);

    if (this.callId) {
      recordCallEvent(this.callId, record).catch((err) => {
        console.warn("Error dispatching event to backend:", err);
      });
    }

    return record;
  }

  recordMessage(actor: EventActor, text: string, customMs?: number): CallEventRecord {
    return this.record(actor, "message", { text }, customMs);
  }

  recordFactRevealed(factId: string, payload: Record<string, any> = {}, customMs?: number): CallEventRecord {
    return this.record("mum", "fact_revealed", { fact_id: factId, ...payload }, customMs);
  }

  recordEvidenceSent(evidenceId: string, payload: Record<string, any> = {}, customMs?: number): CallEventRecord {
    return this.record("mum", "evidence_sent", { evidence_id: evidenceId, ...payload }, customMs);
  }

  recordActionTaken(actionId: string, cost?: number, payload: Record<string, any> = {}, customMs?: number): CallEventRecord {
    return this.record("mum", "action_taken", { action_id: actionId, cost, ...payload }, customMs);
  }

  recordDial(number: string, target?: string, customMs?: number): CallEventRecord {
    return this.record("helper", "dial", { number, target }, customMs);
  }

  recordHotlineMessage(
    actor: EventActor,
    text: string,
    role?: "nsrc" | "bank",
    freezeOrdered?: boolean,
    customMs?: number
  ): CallEventRecord {
    return this.record(actor, "hotline_message", { text, role, freeze_ordered: freezeOrdered }, customMs);
  }

  recordToolOpened(tool: string, customMs?: number): CallEventRecord {
    return this.record("helper", "tool_opened", { tool }, customMs);
  }

  recordToolQuery(tool: string, query: string, bank?: string, customMs?: number): CallEventRecord {
    return this.record("helper", "tool_query", { tool, query, bank }, customMs);
  }

  recordToolResult(tool: string, result: any, found?: boolean, customMs?: number): CallEventRecord {
    return this.record("system", "tool_result", { tool, result, found }, customMs);
  }

  recordLinkClicked(url: string, label?: string, isTrap?: boolean, customMs?: number): CallEventRecord {
    return this.record("helper", "link_clicked", { url, label, is_trap: Boolean(isTrap) }, customMs);
  }

  recordCallEnded(reason: string = "hangup", by: EventActor = "helper", customMs?: number): CallEventRecord {
    return this.record(by, "call_ended", { reason, by }, customMs);
  }

  getEvents(): CallEventRecord[] {
    return [...this.events];
  }

  endSession(reason: string = "hangup", by: EventActor = "helper"): CallEventRecord[] {
    this.recordCallEnded(reason, by);
    const finalEvents = [...this.events];

    try {
      if (typeof localStorage !== "undefined") {
        const json = JSON.stringify(finalEvents);
        localStorage.setItem(STORAGE_KEY_LATEST_LOG, json);
        if (this.callId) {
          localStorage.setItem(`${STORAGE_KEY_CALL_LOGS_PREFIX}${this.callId}`, json);
        }
      }
    } catch (e) {
      console.warn("Failed to persist event log to localStorage:", e);
    }

    return finalEvents;
  }

  getLatestFinishedLog(): CallEventRecord[] | null {
    if (this.events.length > 0 && this.events.some((e) => e.type === "call_ended")) {
      return [...this.events];
    }
    try {
      if (typeof localStorage !== "undefined") {
        const stored = localStorage.getItem(STORAGE_KEY_LATEST_LOG);
        if (stored) {
          return JSON.parse(stored);
        }
      }
    } catch (e) {
      console.warn("Failed to read latest finished log:", e);
    }
    return null;
  }

  getStoredLogForCall(callId: string): CallEventRecord[] | null {
    try {
      if (typeof localStorage !== "undefined") {
        const stored = localStorage.getItem(`${STORAGE_KEY_CALL_LOGS_PREFIX}${callId}`);
        if (stored) {
          return JSON.parse(stored);
        }
      }
    } catch (e) {
      console.warn(`Failed to read stored log for call ${callId}:`, e);
    }
    return null;
  }
}

// Global default singleton instance for app-wide sharing
export const globalEventLogger = new EventLogger();

// Standalone function wrappers for functional usage
export function setCallAnsweredTimestamp(ts: number = Date.now()) {
  globalEventLogger.startSession(ts);
}

export function getCallAnsweredTimestamp(): number | null {
  return globalEventLogger.getAnsweredAt();
}

export function getElapsedMs(): number {
  const ans = globalEventLogger.getAnsweredAt();
  if (!ans) return 0;
  return Math.max(0, Date.now() - ans);
}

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
  const rec = globalEventLogger.record(actor, type, payload, event.t_ms);
  if (callId) {
    recordCallEvent(callId, rec).catch((err) => {
      console.warn("Error dispatching event to backend:", err);
    });
  }
  return rec;
}

export function getEventLog(): CallEventItem[] {
  return globalEventLogger.getEvents();
}

export function clearEventLog() {
  globalEventLogger.startSession();
}
