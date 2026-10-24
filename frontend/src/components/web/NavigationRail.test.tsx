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
