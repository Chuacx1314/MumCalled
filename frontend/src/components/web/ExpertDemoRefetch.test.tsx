import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, waitFor } from "@testing-library/react";
import { ExpertDemoView } from "./ExpertDemoView";
import { fetchExpertScript } from "../../services/api";

const speakCalls: { text: string; onEnd?: () => void }[] = [];

vi.mock("../../utils/audioEffects", () => ({
  audioManager: {
    speak: vi.fn((text: string, _o: any, _s?: () => void, onEnd?: () => void) => {
      speakCalls.push({ text, onEnd });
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
  };
});

describe("Expert view fetches the script once (33)", () => {
  beforeEach(() => {
    speakCalls.length = 0;
    vi.mocked(fetchExpertScript).mockClear();
  });

  it("does not refetch in a loop when helperTimeline is omitted", async () => {
    render(<ExpertDemoView scenarioId="s1" onClose={vi.fn()} {...({} as any)} />);
    await waitFor(() => expect(speakCalls.length).toBe(1));
    await new Promise((r) => setTimeout(r, 50));
    expect(fetchExpertScript).toHaveBeenCalledTimes(1);
  });

  it("re-render with a new timeline array keeps the current step and does not refetch", async () => {
    const { rerender } = render(<ExpertDemoView scenarioId="s1" helperTimeline={[]} onClose={vi.fn()} />);
    await waitFor(() => expect(speakCalls.length).toBe(1));
    speakCalls[0].onEnd?.();
    await waitFor(() => expect(speakCalls.some((c) => c.text === "Step two.")).toBe(true));
    rerender(<ExpertDemoView scenarioId="s1" helperTimeline={[]} onClose={vi.fn()} />);
    await new Promise((r) => setTimeout(r, 50));
    expect(fetchExpertScript).toHaveBeenCalledTimes(1);
    expect(speakCalls[speakCalls.length - 1].text).toBe("Step two.");
  });

  it("refetches when the scenario changes", async () => {
    const { rerender } = render(<ExpertDemoView scenarioId="s1" helperTimeline={[]} onClose={vi.fn()} />);
    await waitFor(() => expect(fetchExpertScript).toHaveBeenCalledTimes(1));
    rerender(<ExpertDemoView scenarioId="s2" helperTimeline={[]} onClose={vi.fn()} />);
    await waitFor(() => expect(fetchExpertScript).toHaveBeenCalledTimes(2));
    expect(vi.mocked(fetchExpertScript).mock.calls[1][0]).toBe("s2");
  });
});
