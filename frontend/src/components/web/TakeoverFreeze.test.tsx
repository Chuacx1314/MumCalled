// Ticket 42a (freeze on interrupt). Written by the orchestrator; builders must not edit this file.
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

describe("takeover freezes while paused / asking (42a)", () => {
  it("the call timer stops while paused and runs again after resume", async () => {
    await pickUp();
    fireEvent.click(screen.getByRole("button", { name: /^pause$/i }));
    const frozen = screen.getByText(/connected/i).textContent;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 2200));
    });
    expect(screen.getByText(/connected/i).textContent).toBe(frozen);
  }, 10000);

  it("Mum is cut off when you interrupt, and says her WHOLE line again after resume", async () => {
    await pickUp();
    await waitFor(() => expect(submitted).toEqual(["8888"]));
    await waitFor(() => expect(screen.getByText("12 scam reports")).toBeTruthy());
    await endLine();
    await waitFor(() => expect(lastSpeak().text).toBe("Aiyo, twelve reports?"));
    const stops = vi.mocked(audioManager.stopSpeaking).mock.calls.length;
    fireEvent.click(screen.getByRole("button", { name: /^pause$/i }));
    expect(vi.mocked(audioManager.stopSpeaking).mock.calls.length).toBeGreaterThan(stops);
    fireEvent.click(screen.getByRole("button", { name: /^play$/i }));
    // Replays the step: expert line first, then Mum's full line once the actions finish again.
    await waitFor(() => expect(lastSpeak().text).toBe("Let me check that account."));
    await waitFor(() => expect(submitted.length).toBe(2));
    await waitFor(() => expect(screen.getAllByText("12 scam reports").length).toBeGreaterThan(0));
    await endLine();
    await waitFor(() => expect(lastSpeak().text).toBe("Aiyo, twelve reports?"));
  }, 10000);

  it("the ghost cursor does not keep acting while paused", async () => {
    await pickUp();
    fireEvent.click(screen.getByRole("button", { name: /^pause$/i }));
    const before = submitted.length;
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });
    expect(submitted.length).toBe(before);
  });
});
