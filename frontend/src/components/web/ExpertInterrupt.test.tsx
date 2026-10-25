import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { ExpertDemoView } from "./ExpertDemoView";
import { askDebriefQuestion } from "../../services/api";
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

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    fetchExpertScript: vi.fn(async () => ({
      steps: [
        { say: "First, check the account on Semak Mule.", tool: null, spot: null, caption: "Check" },
        { say: "Then call 997.", tool: null, spot: null, caption: "Call NSRC" },
      ],
    })),
    askDebriefQuestion: vi.fn(async (scenarioId: string, question: string) => ({
      scenario_id: scenarioId,
      question,
      answer: "Because Semak Mule shows police reports on that account.",
    })),
  };
});

// Fake browser speech recognizer; the test plays the helper's voice through it.
class FakeRecognition {
  static last: FakeRecognition | null = null;
  continuous = false;
  interimResults = false;
  lang = "";
  onresult: ((e: any) => void) | null = null;
  onspeechstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: any) => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    FakeRecognition.last = this;
  }
}

function say(text: string, isFinal = true) {
  const rec = FakeRecognition.last!;
  const result: any = [{ transcript: text }];
  result.isFinal = isFinal;
  act(() => {
    rec.onspeechstart?.();
    rec.onresult?.({ resultIndex: 0, results: [result] });
  });
}

async function startView() {
  render(<ExpertDemoView scenarioId="scam_1" helperTimeline={[]} onClose={vi.fn()} />);
  await waitFor(() => expect(speakCalls.length).toBe(1));
  await waitFor(() => expect(FakeRecognition.last).not.toBeNull());
}

describe("Interrupt the expert by voice (13e)", () => {
  beforeEach(() => {
    speakCalls.length = 0;
    FakeRecognition.last = null;
    vi.mocked(audioManager.speak).mockClear();
    vi.mocked(audioManager.stopSpeaking).mockClear();
    vi.mocked(askDebriefQuestion).mockClear();
    (window as any).SpeechRecognition = FakeRecognition;
  });
  afterEach(() => {
    delete (window as any).SpeechRecognition;
  });

  it("starts listening while the expert plays", async () => {
    await startView();
    expect(FakeRecognition.last!.start).toHaveBeenCalled();
  });

  it("helper speech stops the expert and the line ending no longer advances", async () => {
    await startView();
    act(() => { const r: any = [{ transcript: "wait a second" }]; r.isFinal = false; FakeRecognition.last!.onresult?.({ resultIndex: 0, results: [r] }); });
    expect(audioManager.stopSpeaking).toHaveBeenCalled();
    speakCalls[0].onEnd?.();
    await new Promise((r) => setTimeout(r, 20));
    expect(speakCalls.some((c) => c.text === "Then call 997.")).toBe(false);
  });

  it("sends the question with the current step as context and speaks the answer in the expert voice", async () => {
    await startView();
    say("why check that first?");
    await waitFor(() => expect(askDebriefQuestion).toHaveBeenCalledTimes(1));
    const [scenarioId, question] = vi.mocked(askDebriefQuestion).mock.calls[0];
    expect(scenarioId).toBe("scam_1");
    expect(question).toContain("why check that first?");
    expect(question).toContain("First, check the account on Semak Mule.");
    await waitFor(() =>
      expect(speakCalls.some((c) => c.text === "Because Semak Mule shows police reports on that account.")).toBe(true)
    );
    const answerCall = speakCalls.find((c) => c.text.startsWith("Because"))!;
    expect(answerCall.options?.role).toBe("expert");
  });

  it("is paused after the answer, and ▶ resumes the current step", async () => {
    await startView();
    say("why check that first?");
    await waitFor(() => expect(speakCalls.some((c) => c.text.startsWith("Because"))).toBe(true));
    act(() => speakCalls.find((c) => c.text.startsWith("Because"))!.onEnd?.());
    const play = await screen.findByRole("button", { name: /^play$/i });
    const before = speakCalls.length;
    fireEvent.click(play);
    await waitFor(() => expect(speakCalls.length).toBeGreaterThan(before));
    expect(speakCalls[speakCalls.length - 1].text).toBe("First, check the account on Semak Mule.");
  });

  it("saying 'continue' after the answer resumes without asking a question", async () => {
    await startView();
    say("why check that first?");
    await waitFor(() => expect(speakCalls.some((c) => c.text.startsWith("Because"))).toBe(true));
    act(() => speakCalls.find((c) => c.text.startsWith("Because"))!.onEnd?.());
    await screen.findByRole("button", { name: /^play$/i });
    const before = speakCalls.length;
    say("okay continue");
    await waitFor(() => expect(speakCalls.length).toBeGreaterThan(before));
    expect(speakCalls[speakCalls.length - 1].text).toBe("First, check the account on Semak Mule.");
    expect(askDebriefQuestion).toHaveBeenCalledTimes(1);
  });

  it("works without speech recognition support (no crash, controls still there)", async () => {
    delete (window as any).SpeechRecognition;
    render(<ExpertDemoView scenarioId="scam_1" helperTimeline={[]} onClose={vi.fn()} />);
    await waitFor(() => expect(speakCalls.length).toBe(1));
    expect(screen.getByRole("button", { name: /^pause$/i })).toBeTruthy();
  });
});
