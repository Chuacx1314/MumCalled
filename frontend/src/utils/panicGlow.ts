export type PanicGlowLevel = "none" | "amber" | "red";

export const MOOD_TO_EMOTIONAL_STATE: Record<string, string> = {
  panicked: "PANIC_MAX",
  anxious: "ANXIOUS",
  calmer: "PANIC_ANXIOUS",
  calm: "CALM",
};

export const EMOTIONAL_STATE_TO_MOOD: Record<string, string> = {
  PANIC_MAX: "panicked",
  PANIC_HIGH: "panicked",
  DISTRESSED: "panicked",
  PANICKED: "panicked",
  CRITICAL: "panicked",
  ANXIOUS: "anxious",
  PANIC_ANXIOUS: "calmer",
  CALMER: "calmer",
  SUSPICIOUS: "anxious",
  CALM: "calm",
  CALMED: "calm",
  RESOLVED: "calm",
  RELIEVED: "calm",
};

export function mapMoodToEmotionalState(mood?: string | null): string | undefined {
  if (!mood || typeof mood !== "string") return undefined;
  const normalized = mood.trim().toLowerCase();
  return MOOD_TO_EMOTIONAL_STATE[normalized];
}

export function mapEmotionalStateToMood(state?: string | null): string | undefined {
  if (!state || typeof state !== "string") return undefined;
  return EMOTIONAL_STATE_TO_MOOD[state.trim().toUpperCase()];
}

export function panicGlowLevel(state: string): PanicGlowLevel {
  const s = state ? state.trim().toUpperCase() : "";
  switch (s) {
    case "PANIC_MAX":
    case "PANIC_HIGH":
    case "DISTRESSED":
    case "PANICKED":
    case "CRITICAL":
      return "red";
    case "PANIC_ANXIOUS":
    case "ANXIOUS":
    case "SUSPICIOUS":
    case "CALMER":
      return "amber";
    default:
      return "none";
  }
}
