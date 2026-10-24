import { recordCallEvent, type CallEventItem } from "./api";

let inMemoryEvents: CallEventItem[] = [];
let callAnsweredTime: number | null = null;

export function setCallAnsweredTimestamp(ts: number = Date.now()) {
  callAnsweredTime = ts;
}

export function getCallAnsweredTimestamp(): number | null {
  return callAnsweredTime;
}

export function getElapsedMs(): number {
  if (!callAnsweredTime) return 0;
  return Math.max(0, Date.now() - callAnsweredTime);
}

export function recordEvent(
  event: {
    actor?: "helper" | "mum" | "nsrc" | "bank" | "system";
    type: string;
    payload?: Record<string, any>;
    t_ms?: number;
  },
  callId?: string
): CallEventItem {
  const fullEvent: CallEventItem = {
    t_ms: event.t_ms !== undefined ? event.t_ms : getElapsedMs(),
    actor: event.actor || "helper",
    type: event.type,
    payload: event.payload || {},
  };

  inMemoryEvents.push(fullEvent);

  if (callId) {
    recordCallEvent(callId, fullEvent).catch((err) => {
      console.warn("Error dispatching event to backend:", err);
    });
  }

  return fullEvent;
}

export function getEventLog(): CallEventItem[] {
  return [...inMemoryEvents];
}

export function clearEventLog() {
  inMemoryEvents = [];
  callAnsweredTime = null;
}
