export type PanicGlowLevel = "none" | "amber" | "red";

export function panicGlowLevel(state: string): PanicGlowLevel {
  switch (state) {
    case "PANIC_MAX":
    case "PANIC_HIGH":
    case "DISTRESSED":
      return "red";
    case "PANIC_ANXIOUS":
    case "ANXIOUS":
    case "SUSPICIOUS":
      return "amber";
    default:
      return "none";
  }
}
