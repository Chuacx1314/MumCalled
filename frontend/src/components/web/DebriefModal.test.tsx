import type { ComponentProps } from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent, within } from "@testing-library/react";
import { DebriefModal } from "./DebriefModal";
import { savePastCall } from "../../services/pastCallsService";
import type {
  CallEventItem,
  DebriefEvaluationResponse,
  DebriefMilestoneResult,
} from "../../services/api";
import { fetchDebriefEvaluation } from "../../services/api";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    fetchDebriefEvaluation: vi.fn(async (scenarioId: string, eventLog: CallEventItem[]) => {
      return {
        scenario_id: scenarioId,
        milestones: [
          {
            id: "stop_engaging_scammer",
            goal: "Stop talking to and do not engage with the scammer",
            status: "reached",
            t_ms: 12000,
            time_formatted: "00:12",
            deadline_seconds: null,
            source: "Maybank [6]: 'do not engage with the scammer'",
            details: "Instructed Mum to stop engaging with scammer at 00:12",
          },
          {
            id: "call_nsrc_997",
            goal: "Call 997 (NSRC) so authorities can block bank accounts and transactions",
            status: "reached",
            t_ms: 35000,
            time_formatted: "00:35",
            deadline_seconds: 180,
            source: "Govt portal (malaysia.gov.my) [1]",
            details: "Dialled 997 at 00:35",
          },
          {
            id: "contact_bank_freeze",
            goal: "Contact the bank's 24/7 fraud hotline or use the Kill Switch",
            status: "late",
            t_ms: 200000,
            time_formatted: "03:20",
            deadline_seconds: 180,
            source: "Maybank [5][6][7]",
            details: "Contacted bank late at 03:20",
          },
          {
            id: "lodge_police_report",
            goal: "Lodge a police report at the nearest police station",
            status: "missed",
            t_ms: null,
            time_formatted: null,
            deadline_seconds: null,
            source: "Govt portal (malaysia.gov.my) [1]",
            details: "Did not advise lodging a police report",
          },
        ],
        timeline: [
          {
            t_ms: 0,
            time_formatted: "00:00",
            actor: "system",
            type: "call_started",
            description: "Call answered",
            payload: {},
          },
          {
            t_ms: 12000,
            time_formatted: "00:12",
            actor: "helper",
            type: "message",
            description: 'Helper: "Mum stop talking to the scammer!"',
            payload: { text: "Mum stop talking to the scammer!" },
          },
          {
            t_ms: 20000,
            time_formatted: "00:20",
            actor: "mum",
            type: "message",
            description: 'Mum: "Okay boy, I won\'t reply!"',
            payload: { text: "Okay boy, I won't reply!" },
          },
          {
            t_ms: 35000,
            time_formatted: "00:35",
            actor: "helper",
            type: "dial",
            description: "Helper dialled 997 (NSRC Hotline)",
            payload: { number: "997" },
          },
        ],
        total_milestones: 4,
        reached_count: 2,
        late_count: 1,
        missed_count: 1,
        critique: [
          {
            t_ms: 35000,
            time_formatted: "00:35",
            what_happened: "Delayed calling NSRC 997",
            what_to_do_instead: "Call 997 immediately within 24 hours",
            source: "malaysia.gov.my [1]",
            skipped_check_result: "Semak Mule would have shown: 14 reports",
          },
        ],
        harmful_advice: [
          "Advised paying unverified recovery fee",
        ],
      };
    }),
    askDebriefQuestion: vi.fn(async (scenarioId: string, question: string, eventLog: CallEventItem[]) => {
      return {
        scenario_id: scenarioId,
        question: question,
        answer: "In this call, at 00:35 you dialled 997. NSRC guidelines recommend calling within 24 hours.",
      };
    }),
  };
});

