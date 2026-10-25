import { vi } from "vitest";
import { act } from "@testing-library/react";

// Fake browser speech recognizer; tests play the helper's voice through it.
export class FakeRecognition {
  static last: FakeRecognition | null = null;
  static count = 0;
  continuous = false;
  interimResults = false;
  lang = "";
  onresult: ((e: any) => void) | null = null;
  onspeechstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: ((e: any) => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();
  constructor() {
    FakeRecognition.last = this;
    FakeRecognition.count++;
  }
}

export function sayToRecognizer(text: string, isFinal = true) {
  const rec = FakeRecognition.last!;
  const result: any = [{ transcript: text }];
  result.isFinal = isFinal;
  act(() => {
    rec.onspeechstart?.();
    rec.onresult?.({ resultIndex: 0, results: [result] });
  });
}
