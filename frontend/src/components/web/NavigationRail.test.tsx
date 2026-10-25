import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { NavigationRail } from "./NavigationRail";

describe("NavigationRail Past calls label (F09-P3)", () => {
  it("labels the Past calls button with aria-label and title 'Past calls'", () => {
    render(
      <NavigationRail
        activeTab="chats"
        onSelectTab={vi.fn()}
        onOpenSettings={vi.fn()}
      />
    );
    const button = screen.getByRole("button", { name: "Past calls" });
    expect(button.getAttribute("aria-label")).toBe("Past calls");
    expect(button.getAttribute("title")).toBe("Past calls");
  });
});

describe("NavigationRail polish (r1 nav-a)", () => {
  it("gives every rail button an aria-label that matches its title", () => {
    const { container } = render(
      <NavigationRail
        activeTab="chats"
        onSelectTab={vi.fn()}
        onOpenSettings={vi.fn()}
      />
    );
    const buttons = Array.from(container.querySelectorAll("button"));
    expect(buttons).toHaveLength(7);
    for (const button of buttons) {
      expect(button.getAttribute("aria-label")).toBe(button.getAttribute("title"));
    }
  });

  it("shows the active-call dot without a ping animation", () => {
    const { container } = render(
      <NavigationRail
        activeTab="chats"
        onSelectTab={vi.fn()}
        onOpenSettings={vi.fn()}
        hasActiveCall
      />
    );
    expect(container.querySelector(".animate-ping")).toBeNull();
  });

  it("names the rail landmark 'Main navigation'", () => {
    render(
      <NavigationRail
        activeTab="chats"
        onSelectTab={vi.fn()}
        onOpenSettings={vi.fn()}
      />
    );
    expect(screen.getByRole("complementary", { name: "Main navigation" })).toBeTruthy();
  });
});
