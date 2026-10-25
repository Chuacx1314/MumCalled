import type { DebriefEvaluationResponse, PastCallSummaryPayload } from "./api";
import { readJson, writeJson, removeItem } from "./safeStorage";
import { computeDebriefScore } from "../utils/debriefScore";

export type { PastCallSummaryPayload };

export interface PastCallRecord {
  call_id: string;
  date: string;
  scenario_id: string;
  scenario_title: string;
  call_duration: string;
  score: number | null;
  key_milestone_times: Record<string, string>;
  time_to_key_step?: string;
  event_log: any[];
  debrief: DebriefEvaluationResponse;
  missed_milestones: string[];
  harmful_advice: string[];
}

export interface SkillTrend {
  skill_id: string;
  skill_name: string;
  description: string;
  total_attempts: number;
  success_rate: number;
  trend_direction: "improving" | "declining" | "stable";
  recent_history: boolean[];
}

const STORAGE_KEY = "mumcalled_past_calls_v1";

export function getPastCalls(): PastCallRecord[] {
  const parsed = readJson<unknown>(STORAGE_KEY);
  return Array.isArray(parsed) ? (parsed as PastCallRecord[]) : [];
}

export function savePastCall(record: PastCallRecord): void {
  // Deduplicate by call_id if already saved
  const filtered = getPastCalls().filter((c) => c.call_id !== record.call_id);
  writeJson(STORAGE_KEY, [record, ...filtered]);
}

export function clearPastCalls(): void {
  removeItem(STORAGE_KEY);
}

export function computeCallScore(debrief: DebriefEvaluationResponse): number | null {
  const milestones = debrief?.milestones;
  if (!milestones || milestones.length === 0 || debrief.total_milestones === 0) {
    return null;
  }
  return computeDebriefScore(debrief);
}

// Score change in percentage points against the previous call of the SAME scenario (by date).
// Returns call_id -> delta. A scenario's first call has no entry. Deltas are rounded to whole points.
// Records with a null score are skipped (no entry, and never used as previous).
export function computeScoreDeltas(records: PastCallRecord[]): Map<string, number> {
  const timeOf = (call: PastCallRecord) => {
    const t = Date.parse(call.date);
    return Number.isNaN(t) ? 0 : t;
  };
  const chronological = [...records].sort((a, b) => timeOf(a) - timeOf(b));

  const deltas = new Map<string, number>();
  const previousByScenario = new Map<string, PastCallRecord & { score: number }>();
  for (const call of chronological) {
    if (call.score === null || call.score === undefined) {
      continue;
    }
    const previous = previousByScenario.get(call.scenario_id);
    if (previous) {
      // `|| 0` turns Math.round(-0.4) (-0) into a plain 0.
      deltas.set(call.call_id, Math.round(call.score - previous.score) || 0);
    }
    previousByScenario.set(call.scenario_id, call as PastCallRecord & { score: number });
  }
  return deltas;
}

export function extractKeyMilestoneTime(debrief: DebriefEvaluationResponse): string {
  if (!debrief || !debrief.milestones) return "N/A";
  const priorityIds = [
    "call_nsrc_997",
    "contact_bank_freeze",
    "contact_bank_fraud_hotline",
    "do_not_open_file",
    "reject_paid_recovery",
  ];

  for (const pid of priorityIds) {
    const found = debrief.milestones.find((m) => m.id === pid);
    if (found) {
      if (found.status === "reached" || found.status === "late") {
        return found.time_formatted || "00:00";
      }
      return "Missed";
    }
  }
  return "N/A";
}

// Summaries of earlier calls only. Pass the call being debriefed as excludeCallId so it
// never counts as a "past" call against itself.
export function getPastSummaries(excludeCallId?: string): PastCallSummaryPayload[] {
  return getPastCalls()
    .filter((c) => !excludeCallId || c.call_id !== excludeCallId)
    .map((c) => ({
      call_id: c.call_id,
      scenario_id: c.scenario_id,
      date: c.date,
      score: c.score,
      missed_milestones: c.missed_milestones || [],
      harmful_advice: c.harmful_advice || [],
      key_milestone_times: c.key_milestone_times || {},
    }));
}

export function computeSkillTrends(records: PastCallRecord[]): SkillTrend[] {
  const skillDefinitions = [
    {
      skill_id: "rapid_nsrc_reporting",
      skill_name: "997 Rapid Reporting",
      description: "Calling 997 within the golden window to intercept mule accounts",
      targetMilestones: ["call_nsrc_997"],
    },
    {
      skill_id: "bank_containment",
      skill_name: "Bank Fraud Lockdown",
      description: "Contacting 24/7 bank hotline and activating account kill switches",
      targetMilestones: ["contact_bank_freeze", "contact_bank_fraud_hotline"],
    },
    {
      skill_id: "threat_containment",
      skill_name: "Threat & Malware Containment",
      description: "Halting malware execution, suspicious archives, and disengaging scammers",
      targetMilestones: ["do_not_open_file", "stop_engaging_scammer"],
    },
    {
      skill_id: "scam_resistance",
      skill_name: "Trap & Secondary Scam Resistance",
      description: "Rejecting paid recovery scams, upfront fees, and phishing links",
      targetMilestones: ["reject_paid_recovery"],
    },
    {
      skill_id: "police_reporting",
      skill_name: "Formal Police Reporting",
      description: "Advising official police report lodging with evidence statements",
      targetMilestones: ["lodge_police_report"],
    },
  ];

  // Oldest calls first for trend calculation
  const chronological = [...records].reverse();

  return skillDefinitions.map((def) => {
    const history: boolean[] = [];

    for (const record of chronological) {
      const milestones = record.debrief?.milestones || [];
      const relevant = milestones.filter((m) => def.targetMilestones.includes(m.id));
      if (relevant.length > 0) {
        const allSuccess = relevant.every((m) => m.status === "reached");
        history.push(allSuccess);
      }
    }

    const totalAttempts = history.length;
    const successes = history.filter(Boolean).length;
    const successRate = totalAttempts > 0 ? Math.round((successes / totalAttempts) * 100) : 0;

    let trendDirection: "improving" | "declining" | "stable" = "stable";
    if (totalAttempts >= 2) {
      const last = history[history.length - 1];
      const prev = history[history.length - 2];
      if (last && !prev) {
        trendDirection = "improving";
      } else if (!last && prev) {
        trendDirection = "declining";
      } else {
        trendDirection = "stable";
      }
    }

    return {
      skill_id: def.skill_id,
      skill_name: def.skill_name,
      description: def.description,
      total_attempts: totalAttempts,
      success_rate: successRate,
      trend_direction: trendDirection,
      recent_history: history.slice(-5),
    };
  });
}
