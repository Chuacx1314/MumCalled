import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { Sidebar, type Conversation } from "./Sidebar";

const conversations: Conversation[] = [
  {
    id: "mum",
    name: "Mum",
    avatarIcon: null,
    phone: "+60 12-345 6789",
    lastMessage: "Call me when you are free",
    time: "09:12",
    unreadCount: 1,
    lastSender: "mum",
  },
];

const renderSidebar = () =>
  render(
    <Sidebar
      conversations={conversations}
      activeId="mum"
      onSelect={vi.fn()}
      onStartCall={vi.fn()}
      onOpenSettings={vi.fn()}
    />
  );

describe("Sidebar header and search labels (SID-01..04)", () => {
  it("names the header buttons by their action", () => {
    renderSidebar();
    expect(screen.getByRole("button", { name: "Start call" }).getAttribute("title")).toBe("Start call");
    expect(screen.getByRole("button", { name: "Chat settings" }).getAttribute("title")).toBe("Chat settings");
  });

  it("uses the short placeholder and an accessible name for the search field", () => {
    renderSidebar();
    const input = screen.getByRole("textbox", { name: "Search chats" });
    expect(input.getAttribute("placeholder")).toBe("Search");
  });

  it("clears the search with Escape", () => {
    renderSidebar();
    const input = screen.getByRole("textbox", { name: "Search chats" }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "zzqx" } });
    expect(screen.getByText("No chats match")).toBeTruthy();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(input.value).toBe("");
    expect(screen.getByText("Call me when you are free")).toBeTruthy();
  });

  it("gives the clear button an accessible name", () => {
    renderSidebar();
    fireEvent.change(screen.getByRole("textbox", { name: "Search chats" }), {
      target: { value: "Mum" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect((screen.getByRole("textbox", { name: "Search chats" }) as HTMLInputElement).value).toBe("");
  });
});

describe("Sidebar filter chips (SID-05..06)", () => {
  it("marks the selected chip as pressed", () => {
    renderSidebar();
    expect(screen.getByRole("button", { name: "All" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: /Unread/ }));
    expect(screen.getByRole("button", { name: /Unread/ }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "All" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("shows the number of unread chats on the Unread chip", () => {
    renderSidebar();
    expect(screen.getByRole("button", { name: "Unread 1" })).toBeTruthy();
  });

  it("the All chip clears the search text", () => {
    renderSidebar();
    const input = screen.getByRole("textbox", { name: "Search chats" }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: "zzqx" } });
    fireEvent.click(screen.getByRole("button", { name: "All" }));
    expect(input.value).toBe("");
    expect(screen.getByText("Call me when you are free")).toBeTruthy();
  });

  it("explains an empty Unread filter without a search", () => {
    render(
      <Sidebar
        conversations={[{ ...conversations[0], unreadCount: 0 }]}
        activeId="mum"
        onSelect={vi.fn()}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Unread" }));
    expect(screen.getByText("No unread chats")).toBeTruthy();
  });

  it("strips leaked audio and tool-directive tags from Mum preview messages", () => {
    render(
      <Sidebar
        conversations={[
          {
            ...conversations[0],
            lastMessage: "[set_mood: panicked] [gasps] Ah boy! Help mummy! Ref [A1234]",
            lastSender: "mum",
          },
        ]}
        activeId="mum"
        onSelect={vi.fn()}
      />
    );
    expect(screen.getByText("Ah boy! Help mummy! Ref [A1234]")).toBeTruthy();
    expect(screen.queryByText(/set_mood|gasps/)).toBeNull();
  });
});
