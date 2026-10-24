import { describe, it, expect, beforeEach, vi } from "vitest";
import { EventLogger } from "./eventLogger";

describe("EventLogger - Slice 4: Event Recording and Call End Retention (Seam 2)", () => {
  let logger: EventLogger;

  beforeEach(() => {
    localStorage.clear();
    logger = new EventLogger();
  });

  it("records all listed event types with milliseconds since answer and actor", () => {
    // Answer call at base time 10000
    const answerTime = 10000;
    vi.spyOn(Date, "now").mockReturnValue(answerTime);
    logger.startSession(answerTime);

    // Initial message at answer
    logger.record("mum", "message", { text: "Hello, are you free?" });

    // 250ms later: helper sends message
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 250);
    logger.record("helper", "message", { text: "Yes Mum, what happened?" });

    // 500ms later: fact revealed
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 500);
    logger.record("mum", "fact_revealed", { fact_id: "paid_tax_amount" });

    // 750ms later: evidence forwarded
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 750);
    logger.record("mum", "evidence_sent", { evidence_id: "fake_sms", mule_account: "7012984123" });

    // 1000ms later: tool opened
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 1000);
    logger.record("helper", "tool_opened", { tool: "semak_mule" });

    // 1200ms later: tool query
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 1200);
    logger.record("helper", "tool_query", { tool: "semak_mule", query: "7012984123" });

    // 1400ms later: tool result
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 1400);
    logger.record("system", "tool_result", { tool: "semak_mule", found: true, result: { reports: 14 } });

    // 1800ms later: dial 997
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 1800);
    logger.record("helper", "dial", { number: "997", target: "nsrc" });

    // 2000ms later: hotline message
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 2000);
    logger.record("nsrc", "hotline_message", { role: "nsrc", text: "NSRC 997 here." });

    // 2200ms later: harmful action taken
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 2200);
    logger.record("mum", "action_taken", { action_id: "typed_tac", cost: 4850 });

    // 2500ms later: link clicked
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 2500);
    logger.record("helper", "link_clicked", { url: "https://scam.example", is_trap: true });

    // 3000ms later: call ended
    vi.spyOn(Date, "now").mockReturnValue(answerTime + 3000);
    logger.record("helper", "call_ended", { reason: "resolved" });

    const events = logger.getEvents();
    expect(events).toHaveLength(12);

    // Verify all 11 required event types are present
    const eventTypes = events.map((e) => e.type);
    expect(eventTypes).toContain("message");
    expect(eventTypes).toContain("fact_revealed");
    expect(eventTypes).toContain("evidence_sent");
    expect(eventTypes).toContain("tool_opened");
    expect(eventTypes).toContain("tool_query");
    expect(eventTypes).toContain("tool_result");
    expect(eventTypes).toContain("dial");
    expect(eventTypes).toContain("hotline_message");
    expect(eventTypes).toContain("action_taken");
    expect(eventTypes).toContain("link_clicked");
    expect(eventTypes).toContain("call_ended");

    // Verify time since answer (t_ms) and actors
    expect(events[0]).toMatchObject({ t_ms: 0, actor: "mum", type: "message" });
    expect(events[1]).toMatchObject({ t_ms: 250, actor: "helper", type: "message" });
    expect(events[2]).toMatchObject({ t_ms: 500, actor: "mum", type: "fact_revealed" });
    expect(events[3]).toMatchObject({ t_ms: 750, actor: "mum", type: "evidence_sent" });
    expect(events[4]).toMatchObject({ t_ms: 1000, actor: "helper", type: "tool_opened" });
    expect(events[5]).toMatchObject({ t_ms: 1200, actor: "helper", type: "tool_query" });
    expect(events[6]).toMatchObject({ t_ms: 1400, actor: "system", type: "tool_result" });
    expect(events[7]).toMatchObject({ t_ms: 1800, actor: "helper", type: "dial" });
    expect(events[8]).toMatchObject({ t_ms: 2000, actor: "nsrc", type: "hotline_message" });
    expect(events[9]).toMatchObject({ t_ms: 2200, actor: "mum", type: "action_taken" });
    expect(events[10]).toMatchObject({ t_ms: 2500, actor: "helper", type: "link_clicked" });
    expect(events[11]).toMatchObject({ t_ms: 3000, actor: "helper", type: "call_ended" });
  });

  it("keeps event log available in storage after the call ends", () => {
    const answerTime = 50000;
    vi.spyOn(Date, "now").mockReturnValue(answerTime);
    logger.startSession(answerTime);

    logger.record("mum", "message", { text: "Help me!" });

    vi.spyOn(Date, "now").mockReturnValue(answerTime + 1500);
    logger.endSession("hangup", "helper");

    // Event log is preserved and accessible from the logger and storage
    const completedLog = logger.getLatestFinishedLog();
    expect(completedLog).not.toBeNull();
    expect(completedLog?.length).toBe(2);
    expect(completedLog?.[1].type).toBe("call_ended");
    expect(completedLog?.[1].t_ms).toBe(1500);

    // A fresh instance can also retrieve the saved log
    const anotherLogger = new EventLogger();
    const retrieved = anotherLogger.getLatestFinishedLog();
    expect(retrieved).not.toBeNull();
    expect(retrieved?.length).toBe(2);
  });
});
