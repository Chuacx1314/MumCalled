export interface DebriefMilestoneScoreInput {
  id?: string;
  goal: string;
  status: "reached" | "late" | "missed";
  t_ms?: number | null;
  time_formatted?: string | null;
  deadline_seconds?: number | null;
  source?: string | null;
  details?: string | null;
}

export interface DebriefTimelineEventInput {
  actor?: string;
  type?: string;
  payload?: {
    reason?: string;
    [key: string]: any;
  } | null;
  [key: string]: any;
}

export interface DebriefScoreInput {
  milestones?: DebriefMilestoneScoreInput[];
  harmful_advice?: string[];
  timeline?: DebriefTimelineEventInput[];
}

export function tierFromScore(score: number): "S" | "A" | "B" | "C" {
  if (score >= 90) return "S";
  if (score >= 75) return "A";
  if (score >= 40) return "B";
  return "C";
}

export function tierLabel(score: number | null | undefined): "S" | "A" | "B" | "C" | "—" {
  if (score === null || score === undefined) return "—";
  return tierFromScore(score);
}

export function computeDebriefScore(d: DebriefScoreInput): number {
  const milestones = d?.milestones ?? [];
  if (!milestones.length) return 0;

  const total = milestones.length;
  let reached = 0;
  let late = 0;

  for (const m of milestones) {
    if (m.status === "reached") reached++;
    else if (m.status === "late") late++;
  }

  const rawScore = Math.round((100 * (reached + 0.5 * late)) / total);
  const harmfulPenalty = 10 * (d?.harmful_advice?.length ?? 0);
  const hasRudeHangup = Boolean(
    d?.timeline?.some(
      (e) =>
        (e.actor === "victim" || e.actor === "mum") &&
        e.type === "call_ended" &&
        e.payload?.reason === "rude"
    )
  );
  const rudePenalty = hasRudeHangup ? 10 : 0;
  return Math.max(0, rawScore - harmfulPenalty - rudePenalty);
}

export function momentToBeat(
  milestones?: DebriefMilestoneScoreInput[] | null
): DebriefMilestoneScoreInput | null {
  if (!milestones || milestones.length === 0) return null;
  const firstMissed = milestones.find((m) => m.status === "missed");
  if (firstMissed) return firstMissed;
  const firstLate = milestones.find((m) => m.status === "late");
  if (firstLate) return firstLate;
  return null;
}
