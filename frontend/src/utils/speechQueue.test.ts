// Ticket 31 (call-realism). Written by the orchestrator; builders must not edit this file.
import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createSpeechQueue } from "./speechQueue";

// Fake speak(text, options, onStart, onEnd): records calls; the test finishes them by hand.
const fakeSpeaker = () => {
  const calls: { text: string; end: () => void }[] = [];
  const speak = vi.fn((text: string, _o: unknown, onStart?: () => void, onEnd?: () => void) => {
    onStart?.();
    calls.push({ text, end: () => onEnd?.() });
  });
  return { speak, calls };
};

describe("Ticket 31: Mum's lines wait their turn", () => {
  it("a second line starts only after the first ends", () => {
    const { speak, calls } = fakeSpeaker();
    const q = createSpeechQueue(speak);
    q.enqueue("pressure reply", {});
    q.enqueue("helper reply", {});
    expect(speak).toHaveBeenCalledTimes(1);
    calls[0].end();
    expect(speak).toHaveBeenCalledTimes(2);
    expect(calls[1].text).toBe("helper reply");
  });
  it("each line's own callbacks still fire", () => {
    const { speak, calls } = fakeSpeaker();
    const q = createSpeechQueue(speak);
    const onStart = vi.fn();
    const onEnd = vi.fn();
    q.enqueue("a", {}, onStart, onEnd);
    expect(onStart).toHaveBeenCalledTimes(1);
    calls[0].end();
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
  it("clear() (barge-in) drops waiting lines", () => {
    const { speak, calls } = fakeSpeaker();
    const q = createSpeechQueue(speak);
    q.enqueue("a", {});
    q.enqueue("b", {});
    q.clear();
    calls[0].end();
    expect(speak).toHaveBeenCalledTimes(1);
    q.enqueue("c", {});
    expect(speak).toHaveBeenCalledTimes(2);
  });
  it("the call modal speaks Mum's replies through the queue", () => {
    const src = readFileSync(resolve(__dirname, "../components/web/WhatsAppCallModal.tsx"), "utf8");
    expect(src).toMatch(/createSpeechQueue/);
  });
});
