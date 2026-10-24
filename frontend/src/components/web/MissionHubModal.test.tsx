import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MissionHubModal } from "./MissionHubModal";

const renderModal = () =>
  render(
    <MissionHubModal
      isOpen={true}
      onClose={vi.fn()}
      scenarios={[]}
      activeScenarioId="pos_laju_fpx"
      onConfirmLaunch={vi.fn()}
      onStartRandom={vi.fn()}
      onGenerateScenario={vi.fn()}
      isGenerating={false}
      cooldownLeft={0}
    />
  );

describe("MissionHubModal phase description (F01-P1)", () => {
  it("shows a neutral fact, not advice, in the Pre-Incident phase", () => {
    const { container } = renderModal();
    expect(container.textContent).toContain("Mum has not paid yet");
    expect(container.textContent).not.toMatch(/guide her|verify|kill switch|997/i);
  });

  it("shows a neutral fact, not advice, after switching to Post-Incident", () => {
    const { container } = renderModal();
    fireEvent.click(screen.getByText("Post-Incident"));
    expect(container.textContent).toContain("Mum has already paid");
    expect(container.textContent).not.toMatch(/kill switch|nsrc|997/i);
  });
});
