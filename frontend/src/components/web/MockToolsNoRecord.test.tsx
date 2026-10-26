// Ticket 39f5 (expert takeover). Written by the orchestrator; builders must not edit this file.
// The expert's replay must not write into the player's finished call log.
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/react";
import { MockBrowserView } from "./MockBrowserModal";
import { globalEventLogger } from "../../services/eventLogger";

vi.mock("../../services/api", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    lookupTrainingTool: vi.fn(async (req: any) => ({ found: false, input: req.input, result: null })),
  };
});

function typeInto(el: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(el, text);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

const cases = [
  ["semak_mule", "semak-input", "semak-submit", "1234567890"],
  ["domain_lookup", "whois-input", "whois-submit", "bad-site.my"],
  ["file_scan", "scan-input", "scan-submit", "x.zip"],
] as const;

describe("MockBrowserView recordEvents={false} (39f5)", () => {
  let spies: ReturnType<typeof vi.spyOn>[] = [];
  beforeEach(() => {
    spies.forEach((s) => s.mockRestore());
    spies = (["record", "recordToolQuery", "recordToolResult", "recordToolOpened", "recordLinkClicked"] as const)
      .filter((k) => typeof (globalEventLogger as any)[k] === "function")
      .map((k) => vi.spyOn(globalEventLogger as any, k));
  });

  for (const [tool, input, submit, value] of cases) {
    it(`${tool}: a lookup records nothing and calls no onRecordEvent`, async () => {
      const onRecordEvent = vi.fn();
      const { container } = render(
        <MockBrowserView scenarioId="pos_laju_fpx" initialTool={tool} recordEvents={false} onRecordEvent={onRecordEvent} />
      );
      typeInto(container.querySelector(`[data-spot="${input}"]`) as HTMLInputElement, value);
      fireEvent.click(container.querySelector(`[data-spot="${submit}"]`)!);
      await waitFor(() => expect(container.textContent).toMatch(/no record|not found|safe/i));
      spies.forEach((s) => expect(s).not.toHaveBeenCalled());
      expect(onRecordEvent).not.toHaveBeenCalled();
    });
  }

  it("default (recordEvents omitted) still records the player's lookup", async () => {
    const { container } = render(<MockBrowserView scenarioId="pos_laju_fpx" initialTool="semak_mule" />);
    typeInto(container.querySelector('[data-spot="semak-input"]') as HTMLInputElement, "1234567890");
    fireEvent.click(container.querySelector('[data-spot="semak-submit"]')!);
    await waitFor(() => expect(spies.some((s) => s.mock.calls.length > 0)).toBe(true));
  });
});
