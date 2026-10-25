// Ticket 28 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { formatRM } from "./money";

describe("Ticket 28: one money formatter", () => {
  it("formats ringgit with two decimals and thousands", () => {
    expect(formatRM(0)).toBe("RM 0.00");
    expect(formatRM(1500)).toBe("RM 1,500.00");
    expect(formatRM(12.5)).toBe("RM 12.50");
  });
  it("is the only place that builds an RM string from a number", () => {
    for (const f of ["../components/web/WhatsAppCallModal.tsx", "../components/web/EmergencyAlertBanner.tsx", "../components/web/DebriefModal.tsx"]) {
      const src = readFileSync(resolve(__dirname, f), "utf8");
      expect(src, f).not.toMatch(/`RM \$\{[^}]*toLocaleString/);
      expect(src, f).toMatch(/formatRM/);
    }
  });
});

describe("Ticket 28: banner loss is a number; no Chinese UI labels", () => {
  it("EmergencyAlertBanner takes loss as number only", () => {
    const src = readFileSync(resolve(__dirname, "../components/web/EmergencyAlertBanner.tsx"), "utf8");
    expect(src).toMatch(/loss\??:\s*number;/);
    expect(src).not.toMatch(/loss\??:\s*string\s*\|\s*number/);
  });
  it("WhatsAppCallModal has no Chinese UI labels", () => {
    const src = readFileSync(resolve(__dirname, "../components/web/WhatsAppCallModal.tsx"), "utf8");
    for (const s of ["实时识别", "聆听中", "静音", "麦克风已静音", "跨行止付令已生效"]) expect(src).not.toContain(s);
  });
});