describe("Debrief Timeline & Milestone Results (Ticket 13)", () => {
  const sampleEvents: CallEventItem[] = [
    { t_ms: 0, actor: "system", type: "call_ended", payload: {} },
    { t_ms: 12000, actor: "helper", type: "message", payload: { text: "Mum stop talking to the scammer!" } },
    { t_ms: 20000, actor: "mum", type: "message", payload: { text: "Okay boy, I won't reply!" } },
    { t_ms: 35000, actor: "helper", type: "dial", payload: { number: "997" } },
  ];

  it("renders count-up timeline showing clock times, Mum lines, and helper actions", async () => {
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[{ role: "user", content: "test" }]}
        eventLog={sampleEvents}
      />
    );

    // Wait for timeline to render
    await waitFor(() => {
      expect(screen.getByText("00:00")).toBeDefined();
      expect(screen.getByText("00:12")).toBeDefined();
      expect(screen.getAllByText(/00:35/).length).toBeGreaterThan(0);
    });

    expect(screen.getByText(/Call answered/i)).toBeDefined();
    expect(screen.getByText(/Mum stop talking to the scammer!/i)).toBeDefined();
    expect(screen.getByText(/Okay boy, I won't reply!/i)).toBeDefined();
    expect(screen.getAllByText(/dialled 997/i).length).toBeGreaterThan(0);
  });

  it("renders milestones with reached, late, and missed statuses with times", async () => {
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[{ role: "user", content: "test" }]}
        eventLog={sampleEvents}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeDefined();
    });

    // Reached badge with time
    expect(screen.getAllByText(/Reached/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/00:35/).length).toBeGreaterThan(0);

    // Late badge with time
    expect(screen.getAllByText(/Late/i).length).toBeGreaterThan(0);

    // Missed badge
    expect(screen.getAllByText(/Missed/i).length).toBeGreaterThan(0);

    // Official source citation visible
    expect(screen.getByText(/Maybank \[6\]/i)).toBeDefined();
  });

  it("renders debrief critique items and harmful advice alert", async () => {
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[{ role: "user", content: "test" }]}
        eventLog={sampleEvents}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Debrief Critique/i)).toBeDefined();
      expect(screen.getByText(/Harmful Advice Identified/i)).toBeDefined();
    });

    expect(screen.getByText(/Delayed calling NSRC 997/i)).toBeDefined();
    expect(screen.getByText(/Call 997 immediately within 24 hours/i)).toBeDefined();
    // The box label already says "Skipped check would have shown:", so the tool prefix appears once.
    expect(screen.getByText("14 reports")).toBeDefined();
    expect(document.body.textContent ?? "").not.toMatch(/Semak Mule would have shown/);
    expect(screen.getByText(/Advised paying unverified recovery fee/i)).toBeDefined();
  });

  it("opens old debrief directly using preloadedDebrief without refetching", async () => {
    const preloaded = {
      scenario_id: "pdrm_saman_vbs_zip",
      call_id: "old-call-99",
      milestones: [
        {
          id: "do_not_open_file",
          goal: "Do not open or extract suspicious files",
          status: "reached",
          t_ms: 18000,
          time_formatted: "00:18",
          source: "JSJK [11]",
        },
      ],
      timeline: [],
      critique: [],
      harmful_advice: [],
      repeated_mistakes: ["Repeated mistake: Did not call NSRC 997, repeated from earlier call"],
      total_milestones: 1,
      reached_count: 1,
      late_count: 0,
      missed_count: 0,
    };

    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="00:45"
        scenarioId="pdrm_saman_vbs_zip"
        conversationHistory={[]}
        preloadedDebrief={preloaded}
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Do not open or extract suspicious files/i)).toBeDefined();
      expect(screen.getByText(/Repeated from earlier calls/i)).toBeDefined();
    });
    // Backend prefix and "repeated from earlier call" suffix are stripped for display.
    expect(screen.getByText(/Did not call NSRC 997/i).textContent).toBe("Did not call NSRC 997");
    expect(document.body.textContent ?? "").not.toMatch(/Repeated mistake:/);
  });

  it("renders debrief question box and displays answer from Debrief agent referring to this call", async () => {
    const { askDebriefQuestion } = await import("../../services/api");
    const { fireEvent } = await import("@testing-library/react");

    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[{ role: "user", content: "test" }]}
        eventLog={sampleEvents}
      />
    );

    // Question box input and send button should be available
    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask a question about your call/i)).toBeDefined();
    });

    const input = screen.getByPlaceholderText(/Ask a question about your call/i);
    const sendButton = screen.getByRole("button", { name: /Ask|Send/i });

    // Type a question
    fireEvent.change(input, { target: { value: "Did I call 997 in time?" } });
    fireEvent.click(sendButton);

    // Verify askDebriefQuestion was called
    expect(askDebriefQuestion).toHaveBeenCalledWith(
      "pos_laju_fpx",
      "Did I call 997 in time?",
      sampleEvents,
      undefined
    );

    // Verify answer is rendered in the debrief Q&A section
    await waitFor(() => {
      expect(screen.getByText(/Did I call 997 in time\?/i)).toBeDefined();
      expect(
        screen.getByText(/In this call, at 00:35 you dialled 997/i)
      ).toBeDefined();
    });
  });
});

