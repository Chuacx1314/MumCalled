import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import { SettingsModal } from "./SettingsModal";

vi.mock("../../services/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../services/api")>();
  return { ...actual, checkBackendHealth: vi.fn().mockResolvedValue(null) };
});

describe("SettingsModal English-only labels (F10-P1)", () => {
  it("renders no CJK characters in the default English flow", () => {
    const { container } = render(<SettingsModal isOpen={true} onClose={vi.fn()} />);
    expect(container.textContent).not.toMatch(/[一-鿿]/);
  });
});
