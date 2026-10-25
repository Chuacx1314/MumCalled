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

describe("The expert does not interrupt itself (34b)", () => {
  beforeEach(reset);
  afterEach(() => delete (window as any).SpeechRecognition);

  function interim(text: string) {
    const result: any = [{ transcript: text }];
    result.isFinal = false;
    act(() => FakeRecognition.last!.onresult?.({ resultIndex: 0, results: [result] }));
  }

  it("bare speechstart (e.g. its own voice) does not stop the expert", async () => {
    await startView();
    const stops = vi.mocked(audioManager.stopSpeaking).mock.calls.length;
    act(() => FakeRecognition.last!.onspeechstart?.());
    expect(vi.mocked(audioManager.stopSpeaking).mock.calls.length).toBe(stops);
    speakCalls[0].onEnd?.();
    await waitFor(() => expect(speakCalls.some((c) => c.text === "Step two.")).toBe(true));
  });

  it("a one-word interim result does not interrupt", async () => {
    await startView();
    const stops = vi.mocked(audioManager.stopSpeaking).mock.calls.length;
    interim("um");
    expect(vi.mocked(audioManager.stopSpeaking).mock.calls.length).toBe(stops);
    expect(screen.getByRole("button", { name: /^pause$/i })).toBeTruthy();
  });

  it("an interim result with real words interrupts", async () => {
    await startView();
    const stops = vi.mocked(audioManager.stopSpeaking).mock.calls.length;
    interim("wait why");
    expect(vi.mocked(audioManager.stopSpeaking).mock.calls.length).toBeGreaterThan(stops);
    expect(screen.getByRole("button", { name: /^play$/i })).toBeTruthy();
  });
});
