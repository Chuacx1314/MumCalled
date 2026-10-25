// Ticket 37b (QA round 1, BUG-CRISIS-1). Written by the orchestrator; builders must not edit this file.
// React warned "Cannot update a component (App) while rendering WhatsAppCallModal": the parent's
// onEvidenceCollected was called inside a setInternalEvidence updater. Updaters must stay pure.
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { resolve } from "path";

describe("evidence callback is not called inside a state updater (37b)", () => {
  it("no onEvidenceCollected call inside setInternalEvidence((prev) => ...)", () => {
    const src = readFileSync(resolve(__dirname, "WhatsAppCallModal.tsx"), "utf-8");
    const re = /setInternalEvidence\(\s*\(\s*prev[^)]*\)\s*=>\s*\{([\s\S]*?)\n\s*\}\s*\);/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(src))) expect(m[1]).not.toMatch(/onEvidenceCollected/);
  });
});
