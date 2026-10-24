import type { DebriefEvaluationResponse, DebriefMilestoneResult } from "./api";

export interface PastCallRecord {
  call_id: string;
  date: string;
  scenario_id: string;
  scenario_title: string;
  call_duration: string;
  score: number;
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

export interface PastCallSummaryPayload {
  call_id: string;
  scenario_id: string;
  date: string;
  score: number;
  missed_milestones: string[];
  harmful_advice: string[];
  key_milestone_times: Record<string, string>;
}

const STORAGE_KEY = "mumcalled_past_calls_v1";

export function getPastCalls(): PastCallRecord[] {
  if (typeof window === "undefined" || !window.localStorage) {
    return [];
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
  } catch (err) {
    console.warn("Failed to load past calls from localStorage:", err);
    return [];
  }
}

export function savePastCall(record: PastCallRecord): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    const current = getPastCalls();
    // Deduplicate by call_id if already saved
    const filtered = current.filter((c) => c.call_id !== record.call_id);
    const updated = [record, ...filtered];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch (err) {
    console.warn("Failed to save past call to localStorage:", err);
  }
}

export function clearPastCalls(): void {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  localStorage.removeItem(STORAGE_KEY);
}

export function computeCallScore(debrief: DebriefEvaluationResponse): number {
  if (!debrief || !debrief.total_milestones) return 100;
  return Math.round((debrief.reached_count / debrief.total_milestones) * 100);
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

export function getPastSummaries(): PastCallSummaryPayload[] {
  return getPastCalls().map((c) => ({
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
