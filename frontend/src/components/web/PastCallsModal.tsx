import React from "react";
import {
  X,
  History,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import {
  getPastCalls,
  computeSkillTrends,
  computeScoreDeltas,
  type PastCallRecord,
  type SkillTrend,
} from "../../services/pastCallsService";

interface PastCallsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDebrief: (record: PastCallRecord) => void;
  onStartNewCall?: () => void;
}

export const PastCallsModal: React.FC<PastCallsModalProps> = ({
  isOpen,
  onClose,
  onOpenDebrief,
  onStartNewCall,
}) => {
  const [calls, setCalls] = React.useState<PastCallRecord[]>([]);
  const [trends, setTrends] = React.useState<SkillTrend[]>([]);
  const [scoreDeltas, setScoreDeltas] = React.useState<Map<string, number>>(new Map());

  React.useEffect(() => {
    if (isOpen) {
      const records = getPastCalls();
      setCalls(records);
      setTrends(computeSkillTrends(records));
      setScoreDeltas(computeScoreDeltas(records));
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const formatDate = (isoString: string) => {
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString("en-MY", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return isoString;
    }
  };

  const getScoreBadgeColor = (score: number) => {
    if (score >= 90) return "bg-emerald-500/20 text-emerald-300 border-emerald-500/40 ring-1 ring-emerald-500/30";
    if (score >= 70) return "bg-teal-500/20 text-teal-300 border-teal-500/40";
    if (score >= 50) return "bg-amber-500/20 text-amber-300 border-amber-500/40";
    return "bg-rose-500/20 text-rose-300 border-rose-500/40";
  };

  // Older saves may hold "00:00" or nothing when no hang-up time was known: hide those, never show a fake 00:00.
  const hasRealDuration = (duration: string | undefined) => {
    const value = (duration ?? "").trim();
    return value !== "" && value !== "00:00";
  };

  // Neutral ink only (no red/green): this is a comparison, not a verdict.
  const formatScoreDelta = (delta: number) => {
    if (delta === 0) return "same as previous";
    return `${delta > 0 ? "+" : "−"}${Math.abs(delta)}% vs previous`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 overflow-y-auto animate-fade-in">
      <div className="relative w-full max-w-4xl bg-[#111b21] border border-[#2a3942] rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#2a3942] bg-[#202c33]/70 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-emerald-500/20 border border-emerald-500/30 text-emerald-400">
              <History className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-lg font-bold text-[#e9edef]">Past Calls & Skill Mastery</h2>
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-[#2a3942] text-[#8696a0]">
                  {calls.length} {calls.length === 1 ? "call" : "calls"} recorded
                </span>
              </div>
              <p className="text-xs text-[#8696a0]">
                Review earlier training sessions, track per-skill improvement, and inspect past debriefs.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#8696a0] hover:text-[#d1d7db] hover:bg-white/5 transition cursor-pointer"
            title="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Section 1: Per-Skill Mastery Trends */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs uppercase font-bold text-[#8696a0] tracking-wider flex items-center space-x-1.5">
                <Sparkles className="h-4 w-4 text-emerald-400" />
                <span>Per-Skill Mastery Trends</span>
              </h3>
              <span className="text-[11px] text-[#8696a0]">
                Computed automatically from your call milestones
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {trends.map((t) => {
                // recent_history is oldest-first, so the last entry is the most recent attempt.
                const lastAttempt: boolean | undefined =
                  t.recent_history.length > 0 ? t.recent_history[t.recent_history.length - 1] : undefined;
                // Always 5 dot slots: missing attempts on the left are grey.
                const dotSlots: (boolean | undefined)[] = [
                  ...Array(Math.max(0, 5 - t.recent_history.length)).fill(undefined),
                  ...t.recent_history.slice(-5),
                ];

                return (
                  <div
                    key={t.skill_id}
                    className="p-3.5 rounded-xl border border-[#2a3942] bg-[#1d282f]/60 flex flex-col justify-between hover:border-[#3b4a54] transition"
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <span className="text-xs font-bold text-[#e9edef] leading-tight">
                        {t.skill_name}
                      </span>
                      <span
                        className={`inline-flex items-center text-[10px] font-bold px-1.5 py-0.5 rounded-md border shrink-0 ${
                          lastAttempt === undefined
                            ? "text-gray-400 bg-white/5 border-white/10"
                            : lastAttempt
                            ? "text-emerald-400 bg-emerald-500/15 border-emerald-500/30"
                            : "text-rose-400 bg-rose-500/15 border-rose-500/30"
                        }`}
                      >
                        {lastAttempt === undefined ? "Last: none" : lastAttempt ? "Last: passed" : "Last: missed"}
                      </span>
                    </div>

                    <p className="text-[11px] text-[#8696a0] line-clamp-2 mb-3">
                      {t.description}
                    </p>

                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] text-[#8696a0]">Recent attempts</span>
                        <div className="flex items-center space-x-1">
                          {dotSlots.map((v, i) => (
                            <span
                              key={i}
                              data-testid="attempt-dot"
                              data-state={v === undefined ? "none" : v ? "reached" : "missed"}
                              title={v === undefined ? "No attempt" : v ? "Reached" : "Missed"}
                              className={`inline-block h-2 w-2 rounded-full ${
                                v === undefined ? "bg-gray-500/40" : v ? "bg-emerald-400" : "bg-rose-500"
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="text-[#8696a0]">Success Rate</span>
                        <span className="font-bold text-[#e9edef]">
                          {t.total_attempts > 0 ? `${t.success_rate}%` : "No attempts"}
                        </span>
                      </div>
                      <div className="w-full bg-[#111b21] h-1.5 rounded-full overflow-hidden border border-white/5">
                        <div
                          className={`h-full transition-all duration-500 ${
                            t.success_rate >= 80
                              ? "bg-emerald-500"
                              : t.success_rate >= 50
                              ? "bg-amber-400"
                              : "bg-rose-500"
                          }`}
                          style={{ width: `${t.total_attempts > 0 ? t.success_rate : 0}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-[#8696a0] mt-1 text-right">
                        {t.total_attempts} {t.total_attempts === 1 ? "attempt" : "attempts"}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Section 2: Past Calls History */}
          <div>
            <h3 className="text-xs uppercase font-bold text-[#8696a0] tracking-wider mb-3">
              Recorded Call History
            </h3>

            {calls.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#2a3942] p-8 text-center bg-[#1d282f]/30">
                <History className="h-10 w-10 text-[#8696a0] mx-auto mb-2 opacity-50" />
                <h4 className="text-sm font-bold text-[#e9edef] mb-1">No past calls yet</h4>
                <p className="text-xs text-[#8696a0] max-w-sm mx-auto mb-4">
                  When you complete an incident response practice call with Mum, the timeline, debrief critique, and milestone metrics are stored here.
                </p>
                {onStartNewCall && (
                  <button
                    onClick={onStartNewCall}
                    className="px-4 py-2 bg-[#25D366] hover:bg-[#20bd5a] text-black text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    Start a Practice Call
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {calls.map((call, index) => (
                  <div
                    key={call.call_id}
                    className="p-4 rounded-xl border border-[#2a3942] bg-[#1d282f]/60 hover:border-[#3b4a54] transition flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {/* calls is newest-first, so the oldest call is Call 1. */}
                        <span className="text-xs font-bold text-[#8696a0] shrink-0">
                          Call {calls.length - index}
                        </span>
                        <span className="text-sm font-bold text-[#e9edef] truncate">
                          {call.scenario_title || call.scenario_id}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-extrabold border ${getScoreBadgeColor(
                            call.score
                          )}`}
                        >
                          {call.score}%
                        </span>
                        {scoreDeltas.has(call.call_id) && (
                          <span data-testid="score-trend" className="text-xs text-[#8696a0]">
                            {formatScoreDelta(scoreDeltas.get(call.call_id) ?? 0)}
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#8696a0]">
                        <span className="flex items-center space-x-1">
                          <Clock className="h-3.5 w-3.5 text-[#8696a0]" />
                          <span>{formatDate(call.date)}</span>
                        </span>
                        {hasRealDuration(call.call_duration) && (
                          <>
                            <span>•</span>
                            <span>Duration: {call.call_duration}</span>
                          </>
                        )}
                        <span>•</span>
                        <span className="text-teal-300 font-medium">
                          Key Step: {call.time_to_key_step || "N/A"}
                        </span>
                      </div>

                      {/* Milestones status preview */}
                      <div className="flex items-center space-x-3 text-[11px] text-[#8696a0] pt-1">
                        <span className="text-emerald-400 flex items-center space-x-1">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>
                            {call.debrief?.reached_count || 0} reached
                          </span>
                        </span>
                        {(call.debrief?.missed_count || 0) > 0 && (
                          <span className="text-rose-400">
                            {call.debrief.missed_count} missed
                          </span>
                        )}
                        {(call.harmful_advice || []).length > 0 && (
                          <span className="text-amber-400 flex items-center space-x-1">
                            <AlertTriangle className="h-3 w-3" />
                            <span>Harmful advice flagged</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      <button
                        onClick={() => onOpenDebrief(call)}
                        className="px-3.5 py-2 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] text-black text-xs font-bold transition flex items-center space-x-1.5 shadow-md hover:shadow-emerald-500/20 cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        <span>Open Debrief</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[#2a3942] bg-[#202c33]/50 flex items-center justify-between text-xs text-[#8696a0] shrink-0">
          <span>Calls are securely kept locally in your browser (no login required).</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg border border-[#2a3942] bg-[#111b21] hover:bg-[#202c33] text-[#e9edef] text-xs font-semibold transition cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
