import { describe, it, expect } from "vitest";
import { replayScreenState } from "./eventReplay";
import type { CallEventItem } from "./api";

describe("Event Replay - Slice 1: Dialogue and Call Lifecycle (Seam 2)", () => {
  it("rebuilds dialogue and call status accurately at different points in time", () => {
    const events: CallEventItem[] = [
      {
        t_ms: 0,
        actor: "mum",
        type: "message",
        payload: { text: "Help me! I think I was scammed!" },
      },
      {
        t_ms: 800,
        actor: "helper",
        type: "message",
        payload: { text: "Calm down Mum, did you click any link?" },
      },
      {
        t_ms: 1800,
        actor: "mum",
        type: "message",
        payload: { text: "Yes, I clicked the Pos Laju link!" },
      },
      {
        t_ms: 4500,
        actor: "helper",
        type: "call_ended",
        payload: { reason: "hangup", by: "helper" },
      },
    ];

    // At t_ms = 500: only the initial opening message has occurred
    const stateAt500 = replayScreenState(events, 500);
    expect(stateAt500.callActive).toBe(true);
    expect(stateAt500.callEnded).toBe(false);
    expect(stateAt500.messages).toHaveLength(1);
    expect(stateAt500.messages[0]).toEqual({
      actor: "mum",
      text: "Help me! I think I was scammed!",
      t_ms: 0,
    });
    expect(stateAt500.elapsedMs).toBe(500);

    // At t_ms = 1200: helper's reply is also visible, but not Mum's second message
    const stateAt1200 = replayScreenState(events, 1200);
    expect(stateAt1200.callActive).toBe(true);
    expect(stateAt1200.messages).toHaveLength(2);
    expect(stateAt1200.messages[1].text).toBe("Calm down Mum, did you click any link?");

    // At t_ms = 2500: all 3 messages are visible, call still active
    const stateAt2500 = replayScreenState(events, 2500);
    expect(stateAt2500.callActive).toBe(true);
    expect(stateAt2500.callEnded).toBe(false);
    expect(stateAt2500.messages).toHaveLength(3);

    // At t_ms = 5000: call has ended
    const stateAt5000 = replayScreenState(events, 5000);
    expect(stateAt5000.callActive).toBe(false);
    expect(stateAt5000.callEnded).toBe(true);
    expect(stateAt5000.callEndReason).toBe("hangup");
  });

  it("rebuilds facts, evidence, and harmful action consequences across time", () => {
    const events: CallEventItem[] = [
      {
        t_ms: 100,
        actor: "mum",
        type: "fact_revealed",
        payload: { fact_id: "paid_tax_amount", description: "Mum reveals she paid RM3.50 tax" },
      },
      {
        t_ms: 600,
        actor: "mum",
        type: "evidence_sent",
        payload: {
          evidence_id: "fake_poslaju_sms",
          mule_bank: "CIMB Bank",
          mule_account: "7012984123",
          loss_amount: "RM 4,850.00",
        },
      },
      {
        t_ms: 1500,
        actor: "mum",
        type: "action_taken",
        payload: {
          action_id: "enter_tac_on_phishing_site",
          cost: 4850,
          description: "Mum keyed in TAC on fake Maybank2u site",
        },
      },
    ];

    // At t_ms = 50: no facts or evidence yet
    const stateAt50 = replayScreenState(events, 50);
    expect(stateAt50.disclosedFacts).toHaveLength(0);
    expect(stateAt50.evidenceList).toHaveLength(0);
    expect(stateAt50.hasForwardedEvidence).toBe(false);
    expect(stateAt50.actionsTaken).toHaveLength(0);
    expect(stateAt50.moneyLost).toBe(0);

    // At t_ms = 300: fact revealed, but no evidence or action yet
    const stateAt300 = replayScreenState(events, 300);
    expect(stateAt300.disclosedFacts).toEqual(["paid_tax_amount"]);
    expect(stateAt300.hasForwardedEvidence).toBe(false);
    expect(stateAt300.moneyLost).toBe(0);

    // At t_ms = 1000: evidence is forwarded, but no harmful action yet
    const stateAt1000 = replayScreenState(events, 1000);
    expect(stateAt1000.hasForwardedEvidence).toBe(true);
    expect(stateAt1000.evidenceList).toHaveLength(1);
    expect(stateAt1000.evidenceList[0].mule_account).toBe("7012984123");
    expect(stateAt1000.actionsTaken).toHaveLength(0);
    expect(stateAt1000.moneyLost).toBe(0);

    // At t_ms = 2000: harmful action took place, money lost increases to 4850
    const stateAt2000 = replayScreenState(events, 2000);
    expect(stateAt2000.actionsTaken).toEqual(["enter_tac_on_phishing_site"]);
    expect(stateAt2000.moneyLost).toBe(4850);
  });

  it("rebuilds dialer, hotline conversation, browser tools, queries, results, and link clicks", () => {
    const events: CallEventItem[] = [
      {
        t_ms: 200,
        actor: "helper",
        type: "tool_opened",
        payload: { tool: "semak_mule" },
      },
      {
        t_ms: 500,
        actor: "helper",
        type: "tool_query",
        payload: { tool: "semak_mule", query: "7012984123", bank: "CIMB Bank" },
      },
      {
        t_ms: 700,
        actor: "system",
        type: "tool_result",
        payload: {
          tool: "semak_mule",
          found: true,
          result: { reports: 14, holder: "Mohd Ridzuan bin Hassan" },
        },
      },
      {
        t_ms: 1200,
        actor: "helper",
        type: "dial",
        payload: { number: "997", target: "nsrc" },
      },
      {
        t_ms: 1500,
        actor: "nsrc",
        type: "hotline_message",
        payload: {
          role: "nsrc",
          text: "Pusat Respons Scam Kebangsaan 997. Sila berikan nombor akaun dan jumlah kerugian.",
        },
      },
      {
        t_ms: 2000,
        actor: "helper",
        type: "hotline_message",
        payload: {
          role: "nsrc",
          text: "Scam CIMB 7012984123, amount RM 4,850.",
        },
      },
      {
        t_ms: 2400,
        actor: "nsrc",
        type: "hotline_message",
        payload: {
          role: "nsrc",
          text: "Notis sekatan kecemasan dihantar ke bank.",
          freeze_ordered: true,
        },
      },
      {
        t_ms: 3000,
        actor: "helper",
        type: "link_clicked",
        payload: {
          url: "https://victim-recovery-services.net/ad",
          label: "Money Recovery Agency Ad",
          is_trap: true,
        },
      },
    ];

    // At t_ms = 300: Semak mule tool was opened, but no query yet
    const stateAt300 = replayScreenState(events, 300);
    expect(stateAt300.browserOpen).toBe(true);
    expect(stateAt300.activeTool).toBe("semak_mule");
    expect(stateAt300.toolQueries).toHaveLength(0);
    expect(stateAt300.lastToolResult).toBeNull();
    expect(stateAt300.dialedNumber).toBeNull();

    // At t_ms = 600: query submitted, but no result yet
    const stateAt600 = replayScreenState(events, 600);
    expect(stateAt600.toolQueries).toHaveLength(1);
    expect(stateAt600.toolQueries[0].query).toBe("7012984123");
    expect(stateAt600.lastToolResult).toBeNull();

    // At t_ms = 800: result returned with 14 reports
    const stateAt800 = replayScreenState(events, 800);
    expect(stateAt800.lastToolResult?.reports).toBe(14);

    // At t_ms = 1300: helper dialled 997
    const stateAt1300 = replayScreenState(events, 1300);
    expect(stateAt1300.dialedNumber).toBe("997");
    expect(stateAt1300.hotlineActive).toBe(true);
    expect(stateAt1300.hotlineRole).toBe("nsrc");
    expect(stateAt1300.accountFrozen).toBe(false);

    // At t_ms = 2600: hotline messages exchanged and freeze ordered
    const stateAt2600 = replayScreenState(events, 2600);
    expect(stateAt2600.hotlineMessages).toHaveLength(3);
    expect(stateAt2600.accountFrozen).toBe(true);

    // At t_ms = 3200: link clicked recorded
    const stateAt3200 = replayScreenState(events, 3200);
    expect(stateAt3200.clickedLinks).toHaveLength(1);
    expect(stateAt3200.clickedLinks[0].url).toBe("https://victim-recovery-services.net/ad");
    expect(stateAt3200.clickedLinks[0].is_trap).toBe(true);
  });
});
