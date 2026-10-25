// Tickets 27 + 30 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { forwardTargets } from "./forwardTarget";

const item = (over: object) => ({ id: "p1", kind: "sms" as const, sender: "Pos Laju", text: "Pay now", ...over });

describe("Tickets 27/30: forwarded item -> every matching tool", () => {
  it("a link opens domain lookup on the bare host", () => {
    expect(forwardTargets(item({ text: "Pay at https://poslaju-fee.com/pay today" }))).toEqual([
      { tool: "domain_lookup", query: "poslaju-fee.com" },
    ]);
  });
  it("an attachment opens the file scan", () => {
    expect(forwardTargets(item({ kind: "email", text: "See attached Saman_PDRM.zip now" }))).toEqual([
      { tool: "file_scan", query: "Saman_PDRM.zip" },
    ]);
  });
  it("a Malaysian number sender opens Semak Mule as a phone", () => {
    expect(forwardTargets(item({ sender: "+60 12-345 6789", text: "Call back urgently" }))).toEqual([
      { tool: "semak_mule", query: "0123456789", category: "phone_number" },
    ]);
    expect(forwardTargets(item({ sender: "60123456789", text: "Call back" }))[0].query).toBe("0123456789");
  });
  it("number + link + file keeps all three", () => {
    const t = forwardTargets(item({ sender: "+60123456789", text: "Get https://x-fine.my/a and open update.apk" }));
    expect(t.map((x) => x.tool).sort()).toEqual(["domain_lookup", "file_scan", "semak_mule"]);
  });
  it("a foreign number is not offered as a local phone", () => {
    expect(forwardTargets(item({ sender: "+1 415 555 0100", text: "Hi" }))).toEqual([]);
  });
  it("nothing checkable gives an empty list", () => {
    expect(forwardTargets(item({ sender: "PDRM", text: "Urgent notice" }))).toEqual([]);
  });
});
