import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MissionHubModal } from "./MissionHubModal";
import type { ScenarioSummary } from "../../services/api";

const base = {
  category: "Malicious Script",
  difficulty: "Hard",
  initial_loss: "RM 4,500.00",
  victim_name: "Mum",
  preview_message: "Hello, did you see this?",
  subtitle: "Spoiler subtitle",
  news_source_citation: "Verified Case Archive: CCID",
};

const scenarios: ScenarioSummary[] = [
  { ...base, id: "pos_laju_fpx", title: "Pos Laju FPX Portal", title_en: "Pos Laju FPX Portal", phase: "post_incident" },
  { ...base, id: "pdrm_summons_zip", title: "PDRM Summons ZIP", title_en: "PDRM Summons ZIP", phase: "pre_incident" },
];

const renderHub = (phase: "pre" | "post") =>
  render(
    <MissionHubModal
      isOpen
      onClose={vi.fn()}
      scenarios={scenarios}
      activeScenarioId={phase === "post" ? "pos_laju_fpx" : "pdrm_summons_zip"}
      onConfirmLaunch={vi.fn()}
      onStartRandom={vi.fn()}
      onGenerateScenario={vi.fn()}
      isGenerating={false}
      cooldownLeft={0}
    />
  );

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

describe("MissionHubModal picker cards (F01-P2)", () => {
  it("shows neutral call title and situation label on the post-incident card", () => {
    const { container } = renderHub("post");
    expect(screen.getByText("Call 1 of 1")).toBeTruthy();
    expect(screen.getByText("Mum already paid")).toBeTruthy();
    const cardTitles = Array.from(container.querySelectorAll("h3")).map((h) => h.textContent);
    expect(cardTitles).toEqual(["Call 1 of 1"]);
  });

  it("shows the not-opened-yet label on the pre-incident card", () => {
    renderHub("pre");
    expect(screen.getByText("Call 1 of 1")).toBeTruthy();
    expect(screen.getByText("Mum has not opened it yet")).toBeTruthy();
  });

  it("never shows category, difficulty, or reported loss on cards", () => {
    const { container } = renderHub("post");
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/Malicious|Phishing|Dropper|Hard|Normal|Reported Loss|RM 4,500/);
    expect(text).not.toContain("Hello, did you see this?");
  });

  it("never shows the news source citation on cards", () => {
    const { container } = renderHub("post");
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/Verified Case Archive|CCID/);
  });

  it("marks the clicked card as the checked radio, without the scenario title", () => {
    const { container } = renderHub("post");
    fireEvent.click(screen.getByText("Call 1 of 1"));
    expect(screen.getByRole("radio", { name: /Call 1 of 1/ }).getAttribute("aria-checked")).toBe("true");
    const text = container.textContent ?? "";
    expect(text).not.toContain("Pos Laju FPX Portal");
    expect(text).not.toContain("PDRM Summons ZIP");
  });
});

describe("MissionHubModal controls (HUB-02, HUB-03, HUB-05)", () => {
  it("labels the close button for screen readers", () => {
    renderHub("post");
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
  });

  it("marks the selected phase tab with aria-pressed", () => {
    renderHub("post");
    expect(screen.getByRole("button", { name: /Post-Incident/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: /Pre-Incident/ }).getAttribute("aria-pressed")).toBe("false");
  });

  it("disables Random while a live crawl is running", () => {
    render(
      <MissionHubModal
        isOpen
        onClose={vi.fn()}
        scenarios={scenarios}
        activeScenarioId="pos_laju_fpx"
        onConfirmLaunch={vi.fn()}
        onStartRandom={vi.fn()}
        onGenerateScenario={vi.fn()}
        isGenerating={true}
        cooldownLeft={0}
      />
    );
    expect((screen.getByRole("button", { name: /Random/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("disables Start call while a live crawl is running", () => {
    render(
      <MissionHubModal
        isOpen
        onClose={vi.fn()}
        scenarios={scenarios}
        activeScenarioId="pos_laju_fpx"
        onConfirmLaunch={vi.fn()}
        onStartRandom={vi.fn()}
        onGenerateScenario={vi.fn()}
        isGenerating={true}
        cooldownLeft={0}
      />
    );
    expect((screen.getByRole("button", { name: "Start call" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("selects a card from the keyboard with Enter", () => {
    const twoPost: ScenarioSummary[] = [
      { ...base, id: "pos_laju_fpx", title: "Pos Laju FPX Portal", title_en: "Pos Laju FPX Portal", phase: "post_incident" },
      { ...base, id: "pos_laju_two", title: "Pos Laju Two", title_en: "Pos Laju Two", phase: "post_incident" },
    ];
    const { container } = render(
      <MissionHubModal
        isOpen
        onClose={vi.fn()}
        scenarios={twoPost}
        activeScenarioId="pos_laju_fpx"
        onConfirmLaunch={vi.fn()}
        onStartRandom={vi.fn()}
        onGenerateScenario={vi.fn()}
        isGenerating={false}
        cooldownLeft={0}
      />
    );
    const cardTitles = Array.from(container.querySelectorAll("h3")).map((h) => h.textContent);
    expect(cardTitles).toEqual(["Call 1 of 2", "Call 2 of 2"]);
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => r.getAttribute("aria-checked"))).toEqual(["true", "false"]);
    fireEvent.keyDown(radios[1], { key: "Enter" });
    expect(radios.map((r) => r.getAttribute("aria-checked"))).toEqual(["false", "true"]);
  });
});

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
