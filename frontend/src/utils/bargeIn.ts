// Ticket 06 (call-realism): voice barge-in helpers. Pure logic, no audio APIs.

export interface BargeInDetectorOptions {
  /** Mic level (RMS, 0..1) that counts as speech. */
  threshold: number;
  /** How long the level must stay above the gate before firing. */
  minMs: number;
}

export interface BargeInDetector {
  /** Feed one mic level sample at call time tMs. Returns true once per burst. */
  push(level: number, tMs: number): boolean;
  /** Levels at or below this are treated as Mum's own voice leaking into the mic. */
  setEchoFloor(level: number): void;
  reset(): void;
}

export function createBargeInDetector({ threshold, minMs }: BargeInDetectorOptions): BargeInDetector {
  let echoFloor = 0;
  let aboveSince: number | null = null;
  let fired = false;

  return {
    push(level: number, tMs: number): boolean {
      const gate = Math.max(threshold, echoFloor);
      if (typeof level !== "number" || !Number.isFinite(level) || level <= gate) {
        aboveSince = null;
        return false;
      }
      if (aboveSince === null) aboveSince = tMs;
      if (!fired && tMs - aboveSince >= minMs) {
        fired = true;
        return true;
      }
      return false;
    },
    setEchoFloor(level: number): void {
      echoFloor = Math.max(0, level);
    },
    reset(): void {
      aboveSince = null;
      fired = false;
    },
  };
}

/**
 * Learns an echo floor from opening mic levels so Mum's own voice from speakers
 * does not trigger a barge-in.
 * Returns at least the loudest sustained echo (90th percentile x 1.5; 0 for empty/silent input, never negative).
 */
export function echoFloorFrom(levels: number[]): number {
  if (!levels || levels.length === 0) return 0;
  const valid = levels
    .filter((v) => typeof v === "number" && Number.isFinite(v))
    .map((v) => Math.max(0, v));
  if (valid.length === 0) return 0;
  const sorted = valid.sort((a, b) => a - b);
  if (sorted[sorted.length - 1] === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.9));
  let p90 = sorted[idx];
  if (p90 === 0) {
    const nonZero = sorted.filter((v) => v > 0);
    const nzIdx = Math.min(nonZero.length - 1, Math.floor(nonZero.length * 0.9));
    p90 = nonZero[nzIdx];
  }
  const maxLevel = sorted[sorted.length - 1];
  return Math.min(0.95, Math.max(maxLevel, p90 * 1.5));
}

/**
 * The part of a spoken line the listener actually heard, ending in a dash.
 * fractionPlayed >= 1 returns the full text unchanged. At least one word is kept.
 */
export function truncateSpoken(text: string, fractionPlayed: number): string {
  if (fractionPlayed >= 1) return text;
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return text;
  const fraction = Math.max(0, fractionPlayed);
  const keep = Math.min(words.length, Math.max(1, roundHalfToEven(words.length * fraction)));
  return `${words.slice(0, keep).join(" ")}—`;
}

// Half-to-even rounding (4.5 -> 4), the same rule as Python's round().
function roundHalfToEven(n: number): number {
  const floor = Math.floor(n);
  const diff = n - floor;
  if (diff > 0.5) return floor + 1;
  if (diff < 0.5) return floor;
  return floor % 2 === 0 ? floor : floor + 1;
}
