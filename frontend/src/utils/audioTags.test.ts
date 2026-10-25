// Ticket 12 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect } from "vitest";
import { stripAudioTags } from "./audioTags";

describe("stripAudioTags", () => {
  it("removes bracketed audio tags and tidies spaces", () => {
    expect(stripAudioTags("[gasps] Aiyo [crying] boy, help mummy!")).toBe("Aiyo boy, help mummy!");
  });
  it("leaves normal text alone", () => {
    expect(stripAudioTags("Plate WXX 8839, RM300")).toBe("Plate WXX 8839, RM300");
  });
  it("only strips short lowercase tag words", () => {
    expect(stripAudioTags("Ref [A1234] [sighs] okay")).toBe("Ref [A1234] okay");
  });
});
