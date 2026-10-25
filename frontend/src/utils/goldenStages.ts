import type { CallEventItem } from "../services/api";

export type GoldenStageId = "call_997" | "call_bank" | "money_moving" | "report_anyway";

export interface GoldenStage {
  id: GoldenStageId;
  label: string;
  startsAtElapsedS: number;
  source: string;
}

export const GOLDEN_STAGES: readonly GoldenStage[] = [
  {
    id: "call_997",
    label: "Call 997 now",
    startsAtElapsedS: 0,
    source:
      "Communications Minister Fahmi Fadzil via NST, 4 Mar 2026: call the National Scam Response Centre (NSRC) at 997 immediately",
  },
  {
    id: "call_bank",
    label: "Call your bank's fraud line",
    startsAtElapsedS: 300,
    source: "malaysia.gov.my NSRC page: Contact the relevant bank.",
  },
  {
    id: "money_moving",
    label: "Money may already be moving",
    startsAtElapsedS: 2400,
    source:
      "Bank Negara Malaysia (BNM) Deputy Governor, Bernama 31 Jul 2023: funds can move between accounts in less than one hour",
  },
  {
    id: "report_anyway",
    label: "Still report: official deadline is 24 hours",
    startsAtElapsedS: 3600,
    source: "malaysia.gov.my NSRC page: report within 24 hours of discovering the scam",
  },
];

export const TRAINING_CLOCK_NOTE = "Training clock. Official guidance: report within 24 hours.";

export function goldenStageAt(countdownSeconds: number): GoldenStage {
  if (countdownSeconds <= 0) {
    return GOLDEN_STAGES[GOLDEN_STAGES.length - 1];
  }
  const elapsed = 3600 - countdownSeconds;
  let currentStage: GoldenStage = GOLDEN_STAGES[0];
  for (const stage of GOLDEN_STAGES) {
    if (stage.startsAtElapsedS <= elapsed) {
      currentStage = stage;
    }
  }
  return currentStage;
}

export function goldenStageAtDial(
  events: CallEventItem[] | readonly CallEventItem[],
  phase?: string
): GoldenStage | null {
  if (!events || !Array.isArray(events)) {
    return null;
  }

  const dial = events.find(
    (e) => e.type === "dial" && e.payload?.number === "997"
  );
  if (!dial) {
    return null;
  }

  let start: number | null = null;
  if (phase === "post_incident") {
    start = 0;
  } else {
    const firstAction = events.find((e) => e.type === "action_taken");
    if (firstAction && typeof firstAction.t_ms === "number") {
      start = firstAction.t_ms;
    }
  }

  if (start === null) {
    return null;
  }

  const countdown = 3600 - (dial.t_ms - start) / 1000;
  return goldenStageAt(countdown);
}
