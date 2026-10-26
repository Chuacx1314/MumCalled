// Ticket expert-takeover/01 (in-place takeover UI). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { useState } from "react";
import { ExpertTakeoverLayer } from "./ExpertTakeoverLayer";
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

const submitted: string[] = [];
vi.mock("./MockBrowserModal", () => ({
  MockBrowserView: () => {
    const [v, setV] = useState("");
    const [shown, setShown] = useState(false);
    return (
      <form
        data-testid="mock-browser"
        onSubmit={(e) => {
          e.preventDefault();
          submitted.push(v);
          setShown(true);
        }}
      >
        <input data-spot="semak-input" value={v} onChange={(e) => setV(e.target.value)} />
        <button type="submit" data-spot="semak-submit">Check</button>
        {shown && <div data-spot="semak-reports">12 reports</div>}
      </form>
    );
  },
}));

const EXPERT_1 = "Let me check that account.";
const EXPERT_2 = "Now we call 997.";
vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    fetchExpertScript: vi.fn(async () => ({
      steps: [
        { say: EXPERT_1, tool: "semak_mule", spot: "semak-reports", caption: "12 scam reports", query: "8888", mum: "Aiyo, twelve reports?" },
        { say: EXPERT_2, tool: null, spot: null, caption: "Call NSRC", mum: "Okay, I feel better now." },
      ],
    })),
  };
});

const FAST = { moveMs: 5, clickMs: 5, charMs: 1, zoomMs: 5, waitSpotMs: 300, wordMs: 1, advanceMs: 10 };

function renderLayer(over: Partial<Record<string, any>> = {}) {
  const onMumMessage = vi.fn();
  const onExit = vi.fn();
  render(
    <ExpertTakeoverLayer
      scenarioId="pos_laju_fpx"
      helperTimeline={[]}
      onMumMessage={onMumMessage}
      onExit={onExit}
      timing={FAST}
      {...over}
    />
  );
  return { onMumMessage, onExit };
}

// End every pending speech line (expert and Mum) until `pred` holds.
async function speakUntil(pred: () => boolean, max = 30) {
  for (let i = 0; i < max && !pred(); i++) {
    await act(async () => {
      const pending = speakCalls.filter((c) => c.onEnd && !(c as any).ended);
      pending.forEach((c) => {
        (c as any).ended = true;
        c.onEnd?.();
      });
      await new Promise((r) => setTimeout(r, 30));
    });
  }
}

let rectSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  speakCalls.length = 0;
  submitted.length = 0;
  vi.mocked(audioManager.speak).mockClear();
  rectSpy = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const b = (l: number, t: number, w: number, h: number) =>
      ({ left: l, top: t, width: w, height: h, x: l, y: t, right: l + w, bottom: t + h, toJSON() {} }) as DOMRect;
    const spot = this.getAttribute("data-spot");
    if (spot === "semak-reports") return b(300, 400, 200, 50);
    if (spot) return b(300, 250, 120, 40);
    return b(0, 0, 1000, 800);
  });
});
afterEach(() => rectSpy.mockRestore());

describe("ExpertTakeoverLayer (expert-takeover/01)", () => {
  it("shows the blue edge glow, the input blocker and the 'Expert in control' pill", async () => {
    renderLayer();
    expect(screen.getByTestId("takeover-glow")).toBeTruthy();
    expect(screen.getByTestId("takeover-input-blocker")).toBeTruthy();
    const pill = screen.getByRole("status", { name: /expert in control/i });
    expect(pill.textContent).toMatch(/expert in control/i);
    await waitFor(() => expect(pill.textContent).toMatch(/step 1\/2/i));
  });

  it("pill controls use SVG icons, not emoji glyphs (emoji render as empty boxes on Windows)", async () => {
    renderLayer();
    for (const name of [/previous step/i, /^pause$/i, /next step/i, /stop expert/i]) {
      const btn = screen.getByRole("button", { name });
      expect(btn.querySelector("svg")).toBeTruthy();
      expect(btn.textContent?.trim()).toBe("");
    }
  });

  it("has no step list or helper timeline panels", async () => {
    renderLayer();
    await waitFor(() => expect(screen.getByRole("status", { name: /expert in control/i }).textContent).toMatch(/step 1\/2/i));
    expect(screen.queryByTestId("expert-steps")).toBeNull();
    expect(screen.queryByTestId("helper-timeline")).toBeNull();
  });

  it("streams the expert's line as a caption and never sends it as a chat message", async () => {
    const { onMumMessage } = renderLayer();
    await waitFor(() => expect(screen.getByTestId("expert-caption").textContent).toBe(EXPERT_1));
    await speakUntil(() => onMumMessage.mock.calls.length >= 2);
    const sent = onMumMessage.mock.calls.map((c) => c[0]);
    expect(sent).toContain("Aiyo, twelve reports?");
    expect(sent).toContain("Okay, I feel better now.");
    expect(sent).not.toContain(EXPERT_1);
    expect(sent).not.toContain(EXPERT_2);
  });

  it("shows only the current line: the caption is replaced, not appended, when the next step starts", async () => {
    renderLayer();
    await waitFor(() => expect(screen.getByTestId("expert-caption").textContent).toBe(EXPERT_1));
    await speakUntil(() => screen.queryByTestId("expert-caption")?.textContent === EXPERT_2);
    expect(screen.getByTestId("expert-caption").textContent).toBe(EXPERT_2);
    expect(screen.queryByText(EXPERT_1)).toBeNull();
  });

  it("drives the real tool on a tool step: types the query and submits it", async () => {
    renderLayer();
    await waitFor(() => expect(submitted).toEqual(["8888"]));
    expect(screen.getByTestId("ghost-cursor")).toBeTruthy();
  });

  it("next skips to step 2, previous goes back to step 1", async () => {
    renderLayer();
    const pill = () => screen.getByRole("status", { name: /expert in control/i });
    await waitFor(() => expect(pill().textContent).toMatch(/step 1\/2/i));
    fireEvent.click(screen.getByRole("button", { name: /next step/i }));
    await waitFor(() => expect(pill().textContent).toMatch(/step 2\/2/i));
    fireEvent.click(screen.getByRole("button", { name: /previous step/i }));
    await waitFor(() => expect(pill().textContent).toMatch(/step 1\/2/i));
  });

  it("pause holds the replay: no Mum reaction and no next step while paused", async () => {
    const { onMumMessage } = renderLayer();
    await waitFor(() => expect(speakCalls.some((c) => c.text === EXPERT_1)).toBe(true));
    fireEvent.click(screen.getByRole("button", { name: /^pause$/i }));
    const count = speakCalls.length;
    await speakUntil(() => false, 5);
    expect(onMumMessage).not.toHaveBeenCalled();
    expect(speakCalls.length).toBe(count);
  });

  it("stop ends the takeover immediately", async () => {
    const { onExit } = renderLayer();
    fireEvent.click(screen.getByRole("button", { name: /stop expert/i }));
    expect(onExit).toHaveBeenCalledTimes(1);
    expect(audioManager.stopSpeaking).toHaveBeenCalled();
  });

  it("exits by itself after the last step finishes", async () => {
    const { onExit } = renderLayer();
    await speakUntil(() => onExit.mock.calls.length > 0);
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});