describe("Defense certificate only after every milestone is reached (F08-P1)", () => {
  const makeDebrief = (statuses: Array<DebriefMilestoneResult["status"]>): DebriefEvaluationResponse => {
    const milestones: DebriefMilestoneResult[] = statuses.map((status, i) => ({
      id: `milestone_${i}`,
      goal: `Goal number ${i}`,
      status,
      t_ms: status === "missed" ? null : 1000 * (i + 1),
      time_formatted: status === "missed" ? null : `00:0${i + 1}`,
      deadline_seconds: null,
      source: "Test source",
      details: null,
    }));
    return {
      scenario_id: "pos_laju_fpx",
      milestones,
      timeline: [],
      critique: [],
      harmful_advice: [],
      total_milestones: milestones.length,
      reached_count: statuses.filter((s) => s === "reached").length,
      late_count: statuses.filter((s) => s === "late").length,
      missed_count: statuses.filter((s) => s === "missed").length,
    };
  };

  const renderWith = (debrief: DebriefEvaluationResponse) =>
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[]}
        preloadedDebrief={debrief}
      />
    );

  it("hides the certificate button when only 2 of 5 milestones are reached", async () => {
    renderWith(makeDebrief(["reached", "reached", "late", "missed", "missed"]));

    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeDefined();
    });
    expect(screen.queryByText(/Training certificate/i)).toBeNull();
  });

  it("shows the certificate button when all 5 of 5 milestones are reached", async () => {
    renderWith(makeDebrief(["reached", "reached", "reached", "reached", "reached"]));

    await waitFor(() => {
      expect(screen.getByText(/Training certificate/i)).toBeDefined();
    });
  });

  it("certificate lists only reached milestones and makes no money or hash claims", async () => {
    renderWith(makeDebrief(["reached", "reached", "reached", "reached", "reached"]));

    await waitFor(() => {
      expect(screen.getByText(/Training certificate/i)).toBeDefined();
    });
    fireEvent.click(screen.getByText(/Training certificate/i));

    expect(screen.getByText(/Milestones Reached In This Call/i)).toBeDefined();
    expect(screen.getByText(/Certificate ID:/)).toBeDefined();
    expect(screen.queryByText(/AUTHENTICATION HASH/)).toBeNull();
    expect(screen.queryByText(/3,800/)).toBeNull();
    expect(screen.queryByText(/Financial Loss/i)).toBeNull();
    expect(screen.queryByText(/Loss Prevented/i)).toBeNull();
    expect(screen.getAllByText(/Goal number 4/).length).toBeGreaterThan(0);
  });
});

