import { useEffect, useRef } from "react";

export const NUDGE_LINES = Object.freeze([
  "Hello? Boy, you still there? Why so quiet?",
  "Boy, why aren't you saying anything? The man on the other line is rushing me, what should I do?",
  "Aiyo boy, answer me please! If you don't say anything, I'll just do what the man says lah!",
] as const);

/**
 * Returns one of 3 distinct English lines of rising anxiety.
 * 1: Asks if helper is still there
 * 2: More worried
 * 3+: Near panic, threatens to follow scammer's orders
 */
export function nudgeLine(n: number): string {
  const step = Number.isFinite(n) ? Math.floor(n) : 1;
  if (step <= 1) {
    return NUDGE_LINES[0];
  }
  if (step === 2) {
    return NUDGE_LINES[1];
  }
  return NUDGE_LINES[2];
}

export interface UseIdleNudgeOptions {
  active: boolean;
  activityKey?: unknown;
  idleMs?: number;
  maxNudges?: number;
  onNudge: (n: number) => void;
  onGiveUp?: () => void;
}

/**
 * Hook that triggers onNudge(1..maxNudges) every idleMs of active silence.
 * After maxNudges and one further idleMs, calls onGiveUp() once and stops.
 * Changing activityKey resets timer and nudge count.
 * Inactive pauses timers; becoming active starts a fresh idle period.
 * Clears timer on unmount.
 */
export function useIdleNudge({
  active,
  activityKey,
  idleMs = 25000,
  maxNudges = 3,
  onNudge,
  onGiveUp,
}: UseIdleNudgeOptions): void {
  const onNudgeRef = useRef(onNudge);
  onNudgeRef.current = onNudge;

  const onGiveUpRef = useRef(onGiveUp);
  onGiveUpRef.current = onGiveUp;

  const safeMaxNudges =
    typeof maxNudges === "number" && Number.isFinite(maxNudges) && maxNudges >= 0
      ? Math.floor(maxNudges)
      : 3;
  const maxNudgesRef = useRef(safeMaxNudges);
  maxNudgesRef.current = safeMaxNudges;

  const countRef = useRef(0);
  const gaveUpRef = useRef(false);
  const prevActivityKeyRef = useRef(activityKey);
  const prevActiveRef = useRef(active);

  useEffect(() => {
    const activityKeyChanged = !Object.is(prevActivityKeyRef.current, activityKey);
    const becameActive = !prevActiveRef.current && active;
    prevActiveRef.current = active;

    const shouldResetGiveUp =
      activityKeyChanged ||
      (activityKey === undefined && becameActive && gaveUpRef.current);

    if (shouldResetGiveUp) {
      prevActivityKeyRef.current = activityKey;
      countRef.current = 0;
      gaveUpRef.current = false;
    }

    if (!active || gaveUpRef.current || typeof idleMs !== "number" || !Number.isFinite(idleMs) || idleMs <= 0 || idleMs > 2147483647) {
      return;
    }

    const intervalId = setInterval(() => {
      if (countRef.current < maxNudgesRef.current) {
        countRef.current += 1;
        onNudgeRef.current?.(countRef.current);
      } else if (!gaveUpRef.current) {
        gaveUpRef.current = true;
        clearInterval(intervalId);
        onGiveUpRef.current?.();
      }
    }, idleMs);

    return () => {
      clearInterval(intervalId);
    };
  }, [active, activityKey, idleMs]);
}
