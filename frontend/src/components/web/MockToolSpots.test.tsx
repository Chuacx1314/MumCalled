// Ticket 39d (expert takeover). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { MockBrowserView } from "./MockBrowserModal";

// How the expert types: native value setter + input event (works with React controlled inputs).
function typeInto(el: HTMLInputElement, text: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  setter.call(el, text);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

const cases = [
  ["semak_mule", "semak-input", "semak-submit"],
  ["domain_lookup", "whois-input", "whois-submit"],
  ["file_scan", "scan-input", "scan-submit"],
] as const;

describe("mock tools expose input and submit anchors (39d)", () => {
  for (const [tool, input, submit] of cases) {
    it(`${tool}: ${input} is a text input that accepts typed text; ${submit} is a button`, () => {
      const { container } = render(<MockBrowserView scenarioId="pdrm_saman_vbs_zip" initialTool={tool} />);
      const inp = container.querySelector(`[data-spot="${input}"]`) as HTMLInputElement;
      expect(inp?.tagName).toBe("INPUT");
      typeInto(inp, "abc-123");
      expect(inp.value).toBe("abc-123");
      expect(container.querySelector(`[data-spot="${submit}"]`)?.tagName).toBe("BUTTON");
    });
  }
});
