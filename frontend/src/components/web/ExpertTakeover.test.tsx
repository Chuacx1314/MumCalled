// Ticket 39f6 (expert takeover). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import { useState } from "react";
import { ExpertDemoView } from "./ExpertDemoView";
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
const browserProps: any[] = [];
vi.mock("./MockBrowserModal", () => ({
  MockBrowserView: (props: any) => {
    browserProps.push(props);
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

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    fetchExpertScript: vi.fn(async () => ({
      steps: [
        { say: "Let me check that account.", tool: "semak_mule", spot: "semak-reports", caption: "12 scam reports", query: "8888", mum: "Aiyo, twelve reports?" },
        { say: "Now we call 997.", tool: null, spot: null, caption: "Call NSRC", mum: "Okay, I feel better now." },
      ],
    })),
  };
});

const FAST = { moveMs: 5, clickMs: 5, charMs: 1, zoomMs: 5, waitSpotMs: 300 };
const isExpert = (c: { options: any }) => c.options?.role === "expert";
const lastSpeak = () => speakCalls[speakCalls.length - 1];
async function endLine() {
  await act(async () => {
    lastSpeak().onEnd?.();
  });
}

function renderTakeover() {
  return render(<ExpertDemoView scenarioId="pos_laju_fpx" helperTimeline={[]} onClose={vi.fn()} takeover timing={FAST} />);
}

let rectSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  speakCalls.length = 0;
  submitted.length = 0;
  browserProps.length = 0;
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

async function pickUp() {
  renderTakeover();
  // Ringing first: nobody speaks until the ghost cursor accepts the call.
  expect(await screen.findByText(/incoming/i)).toBeTruthy();
  expect(speakCalls.length).toBe(0);
  await waitFor(() => expect(screen.getByText(/connected/i)).toBeTruthy());
  await waitFor(() => expect(speakCalls.length).toBe(1));
  expect(isExpert(speakCalls[0])).toBe(true); // expert greets Mum
  await endLine();
  await waitFor(() => expect(speakCalls.length).toBe(2));
  expect(isExpert(speakCalls[1])).toBe(false); // Mum answers in her own voice
  await endLine();
  await waitFor(() => expect(speakCalls.some((c) => c.text === "Let me check that account.")).toBe(true));
}

describe("ExpertDemoView takeover (39f6)", () => {
  it("rings, the expert picks up, greets Mum, Mum replies, then step 1 starts in the expert voice", async () => {
    await pickUp();
    expect(isExpert(lastSpeak())).toBe(true);
    expect(screen.getByRole("log", { name: /call messages/i })).toBeTruthy();
  });

  it("drives the real tool: types the step's query, submits, zooms and spotlights the result", async () => {
    await pickUp();
    await waitFor(() => expect(submitted).toEqual(["8888"]));
    await waitFor(() => expect(screen.getByText("12 scam reports")).toBeTruthy());
    const layer = screen.getByTestId("camera-layer");
    await waitFor(() => expect(layer.style.transform).not.toBe("translate(0px, 0px) scale(1)"));
    expect(screen.getByTestId("ghost-cursor")).toBeTruthy();
    // The expert's copy of the tools must not write into the player's log.
    expect(browserProps.every((p) => p.recordEvents === false)).toBe(true);
  });

  it("after the expert's line AND the actions finish, Mum reacts, then the next step plays", async () => {
    await pickUp();
    await waitFor(() => expect(submitted).toEqual(["8888"]));
    await waitFor(() => expect(screen.getByText("12 scam reports")).toBeTruthy());
    await endLine(); // expert step-1 line ends
    await waitFor(() => expect(lastSpeak().text).toBe("Aiyo, twelve reports?"));
    expect(isExpert(lastSpeak())).toBe(false);
    expect(within(screen.getByRole("log", { name: /call messages/i })).getByText("Aiyo, twelve reports?")).toBeTruthy();
    await endLine(); // Mum's line ends
    await waitFor(() => expect(lastSpeak().text).toBe("Now we call 997."));
  });

  it("pause stops the takeover: no Mum reaction and no next step while paused", async () => {
    await pickUp();
    const count = speakCalls.length;
    const pending = lastSpeak();
    fireEvent.click(screen.getByRole("button", { name: /^pause$/i }));
    await act(async () => {
      pending.onEnd?.();
      await new Promise((r) => setTimeout(r, 100));
    });
    expect(speakCalls.length).toBe(count);
  });

  it("without the takeover flag nothing rings (plain walkthrough unchanged)", async () => {
    render(<ExpertDemoView scenarioId="pos_laju_fpx" helperTimeline={[]} onClose={vi.fn()} />);
    await waitFor(() => expect(speakCalls[0]?.text).toBe("Let me check that account."));
    expect(screen.queryByText(/incoming/i)).toBeNull();
  });
});