describe("Training certificate wording and stable ID (F08-P5)", () => {
  const debrief: DebriefEvaluationResponse = {
    scenario_id: "pos_laju_fpx",
    milestones: [0, 1, 2, 3, 4].map((i) => ({
      id: `milestone_${i}`,
      goal: `Goal number ${i}`,
      status: "reached" as const,
      t_ms: 1000 * (i + 1),
      time_formatted: `00:0${i + 1}`,
      deadline_seconds: null,
      source: "Test source",
      details: null,
    })),
    timeline: [],
    critique: [],
    harmful_advice: [],
    total_milestones: 5,
    reached_count: 5,
    late_count: 0,
    missed_count: 0,
  };
  // Stable references so a rerender does not re-run loadDebrief.
  const history: never[] = [];

  const modal = (overrides: Partial<ComponentProps<typeof DebriefModal>> = {}) => (
    <DebriefModal
      isOpen={true}
      onClose={vi.fn()}
      onRestart={vi.fn()}
      callDuration="01:30"
      scenarioId="pos_laju_fpx"
      conversationHistory={history}
      preloadedDebrief={debrief}
      scenarioTitle="Pos Laju Parcel Tax"
      {...overrides}
    />
  );

  const openCertificate = async () => {
    await waitFor(() => {
      expect(screen.getByText(/Training certificate/i)).toBeDefined();
    });
    fireEvent.click(screen.getByText(/Training certificate/i));
  };

  it("says it is a training copy, drops official claims, and uses the real call duration", async () => {
    render(modal());
    await openCertificate();

    const text = screen.getByTestId("certificate").textContent ?? "";
    expect(text).toContain("Training Completion Certificate");
    expect(text).toContain("Training copy");
    expect(text).toContain("Issued by this simulator. Not an official document, accreditation or qualification.");
    expect(text).not.toMatch(/CCID VERIFIED/);
    expect(text).not.toMatch(/accredited/i);
    expect(text).not.toMatch(/00:45/);
    expect(text).not.toMatch(/Golden Window/);
    expect(text).toContain('Completed the "Pos Laju Parcel Tax" training call in 01:30.');
    expect(within(screen.getByTestId("certificate")).getByText("01:30")).toBeDefined();
  });

  it("omits the Response Time card and the duration phrase when the duration is unknown", async () => {
    render(modal({ callDuration: "" }));
    await openCertificate();

    const cert = screen.getByTestId("certificate");
    expect(within(cert).queryByText(/Response Time/)).toBeNull();
    expect(cert.textContent ?? "").not.toMatch(/00:45/);
    expect(cert.textContent ?? "").toContain('Completed the "Pos Laju Parcel Tax" training call.');
  });

  it("is a selectable, named dialog that takes focus on open", async () => {
    render(modal());
    await openCertificate();

    const cert = screen.getByTestId("certificate");
    expect(cert.getAttribute("role")).toBe("dialog");
    expect(cert.getAttribute("aria-labelledby")).toBe("cert-title");
    expect(cert.className).toContain("select-text");
    expect(cert.parentElement?.className).not.toContain("select-none");
    expect(within(cert).getByRole("button", { name: "Close certificate" })).toBeDefined();
    expect(document.activeElement).toBe(cert);
  });

  it("keeps the certificate ID the same across re-renders", async () => {
    let clock = 1000;
    const nowSpy = vi.spyOn(Date, "now").mockImplementation(() => (clock += 1000));
    try {
      const { rerender } = render(modal());
      await openCertificate();
      const first = screen.getByText(/Certificate ID:/).textContent;

      rerender(modal());
      const second = screen.getByText(/Certificate ID:/).textContent;

      expect(first).toMatch(/Certificate ID: 0x[0-9A-F]+/);
      expect(second).toBe(first);
    } finally {
      nowSpy.mockRestore();
    }
  });
});

