import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { App } from "./App";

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
