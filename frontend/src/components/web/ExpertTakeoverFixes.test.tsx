import { StrictMode, useState } from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { ExpertTakeoverLayer } from "./ExpertTakeoverLayer";
import { ExpertDemoView } from "./ExpertDemoView";
import { DebriefModal } from "./DebriefModal";
import { fetchExpertScript, fetchDebriefEvaluation, type DebriefEvaluationResponse, type ExpertScriptResponse } from "../../services/api";
import { clearInFlightExpertScripts } from "../../utils/expertScriptLoader";
import { audioManager } from "../../utils/audioEffects";

const speakCalls: { text: string; options: any; onEnd?: () => void }[] = [];

vi.mock("../../utils/audioEffects", () => ({
  audioManager: {
    speak: vi.fn((text: string, options: any, _onStart?: () => void, onEnd?: () => void) => {
      speakCalls.push({ text, options, onEnd });
    }),
    stopSpeaking: vi.fn(),
  },
}));

vi.mock("./MockBrowserModal", () => ({
  MockBrowserView: () => <div data-testid="mock-browser" />,
}));

const SAMPLE_SCRIPT: ExpertScriptResponse = {
  steps: [
    { say: "Calm Mum down first.", tool: null, spot: null, caption: "Stay calm", mum: "Okay boy, I am listening." },
    { say: "Call 997 right away.", tool: null, spot: null, caption: "Call 997", mum: "Alright, calling now." },
  ],
};

const SAMPLE_DEBRIEF: DebriefEvaluationResponse = {
  scenario_id: "pos_laju_fpx",
  call_id: "call-123",
  milestones: [
    {
      id: "call_nsrc_997",
      goal: "Call 997 (NSRC)",
      status: "reached",
      t_ms: 20000,
      time_formatted: "00:20",
      deadline_seconds: 180,
      source: "Govt portal [1]",
      details: "Dialled 997 at 00:20",
    },
  ],
  timeline: [
    {
      t_ms: 20000,
      time_formatted: "00:20",
      actor: "helper",
      type: "dial",
      description: "Helper dialled 997 (NSRC Hotline)",
      payload: { number: "997" },
    },
  ],
  critique: [],
  harmful_advice: [],
  total_milestones: 1,
  reached_count: 1,
  late_count: 0,
  missed_count: 0,
};

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    fetchExpertScript: vi.fn(async () => SAMPLE_SCRIPT),
    fetchDebriefEvaluation: vi.fn(async () => SAMPLE_DEBRIEF),
  };
});

const FAST = { moveMs: 5, clickMs: 5, charMs: 1, zoomMs: 5, waitSpotMs: 100, wordMs: 1, advanceMs: 10 };

function createDeferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("Core #5: Watch the Expert dedup, loading/overlay, stability, and Stop Expert debrief reuse", () => {
  beforeEach(() => {
    speakCalls.length = 0;
    clearInFlightExpertScripts();
    localStorage.clear();
    window.HTMLElement.prototype.scrollIntoView = vi.fn();
    vi.mocked(fetchExpertScript).mockReset();
    vi.mocked(fetchExpertScript).mockResolvedValue(SAMPLE_SCRIPT);
    vi.mocked(fetchDebriefEvaluation).mockReset();
    vi.mocked(fetchDebriefEvaluation).mockResolvedValue(SAMPLE_DEBRIEF);
    vi.mocked(audioManager.speak).mockClear();
    vi.mocked(audioManager.stopSpeaking).mockClear();
  });

  afterEach(() => {
    clearInFlightExpertScripts();
  });

  it("fires POST /api/debrief/expert-script only once under React StrictMode in ExpertTakeoverLayer", async () => {
    const deferred = createDeferred<ExpertScriptResponse>();
    vi.mocked(fetchExpertScript).mockReturnValueOnce(deferred.promise);

    render(
      <StrictMode>
        <ExpertTakeoverLayer
          scenarioId="pos_laju_fpx"
          helperTimeline={[{ t_ms: 1000, actor: "helper", type: "dial", payload: { number: "997" } }]}
          onMumMessage={vi.fn()}
          onExit={vi.fn()}
          timing={FAST}
        />
      </StrictMode>
    );

    expect(fetchExpertScript).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferred.resolve(SAMPLE_SCRIPT);
    });

    await waitFor(() => {
      expect(screen.getByRole("status", { name: /expert in control/i }).textContent).toMatch(/step 1\/2/i);
    });
    expect(fetchExpertScript).toHaveBeenCalledTimes(1);
  });

  it("fires POST /api/debrief/expert-script only once under React StrictMode in ExpertDemoView", async () => {
    const deferred = createDeferred<ExpertScriptResponse>();
    vi.mocked(fetchExpertScript).mockReturnValueOnce(deferred.promise);

    render(
      <StrictMode>
        <ExpertDemoView scenarioId="pos_laju_fpx" helperTimeline={[]} onClose={vi.fn()} />
      </StrictMode>
    );

    expect(fetchExpertScript).toHaveBeenCalledTimes(1);

    await act(async () => {
      deferred.resolve(SAMPLE_SCRIPT);
    });

    await waitFor(() => {
      expect(speakCalls.length).toBeGreaterThanOrEqual(1);
    });
    expect(fetchExpertScript).toHaveBeenCalledTimes(1);
  });

  it("does not refetch when parent re-renders with a new helperTimeline array reference", async () => {
    const { rerender } = render(
      <ExpertTakeoverLayer
        scenarioId="pos_laju_fpx"
        helperTimeline={[]}
        onMumMessage={vi.fn()}
        onExit={vi.fn()}
        timing={FAST}
      />
    );

    await waitFor(() => {
      expect(screen.getByRole("status", { name: /expert in control/i }).textContent).toMatch(/step 1\/2/i);
    });
    expect(fetchExpertScript).toHaveBeenCalledTimes(1);

    rerender(
      <ExpertTakeoverLayer
        scenarioId="pos_laju_fpx"
        helperTimeline={[]}
        onMumMessage={vi.fn()}
        onExit={vi.fn()}
        timing={FAST}
      />
    );

    await new Promise((r) => setTimeout(r, 40));
    expect(fetchExpertScript).toHaveBeenCalledTimes(1);
  });

  it("shows a clear loading state (not '—'), recovers on fetch error via Retry, and starts immediately with preloadedSteps", async () => {
    const deferred = createDeferred<ExpertScriptResponse>();
    vi.mocked(fetchExpertScript).mockReturnValueOnce(deferred.promise);

    const { unmount } = render(
      <ExpertTakeoverLayer
        scenarioId="pos_laju_fpx"
        helperTimeline={[]}
        onMumMessage={vi.fn()}
        onExit={vi.fn()}
        timing={FAST}
      />
    );

    const pill = screen.getByRole("status", { name: /expert in control/i });
    expect(pill.textContent).toMatch(/loading/i);
    expect(pill.textContent).not.toContain("—");
    expect(screen.getByTestId("takeover-loading-banner")).toBeTruthy();

    // Reject the first load -> error banner + Retry button shown
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await act(async () => {
        deferred.reject(new Error("timeout"));
      });
      await waitFor(() => {
        expect(screen.getByTestId("takeover-error-banner")).toBeTruthy();
      });

      // Retry succeeds
      vi.mocked(fetchExpertScript).mockResolvedValueOnce(SAMPLE_SCRIPT);
      fireEvent.click(screen.getByRole("button", { name: /retry/i }));

      await waitFor(() => {
        expect(pill.textContent).toMatch(/step 1\/2/i);
      });
      expect(screen.queryByTestId("takeover-loading-banner")).toBeNull();
      expect(screen.queryByTestId("takeover-error-banner")).toBeNull();
    } finally {
      errSpy.mockRestore();
    }
    unmount();

    // With preloadedSteps, starts immediately with 0 extra fetch calls
    vi.mocked(fetchExpertScript).mockClear();
    render(
      <ExpertTakeoverLayer
        scenarioId="pos_laju_fpx"
        helperTimeline={[]}
        preloadedSteps={SAMPLE_SCRIPT.steps}
        onMumMessage={vi.fn()}
        onExit={vi.fn()}
        timing={FAST}
      />
    );

    expect(screen.getByRole("status", { name: /expert in control/i }).textContent).toMatch(/step 1\/2/i);
    expect(fetchExpertScript).not.toHaveBeenCalled();
  });

  it("leaves the left navigation rail (w-16 / 64px) unblocked by the takeover input blocker", async () => {
    render(
      <ExpertTakeoverLayer
        scenarioId="pos_laju_fpx"
        helperTimeline={[]}
        preloadedSteps={SAMPLE_SCRIPT.steps}
        onMumMessage={vi.fn()}
        onExit={vi.fn()}
        timing={FAST}
      />
    );

    const blocker = screen.getByTestId("takeover-input-blocker");
    expect(blocker.className).toContain("left-16");
    expect(blocker.className).not.toContain("inset-0");
  });

  it("does not restart step 1 when parent re-renders on Mum message with an inline onExit callback", async () => {
    function StatefulParent() {
      const [mumReplies, setMumReplies] = useState<string[]>([]);
      const [exited, setExited] = useState(false);
      return (
        <div>
          <div data-testid="mum-count">{mumReplies.length}</div>
          <div data-testid="exited">{String(exited)}</div>
          <ExpertTakeoverLayer
            scenarioId="pos_laju_fpx"
            helperTimeline={[]}
            preloadedSteps={SAMPLE_SCRIPT.steps}
            onMumMessage={(text) => setMumReplies((prev) => [...prev, text])}
            onExit={() => setExited(true)}
            timing={FAST}
          />
        </div>
      );
    }

    render(<StatefulParent />);

    await waitFor(() => expect(speakCalls.some((c) => c.text === "Calm Mum down first.")).toBe(true));
    const step1ExpertCallsBefore = speakCalls.filter((c) => c.text === "Calm Mum down first.").length;
    expect(step1ExpertCallsBefore).toBe(1);

    // Finish expert step 1 speech -> Mum replies -> StatefulParent re-renders with new inline onExit
    await act(async () => {
      speakCalls[0].onEnd?.();
      await new Promise((r) => setTimeout(r, 30));
    });

    expect(screen.getByTestId("mum-count").textContent).toBe("1");
    expect(speakCalls.some((c) => c.text === "Okay boy, I am listening.")).toBe(true);
    // Must NOT restart step 1 expert speech!
    expect(speakCalls.filter((c) => c.text === "Calm Mum down first.").length).toBe(1);

    // Finish Mum's reply -> advances cleanly to step 2
    const mumCall = speakCalls.find((c) => c.text === "Okay boy, I am listening.")!;
    await act(async () => {
      mumCall.onEnd?.();
      await new Promise((r) => setTimeout(r, 40));
    });

    await waitFor(() => expect(speakCalls.some((c) => c.text === "Call 997 right away.")).toBe(true));
    expect(screen.getByRole("status", { name: /expert in control/i }).textContent).toMatch(/step 2\/2/i);
  });

  it("reuses the computed debrief evaluation after Watch the Expert -> Stop expert without re-fetching /api/debrief", async () => {
    function DebriefTakeoverFlow() {
      const [isDebriefOpen, setIsDebriefOpen] = useState(true);
      const [isTakeoverActive, setIsTakeoverActive] = useState(false);
      const [cachedDebrief, setCachedDebrief] = useState<DebriefEvaluationResponse | null>(null);
      const events = [
        { t_ms: 20000, actor: "helper" as const, type: "dial" as const, payload: { number: "997" } },
      ];

      return (
        <div>
          <DebriefModal
            isOpen={isDebriefOpen}
            onClose={() => setIsDebriefOpen(false)}
            onRestart={vi.fn()}
            onWatchExpert={() => {
              setIsDebriefOpen(false);
              setIsTakeoverActive(true);
            }}
            onDebriefLoaded={(data) => setCachedDebrief(data)}
            callDuration="00:45"
            scenarioId="pos_laju_fpx"
            phase="post_incident"
            initialLoss="RM 4,850.00"
            conversationHistory={[{ role: "user", content: "Call 997!" }]}
            eventLog={events}
            callId="call-123"
            preloadedDebrief={cachedDebrief}
          />
          {isTakeoverActive && (
            <ExpertTakeoverLayer
              scenarioId="pos_laju_fpx"
              helperTimeline={events}
              onMumMessage={vi.fn()}
              onExit={() => {
                setIsTakeoverActive(false);
                setIsDebriefOpen(true);
              }}
              timing={FAST}
            />
          )}
        </div>
      );
    }

    render(<DebriefTakeoverFlow />);

    // Initial debrief opens and fetches /api/debrief once
    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeTruthy();
    });
    expect(fetchDebriefEvaluation).toHaveBeenCalledTimes(1);

    // Click "Watch the expert"
    fireEvent.click(screen.getByRole("button", { name: /watch the expert/i }));
    await waitFor(() => {
      expect(screen.getByRole("status", { name: /expert in control/i })).toBeTruthy();
    });
    expect(fetchExpertScript).toHaveBeenCalledTimes(1);

    // Click "Stop expert" -> reopens Debrief WITHOUT calling /api/debrief again
    fireEvent.click(screen.getByRole("button", { name: /stop expert/i }));
    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeTruthy();
    });
    expect(screen.queryByText(/Reviewing your call/i)).toBeNull();
    expect(fetchDebriefEvaluation).toHaveBeenCalledTimes(1);
  });

  it("does not re-fetch /api/debrief when DebriefModal closes and reopens for the same call even without preloadedDebrief", async () => {
    const events = [
      { t_ms: 20000, actor: "helper" as const, type: "dial" as const, payload: { number: "997" } },
    ];
    const history = [{ role: "user" as const, content: "Call 997!" }];

    const { rerender } = render(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="00:45"
        scenarioId="pos_laju_fpx"
        conversationHistory={history}
        eventLog={events}
        callId="call-standalone"
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeTruthy();
    });
    expect(fetchDebriefEvaluation).toHaveBeenCalledTimes(1);

    rerender(
      <DebriefModal
        isOpen={false}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="00:45"
        scenarioId="pos_laju_fpx"
        conversationHistory={history}
        eventLog={events}
        callId="call-standalone"
      />
    );

    rerender(
      <DebriefModal
        isOpen={true}
        onClose={vi.fn()}
        onRestart={vi.fn()}
        callDuration="00:45"
        scenarioId="pos_laju_fpx"
        conversationHistory={history}
        eventLog={events}
        callId="call-standalone"
      />
    );

    await waitFor(() => {
      expect(screen.getByText(/Golden Path Milestones/i)).toBeTruthy();
    });
    expect(screen.queryByText(/Reviewing your call/i)).toBeNull();
    expect(fetchDebriefEvaluation).toHaveBeenCalledTimes(1);
  });
});