describe("Hero tier, duration and phase badge (F08-P2)", () => {
  const makeDebrief = (
    statuses: Array<DebriefMilestoneResult["status"]>,
    timeline: DebriefEvaluationResponse["timeline"] = []
  ): DebriefEvaluationResponse => ({
    scenario_id: "pos_laju_fpx",
    milestones: statuses.map((status, i) => ({
      id: `milestone_${i}`,
      goal: `Goal number ${i}`,
      status,
      t_ms: status === "missed" ? null : 1000 * (i + 1),
      time_formatted: status === "missed" ? null : `00:0${i + 1}`,
      deadline_seconds: null,
      source: "Test source",
      details: null,
    })),
    timeline,
    critique: [],
    harmful_advice: [],
    total_milestones: statuses.length,
    reached_count: statuses.filter((s) => s === "reached").length,
    late_count: statuses.filter((s) => s === "late").length,
    missed_count: statuses.filter((s) => s === "missed").length,
  });

  const renderWith = (debrief: DebriefEvaluationResponse, phase?: string) =>
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[]}
        preloadedDebrief={debrief}
        phase={phase}
      />
    );

  const R = "reached" as const;
  const M = "missed" as const;

  it("shows tier C and no Effective Containment for 1 of 5 reached", async () => {
    renderWith(makeDebrief([R, M, M, M, M]));
    await waitFor(() => {
      expect(screen.getByTestId("hero-tier").textContent).toBe("C");
    });
    expect(screen.queryByText("Effective Containment")).toBeNull();
    expect(screen.getByText("Containment Not Achieved")).toBeDefined();
  });

  it("shows tier B and no Effective Containment for 2 of 5 reached", async () => {
    renderWith(makeDebrief([R, R, M, M, M]));
    await waitFor(() => {
      expect(screen.getByTestId("hero-tier").textContent).toBe("B");
    });
    expect(screen.queryByText("Effective Containment")).toBeNull();
  });

  it("maps 3 of 5 to B, 4 of 5 to A and 5 of 5 to S", async () => {
    const { unmount } = renderWith(makeDebrief([R, R, R, M, M]));
    await waitFor(() => {
      expect(screen.getByTestId("hero-tier").textContent).toBe("B");
    });
    unmount();

    const four = renderWith(makeDebrief([R, R, R, R, M]));
    await waitFor(() => {
      expect(screen.getByTestId("hero-tier").textContent).toBe("A");
    });
    four.unmount();

    renderWith(makeDebrief([R, R, R, R, R]));
    await waitFor(() => {
      expect(screen.getByTestId("hero-tier").textContent).toBe("S");
    });
    expect(screen.getByText("Effective Containment")).toBeDefined();
  });

  it("hides the rubric heading when there are no rubric items", async () => {
    renderWith(makeDebrief([R, R, R, R, R]), "pre_incident");
    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeDefined();
    });
    expect(screen.queryByText(/Rubric/i)).toBeNull();
  });

  it("shows the pre-incident badge only for pre-incident phase, and never an NSRC standard badge", async () => {
    const { unmount } = renderWith(makeDebrief([R, R, R, R, R]), "pre_incident");
    await waitFor(() => {
      expect(screen.getByText("Pre-Incident Defense")).toBeDefined();
    });
    unmount();

    renderWith(makeDebrief([R, R, R, R, R]), "post_incident");
    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeDefined();
    });
    expect(screen.queryByText("Pre-Incident Defense")).toBeNull();
    expect(screen.queryByText(/NSRC 997 Standard/)).toBeNull();
  });

  it("shows one outcome line in the hero and no duplicate tier headings", async () => {
    renderWith(makeDebrief([R, M, M, M, M]));
    await waitFor(() => {
      expect(screen.getByTestId("hero-outcome").textContent).toBe("Containment Not Achieved");
    });
    expect(screen.queryByText(/Tactical Response Tier/)).toBeNull();
    expect(screen.queryByText(/Incident Response Tier/)).toBeNull();
  });

  it("hides the Duration row when the duration is 00:00 or empty", async () => {
    const { unmount } = render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="00:00"
        scenarioId="pos_laju_fpx"
        conversationHistory={[]}
        preloadedDebrief={makeDebrief([R, M, M, M, M])}
      />
    );
    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeDefined();
    });
    expect(screen.queryByTestId("hero-duration")).toBeNull();
    expect(screen.queryByText(/Duration:/)).toBeNull();
    unmount();

    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration=""
        scenarioId="pos_laju_fpx"
        conversationHistory={[]}
        preloadedDebrief={makeDebrief([R, M, M, M, M])}
      />
    );
    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeDefined();
    });
    expect(screen.queryByTestId("hero-duration")).toBeNull();
  });

  it("contains no official-standard wording, while loading and after the debrief", async () => {
    // Not preloaded, so the fetch path shows the loading line first.
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[{ role: "user", content: "test" }]}
        eventLog={[{ t_ms: 0, actor: "system", type: "call_started", payload: {} }]}
        phase="post_incident"
      />
    );
    expect(document.body.textContent ?? "").toContain("Reviewing your call...");
    const banned = /NSRC 997 Standard|National Cyber Defense|Official Source|Malaysian Incident Response|Malaysian National|Malaysian Anti-Scam/i;
    expect(document.body.textContent ?? "").not.toMatch(banned);

    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeDefined();
    });
    expect(document.body.textContent ?? "").not.toMatch(banned);
    expect(document.body.textContent ?? "").toContain("Call review (training)");
  });

  it("hero duration uses the hang-up time from the timeline", async () => {
    renderWith(
      makeDebrief([R, M, M, M, M], [
        {
          t_ms: 127000,
          time_formatted: "02:07",
          actor: "helper",
          type: "call_ended",
          description: "Call ended (hangup) by helper",
          payload: { reason: "hangup" },
        },
      ])
    );
    await waitFor(() => {
      expect(screen.getByTestId("hero-duration").textContent).toBe("02:07");
    });
  });

  it("hero duration falls back to the call timer when there is no hang-up event", async () => {
    renderWith(makeDebrief([R, M, M, M, M]));
    await waitFor(() => {
      expect(screen.getByTestId("hero-duration").textContent).toBe("01:30");
    });
  });
});

