import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { App } from "./App";
import { fetchRandomScenario, generateScamScenario } from "./services/api";

vi.mock("./services/api", () => ({
  fetchScenarios: vi.fn(async () => []),
  fetchScenarioDetail: vi.fn(async () => null),
  fetchRandomScenario: vi.fn(async () => null),
  generateScamScenario: vi.fn(async () => null),
  sendChatTurn: vi.fn(async () => null),
  startCall: vi.fn(async () => null),
  sendCallMessage: vi.fn(async () => null),
}));

vi.mock("./utils/audioEffects", () => ({
  audioManager: new Proxy({}, { get: () => () => {} }),
}));

// Open the debug panel the way a user does: five quick clicks on the avatar
const openDebugPanel = () => {
  const avatar = screen.getByRole("button", { name: "You • Online" });
  for (let i = 0; i < 5; i++) fireEvent.click(avatar);
};

const chatsRailButton = () => screen.getByRole("button", { name: "Chats" });

describe("App unread count (polish r1 app-a)", () => {
  it("shows no unread count on a fresh load", () => {
    render(<App />);

    // Sidebar chip reads "Unread" with no number, and the rail badge is absent
    expect(screen.getByRole("button", { name: "Unread" })).toBeTruthy();
    expect(within(chatsRailButton()).queryByText(/^\d+$/)).toBeNull();
  });

  it("counts a Mum message that arrives while the chat is off screen, then clears it when the chat opens", () => {
    render(<App />);

    // The Mission Briefing Hub opens on load, so the Mum chat is not on screen
    openDebugPanel();
    fireEvent.click(screen.getByText("Inject Mum Message"));

    expect(within(chatsRailButton()).getByText("1")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Unread 1" })).toBeTruthy();

    // Opening the chats tab puts the Mum chat on screen, so the count clears
    fireEvent.click(chatsRailButton());

    expect(within(chatsRailButton()).queryByText(/^\d+$/)).toBeNull();
    expect(screen.getByRole("button", { name: "Unread" })).toBeTruthy();
  });
});

describe("App NSRC freeze banner (polish r1 app-a)", () => {
  it("shows no invented reference ID when no freeze order exists", () => {
    render(<App />);

    openDebugPanel();
    fireEvent.click(screen.getByText("Mum Callback Banner"));

    expect(screen.getByText("997 Inter-Bank Freeze Order Dispatched!")).toBeTruthy();
    expect(screen.queryByText("NSRC-2026-997812")).toBeNull();
  });
});

describe("App mission hub and call flow (polish r1 app-b)", () => {
  it("a debug ringing trigger closes the Mission Briefing Hub", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: "Random" })).toBeTruthy();

    openDebugPanel();
    fireEvent.click(screen.getByText("Incoming Ringing"));

    expect(screen.queryByRole("button", { name: "Random" })).toBeNull();
  });

  it("a second Random click while the first fetch is pending does not fetch again", () => {
    vi.mocked(fetchRandomScenario).mockClear();
    vi.mocked(fetchRandomScenario).mockImplementationOnce(() => new Promise(() => {}));
    render(<App />);

    const random = screen.getByRole("button", { name: "Random" });
    fireEvent.click(random);
    fireEvent.click(random);

    expect(fetchRandomScenario).toHaveBeenCalledTimes(1);
  });

  it("a failed scenario generation shows fixed copy and starts the cooldown", async () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(generateScamScenario).mockClear();
    vi.mocked(generateScamScenario).mockRejectedValueOnce(new Error("backend 500 detail"));
    render(<App />);

    fireEvent.click(screen.getByTitle(/Autonomously crawl/));

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith("Scenario could not be created."));
    expect(alertSpy).not.toHaveBeenCalledWith("backend 500 detail");
    expect(errorSpy).toHaveBeenCalled();
    expect(screen.getByTitle(/Autonomously crawl/).hasAttribute("disabled")).toBe(true);

    fireEvent.click(screen.getByTitle(/Autonomously crawl/));
    expect(generateScamScenario).toHaveBeenCalledTimes(1);

    alertSpy.mockRestore();
    errorSpy.mockRestore();
  });
});
