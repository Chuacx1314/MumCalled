import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import { ExpertDemoView } from "./ExpertDemoView";
import { askDebriefQuestion } from "../../services/api";
import { audioManager } from "../../utils/audioEffects";
import { FakeRecognition, sayToRecognizer } from "../../test/fakeSpeechRecognition";

const speakCalls: { text: string; options: any; onEnd?: () => void }[] = [];

vi.mock("../../utils/audioEffects", () => ({
  audioManager: {
    speak: vi.fn((text: string, options: any, _onStart?: () => void, onEnd?: () => void) => {
      speakCalls.push({ text, options, onEnd });
    }),
    stopSpeaking: vi.fn(),
  },
}));

vi.mock("./MockBrowserModal", () => ({ MockBrowserView: () => <div /> }));

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    fetchExpertScript: vi.fn(async () => ({
      steps: [
        { say: "Step one.", tool: null, spot: null, caption: "One" },
        { say: "Step two.", tool: null, spot: null, caption: "Two" },
      ],
    })),
    askDebriefQuestion: vi.fn(),
  };
});

async function startView() {
  render(<ExpertDemoView scenarioId="s1" helperTimeline={[]} onClose={vi.fn()} />);
  await waitFor(() => expect(speakCalls.length).toBe(1));
  await waitFor(() => expect(FakeRecognition.last).not.toBeNull());
}

function reset() {
  speakCalls.length = 0;
  FakeRecognition.last = null;
  FakeRecognition.count = 0;
  vi.mocked(audioManager.speak).mockClear();
  vi.mocked(audioManager.stopSpeaking).mockClear();
  vi.mocked(askDebriefQuestion).mockReset();
  (window as any).SpeechRecognition = FakeRecognition;
}

function deferred() {
  let resolve!: (v: any) => void;
  const promise = new Promise<any>((r) => (resolve = r));
  return { promise, resolve };
}

describe("Late answers are dropped (34a)", () => {
  beforeEach(reset);
  afterEach(() => delete (window as any).SpeechRecognition);

  it("an answer arriving after Play is not spoken and does not pause", async () => {
    const d = deferred();
    vi.mocked(askDebriefQuestion).mockReturnValueOnce(d.promise);
    await startView();
    sayToRecognizer("why this step?");
    await waitFor(() => expect(askDebriefQuestion).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByRole("button", { name: /^play$/i }));
    await waitFor(() => expect(screen.getByRole("button", { name: /^pause$/i })).toBeTruthy());
    const stopsBefore = vi.mocked(audioManager.stopSpeaking).mock.calls.length;
    await act(async () => d.resolve({ scenario_id: "s1", question: "q", answer: "Late answer." }));
    await new Promise((r) => setTimeout(r, 20));
    expect(speakCalls.some((c) => c.text === "Late answer.")).toBe(false);
    expect(vi.mocked(audioManager.stopSpeaking).mock.calls.length).toBe(stopsBefore);
    expect(screen.getByRole("button", { name: /^pause$/i })).toBeTruthy();
  });

  it("with two questions in flight only the latest answer is spoken", async () => {
    const d1 = deferred();
    const d2 = deferred();
    vi.mocked(askDebriefQuestion).mockReturnValueOnce(d1.promise).mockReturnValueOnce(d2.promise);
    await startView();
    sayToRecognizer("first question here");
    await waitFor(() => expect(askDebriefQuestion).toHaveBeenCalledTimes(1));
    sayToRecognizer("second question here");
    await waitFor(() => expect(askDebriefQuestion).toHaveBeenCalledTimes(2));
    await act(async () => d2.resolve({ scenario_id: "s1", question: "q2", answer: "Answer two." }));
    await act(async () => d1.resolve({ scenario_id: "s1", question: "q1", answer: "Answer one." }));
    await waitFor(() => expect(speakCalls.some((c) => c.text === "Answer two.")).toBe(true));
    await new Promise((r) => setTimeout(r, 20));
    expect(speakCalls.some((c) => c.text === "Answer one.")).toBe(false);
  });
});