describe("Repeated mistakes only reflect earlier calls (F08-P4)", () => {
  const callEvents: CallEventItem[] = [
    { t_ms: 0, actor: "system", type: "call_started", payload: {} },
    { t_ms: 35000, actor: "helper", type: "dial", payload: { number: "997" } },
  ];

  const evalWith = (repeated: string[]): DebriefEvaluationResponse =>
    ({
      scenario_id: "pos_laju_fpx",
      milestones: [
        {
          id: "call_nsrc_997",
          goal: "Call 997 (NSRC)",
          status: "missed",
          t_ms: null,
          time_formatted: null,
          deadline_seconds: null,
          source: "Govt portal",
          details: "Did not call 997",
        },
      ],
      timeline: [],
      critique: [],
      harmful_advice: [],
      repeated_mistakes: repeated,
      total_milestones: 1,
      reached_count: 0,
      late_count: 0,
      missed_count: 1,
    }) as DebriefEvaluationResponse;

  const renderDebrief = (callId: string, callDuration = "01:30") => (
    <DebriefModal
      isOpen={true}
      onClose={vi.fn()}
      onRestart={vi.fn()}
      callDuration={callDuration}
      scenarioId="pos_laju_fpx"
      conversationHistory={[]}
      eventLog={callEvents}
      callId={callId}
    />
  );

  // Ids of the earlier calls sent to the backend on the Nth fetch.
  const pastIdsSentOn = (fetchIndex: number): string[] =>
    (vi.mocked(fetchDebriefEvaluation).mock.calls[fetchIndex][3] ?? []).map(
      (s: { call_id: string }) => s.call_id
    );

  const seedEarlierCall = (callId: string) =>
    savePastCall({
      call_id: callId,
      date: "2026-10-23T10:00:00.000Z",
      scenario_id: "pos_laju_fpx",
      scenario_title: "Pos Laju Parcel Tax & Fake Maybank2u FPX",
      call_duration: "01:00",
      score: 75,
      key_milestone_times: {},
      event_log: [],
      debrief: evalWith([]),
      missed_milestones: ["call_nsrc_997"],
      harmful_advice: [],
    });

  beforeEach(() => {
    localStorage.clear();
    vi.mocked(fetchDebriefEvaluation).mockClear();
  });

  it("with zero earlier calls sends no past summaries and hides repeated mistakes, also on a re-run", async () => {
    // The model reports a repeat even though there is no earlier call. The modal must hide it.
    vi.mocked(fetchDebriefEvaluation).mockResolvedValueOnce(
      evalWith(["Repeated mistake: Did not call NSRC 997, repeated from a previous call."])
    );
    const { rerender } = render(renderDebrief("call-A"));
    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeDefined();
    });
    expect(screen.queryByText(/Repeated from earlier calls/i)).toBeNull();
    expect(pastIdsSentOn(0)).toEqual([]);

    // A re-run (new call duration) happens after call-A was saved. call-A must not count as past.
    vi.mocked(fetchDebriefEvaluation).mockResolvedValueOnce(
      evalWith(["Repeated mistake: Did not call NSRC 997, repeated from a previous call."])
    );
    rerender(renderDebrief("call-A", "01:31"));
    await waitFor(() => {
      expect(vi.mocked(fetchDebriefEvaluation)).toHaveBeenCalledTimes(2);
    });
    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeDefined();
    });
    expect(pastIdsSentOn(1)).toEqual([]);
    expect(screen.queryByText(/Repeated from earlier calls/i)).toBeNull();
  });

  it("with one earlier call sends only that call and shows repeated mistakes the model reports", async () => {
    seedEarlierCall("call-0");
    vi.mocked(fetchDebriefEvaluation).mockResolvedValueOnce(
      evalWith(["Repeated mistake: Did not call NSRC 997 within the critical window, also missed in a previous call."])
    );
    render(renderDebrief("call-A"));
    await waitFor(() => {
      expect(screen.getByText(/Repeated from earlier calls/i)).toBeDefined();
    });
    expect(screen.getByText("Did not call NSRC 997 within the critical window")).toBeDefined();
    expect(pastIdsSentOn(0)).toEqual(["call-0"]);
    expect(vi.mocked(fetchDebriefEvaluation).mock.calls[0][3]).toEqual([
      expect.objectContaining({ call_id: "call-0", missed_milestones: ["call_nsrc_997"] }),
    ]);
  });
});

