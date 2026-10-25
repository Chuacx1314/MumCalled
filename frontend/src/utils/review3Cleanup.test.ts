// Ticket 32 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const read = (p: string) => readFileSync(resolve(__dirname, p), "utf8");

describe("Ticket 32: review-3 cleanup", () => {
  it("ForwardTarget is a named type in forwardTarget.ts", () => {
    expect(read("./forwardTarget.ts")).toMatch(/export (type|interface) ForwardTarget\b/);
  });
  it("ChatArea and forwardTarget do not import types from the MockBrowserModal component", () => {
    for (const f of ["../components/web/ChatArea.tsx", "./forwardTarget.ts"])
      expect(read(f), f).not.toMatch(/from ["'][^"']*MockBrowserModal["']/);
  });
  it("the browser remount key is set in one place only", () => {
    const keyPattern = /key=\{`\$\{initialTool\}/g;
    const n = [read("../App.tsx"), read("../components/web/MockBrowserModal.tsx")]
      .map((s) => (s.match(keyPattern) ?? []).length)
      .reduce((a, b) => a + b, 0);
    expect(n).toBeLessThanOrEqual(1);
  });
});
