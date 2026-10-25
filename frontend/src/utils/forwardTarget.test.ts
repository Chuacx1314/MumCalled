// Ticket 27 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { forwardTarget } from "./forwardTarget";

const item = (over: object) => ({ id: "p1", kind: "sms" as const, sender: "Pos Laju", text: "Pay now", ...over });

describe("Ticket 27: forwarded item -> matching tool", () => {
  it("a link in the text opens domain lookup on that domain", () => {
    expect(forwardTarget(item({ text: "Pay at https://poslaju-fee.com/pay today" }))).toEqual({ tool: "domain_lookup", query: "poslaju-fee.com" });
  });
  it("an attachment file name opens the file scan", () => {
    expect(forwardTarget(item({ kind: "email", text: "See attached Saman_PDRM.zip now" }))).toEqual({ tool: "file_scan", query: "Saman_PDRM.zip" });
  });
  it("a phone-number sender opens Semak Mule on that number", () => {
    expect(forwardTarget(item({ sender: "+60 12-345 6789", text: "Call back urgently" }))).toEqual({ tool: "semak_mule", query: "0123456789" });
  });
  it("nothing checkable returns null", () => {
    expect(forwardTarget(item({ sender: "PDRM", text: "Urgent notice" }))).toBeNull();
  });
});
