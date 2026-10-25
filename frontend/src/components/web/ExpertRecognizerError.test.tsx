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

describe("Recognizer restart rules (34c)", () => {
  beforeEach(reset);
  afterEach(() => delete (window as any).SpeechRecognition);

  it("stops restarting after the mic is denied", async () => {
    await startView();
    const rec = FakeRecognition.last!;
    expect(rec.start).toHaveBeenCalledTimes(1);
    act(() => {
      rec.onerror?.({ error: "not-allowed" });
      rec.onend?.();
    });
    await new Promise((r) => setTimeout(r, 700));
    expect(rec.start).toHaveBeenCalledTimes(1);
  });

  it("also stops after service-not-allowed", async () => {
    await startView();
    const rec = FakeRecognition.last!;
    act(() => {
      rec.onerror?.({ error: "service-not-allowed" });
      rec.onend?.();
    });
    await new Promise((r) => setTimeout(r, 700));
    expect(rec.start).toHaveBeenCalledTimes(1);
  });

  it("restarts after a normal end, but not in the same tick", async () => {
    await startView();
    const rec = FakeRecognition.last!;
    act(() => rec.onend?.());
    expect(rec.start).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(rec.start).toHaveBeenCalledTimes(2), { timeout: 1000 });
  });
});