describe("Footer actions follow the containment outcome (y02)", () => {
  const R = "reached" as const;
  const M = "missed" as const;
  const makeDebrief = (statuses: Array<DebriefMilestoneResult["status"]>): DebriefEvaluationResponse => ({
    scenario_id: "pos_laju_fpx",
    milestones: statuses.map((status, i) => ({
      id: `milestone_${i}`,
      goal: `Goal number ${i}`,
      status,
      t_ms: status === "missed" ? null : 1000 * (i + 1),
      time_formatted: status === "missed" ? null : `00:0${i + 1}`,
      deadline_seconds: null,
      source: "Test source",
      details: null,
    })),
    timeline: [],
    critique: [],
    harmful_advice: [],
    total_milestones: statuses.length,
    reached_count: statuses.filter((s) => s === "reached").length,
    late_count: statuses.filter((s) => s === "late").length,
    missed_count: statuses.filter((s) => s === "missed").length,
  });

  it("failed call: Try again is the green primary and calls onRetry, not onRestart", async () => {
    const onRetry = vi.fn();
    const onRestart = vi.fn();
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={onRestart}
        onRetry={onRetry}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[]}
        preloadedDebrief={makeDebrief([R, M, M, M, M])}
      />
    );

    const retry = await screen.findByRole("button", { name: /^Retry — beat:/ });
    expect(retry.className).toContain("bg-[#00a884]");
    const choose = screen.getByRole("button", { name: "Choose another scenario" });
    expect(choose.className).not.toContain("bg-[#00a884]");
    expect(screen.getByRole("button", { name: "Back to chat" })).toBeDefined();

    fireEvent.click(retry);
    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(onRestart).not.toHaveBeenCalled();

    fireEvent.click(choose);
    expect(onRestart).toHaveBeenCalledTimes(1);
  });

  it("achieved call: Choose another scenario is the primary, Back to chat is outline, no retry", async () => {
    const onClose = vi.fn();
    render(
      <DebriefModal
        isOpen={true}
        onClose={onClose}
        onRestart={vi.fn()}
        onRetry={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[]}
        preloadedDebrief={makeDebrief([R, R, R, R, R])}
      />
    );

    const next = await screen.findByRole("button", { name: "Choose another scenario" });
    expect(next.className).toContain("bg-[#00a884]");
    const back = screen.getByRole("button", { name: "Back to chat" });
    expect(back.className).toContain("border-white/20");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();

    fireEvent.click(back);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("renders no Chinese characters in the debrief or the training certificate (x04)", async () => {
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        onRetry={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[]}
        preloadedDebrief={makeDebrief([R, R, R, R, R])}
      />
    );

    await screen.findByRole("button", { name: "Choose another scenario" });
    expect(document.body.textContent).not.toMatch(/[\u4e00-\u9fff]/);

    fireEvent.click(screen.getByRole("button", { name: "Training certificate" }));
    expect(screen.getByTestId("certificate")).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/[\u4e00-\u9fff]/);
  });
});

describe("Failed debrief fetch and selectable text (polish r1 deb-a)", () => {
  it("shows the error and Retry instead of the no-records message, and Retry recovers", async () => {
    vi.mocked(fetchDebriefEvaluation).mockRejectedValueOnce(new Error("Network down"));
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[]}
        callId="call-failed"
      />
    );

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("We could not review this call. Try again.");
    expect(screen.queryByText("No Call Records Yet")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeDefined();
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the debrief text selectable", async () => {
    render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="01:30"
        scenarioId="pos_laju_fpx"
        conversationHistory={[]}
        preloadedDebrief={{
          scenario_id: "pos_laju_fpx",
          milestones: [],
          timeline: [],
          critique: [],
          harmful_advice: [],
          total_milestones: 0,
          reached_count: 0,
          late_count: 0,
          missed_count: 0,
        }}
      />
    );

    const title = await screen.findByText("Incident Response Debrief");
    expect(title.closest(".select-text")).not.toBeNull();
  });
});
