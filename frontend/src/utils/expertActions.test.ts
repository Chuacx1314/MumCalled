// Ticket 39c (expert takeover). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { actionsForStep } from "./expertActions";

describe("actionsForStep (39c)", () => {
  it("semak_mule: click the box, type the account, press Check, zoom on the result", () => {
    expect(actionsForStep({ say: "x", tool: "semak_mule", spot: "semak-reports", query: "5641 2290 8812" } as any)).toEqual([
      { kind: "click", spot: "semak-input" },
      { kind: "type", spot: "semak-input", text: "5641 2290 8812" },
      { kind: "click", spot: "semak-submit" },
      { kind: "zoom", spot: "semak-reports" },
    ]);
  });

  it("domain_lookup and file_scan use their own anchors and default zoom spots", () => {
    const d = actionsForStep({ say: "x", tool: "domain_lookup", query: "pdrm-saman-gov.my" } as any);
    expect(d.map((a) => a.spot)).toEqual(["whois-input", "whois-input", "whois-submit", "whois-age"]);
    const f = actionsForStep({ say: "x", tool: "file_scan", query: "Saman_PDRM_WXX8839.zip" } as any);
    expect(f.map((a) => a.spot)).toEqual(["scan-input", "scan-input", "scan-submit", "scan-detections"]);
  });

  it("a tool step without a query only zooms; a step without a tool has no actions", () => {
    expect(actionsForStep({ say: "x", tool: "semak_mule", spot: "semak-reports" } as any)).toEqual([{ kind: "zoom", spot: "semak-reports" }]);
    expect(actionsForStep({ say: "Tell Mum to stop", tool: null } as any)).toEqual([]);
  });
});
