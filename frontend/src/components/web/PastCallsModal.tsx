import React from "react";
import {
  X,
  Clock,
  AlertTriangle,
  ChevronRight,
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

  // Layout effect: records are ready before the first paint, so the empty state never flashes on open.
  React.useLayoutEffect(() => {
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

  // Colour only the number, so the score is the anchor of each row.
  const getScoreColor = (score: number | null) => {
    if (score === null) return "text-[#8696a0]";
    if (score >= 70) return "text-[#8cc7ad]";
    if (score >= 50) return "text-[#d8bd86]";
    return "text-[#e2a0a0]";
  };

  // Older saves may hold "00:00" or nothing when no hang-up time was known: hide those, never show a fake 00:00.
  const hasRealDuration = (duration: string | undefined) => {
    const value = (duration ?? "").trim();
    return value !== "" && value !== "00:00";
  };

  // Neutral ink only (no red/green): this is a comparison, not a verdict. Zero change is not shown.
  const formatScoreDelta = (delta: number) => `${delta > 0 ? "+" : "−"}${Math.abs(delta)}% vs previous`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 sm:p-6 overflow-y-auto animate-fade-in">
      <div className="relative w-full max-w-4xl bg-[#111b21] border border-[#2a3942] rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between px-6 pt-5 pb-4 border-b border-[#2a3942] shrink-0">
          <div>
            <h2 className="text-xl font-semibold text-[#e9edef]">Past calls</h2>
            <p className="mt-0.5 text-sm text-[#8696a0]">
              {calls.length} {calls.length === 1 ? "call" : "calls"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="flex h-11 w-11 items-center justify-center -mr-2 rounded-xl text-[#8696a0] hover:text-[#d1d7db] hover:bg-white/5 transition cursor-pointer"
            title="Close"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="px-6 py-6 overflow-y-auto space-y-8">
          {/* Section 1: Per-skill results, weakest first so the next thing to practise is on top */}
          <section>
            <h3 className="text-base font-semibold text-[#e9edef] mb-3">Skills</h3>

            <ul className="rounded-xl border border-[#2a3942] divide-y divide-[#2a3942]">
              {[...trends]
                .sort((a, b) => a.success_rate - b.success_rate)
                .map((t) => {
                  // recent_history is oldest-first, so the last entry is the most recent attempt.
                  const lastAttempt: boolean | undefined =
                    t.recent_history.length > 0 ? t.recent_history[t.recent_history.length - 1] : undefined;
                  // Always 5 dot slots: missing attempts on the left are grey.
                  const dotSlots: (boolean | undefined)[] = [
                    ...Array(Math.max(0, 5 - t.recent_history.length)).fill(undefined),
                    ...t.recent_history.slice(-5),
                  ];

                  return (
                    <li
                      key={t.skill_id}
                      className="grid grid-cols-[1fr_auto] sm:grid-cols-[1fr_auto_5.5rem] items-center gap-x-6 gap-y-2 px-4 py-3.5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="text-sm font-semibold text-[#e9edef]">{t.skill_name}</span>
                          <span
                            className={`text-xs ${
                              lastAttempt === undefined
                                ? "text-[#8696a0]"
                                : lastAttempt
                                ? "text-[#8cc7ad]"
                                : "text-[#e2a0a0]"
                            }`}
                          >
                            {lastAttempt === undefined ? "Last: none" : lastAttempt ? "Last: passed" : "Last: missed"}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#8696a0]">{t.description}</p>
                      </div>

                      <div
                        className="order-last sm:order-none col-span-2 sm:col-span-1 flex items-center gap-1"
                        title="Last 5 attempts, oldest to newest"
                      >
                        {dotSlots.map((v, i) => (
                          <span
                            key={i}
                            data-testid="attempt-dot"
                            data-state={v === undefined ? "none" : v ? "reached" : "missed"}
                            title={v === undefined ? "No attempt" : v ? "Passed" : "Missed"}
                            className={`inline-block h-2 w-2 rounded-full ${
                              v === undefined ? "border border-[#8696a0]" : v ? "bg-[#8cc7ad]" : "bg-[#e2a0a0]"
                            }`}
                          />
                        ))}
                      </div>

                      <div className="text-right">
                        <div
                          className={`leading-none ${
                            t.total_attempts > 0
                              ? "text-lg font-semibold tabular-nums text-[#e9edef]"
                              : "text-sm text-[#8696a0]"
                          }`}
                        >
                          {t.total_attempts > 0 ? `${t.success_rate}%` : "No attempts"}
                        </div>
                        <div className="mt-1 text-xs text-[#8696a0]">
                          {t.total_attempts} {t.total_attempts === 1 ? "attempt" : "attempts"}
                        </div>
                      </div>
                    </li>
                  );
                })}
            </ul>
          </section>

          {/* Section 2: Past Calls History */}
          <section>
            <h3 className="text-base font-semibold text-[#e9edef] mb-3">Call history</h3>

            {calls.length === 0 ? (
              <div className="rounded-xl border border-[#2a3942] p-8 text-center">
                <h4 className="text-sm font-semibold text-[#e9edef] mb-1">No past calls yet</h4>
                <p className="text-xs text-[#8696a0] max-w-sm mx-auto mb-4">Finished calls appear here.</p>
                {onStartNewCall && (
                  <button
                    onClick={onStartNewCall}
                    className="px-4 py-2.5 bg-[#00a884] hover:bg-[#06cf9c] text-[#0b141a] text-sm font-semibold rounded-xl transition cursor-pointer"
                  >
                    Start call
                  </button>
                )}
              </div>
            ) : (
              <ul className="rounded-xl border border-[#2a3942] divide-y divide-[#2a3942]">
                {calls.map((call, index) => (
                  <li key={call.call_id} className="flex flex-col sm:flex-row sm:items-center gap-4 px-4 py-4">
                    <div className="w-16 shrink-0">
                      <div className={`text-2xl font-semibold tabular-nums leading-none ${getScoreColor(call.score)}`}>
                        {call.score === null ? "—" : `${call.score}%`}
                      </div>
                      {/* calls is newest-first, so the oldest call is Call 1. */}
                      <div className="mt-1 text-[11px] text-[#8696a0]">Call {calls.length - index}</div>
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="text-sm font-semibold text-[#e9edef] truncate">
                        {call.scenario_title || call.scenario_id}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#8696a0]">
                        <span className="flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{formatDate(call.date)}</span>
                        </span>
                        {hasRealDuration(call.call_duration) && <span>Duration: {call.call_duration}</span>}
                        <span>Key step: {call.time_to_key_step || "N/A"}</span>
                        {(scoreDeltas.get(call.call_id) ?? 0) !== 0 && (
                          <span data-testid="score-trend">{formatScoreDelta(scoreDeltas.get(call.call_id) ?? 0)}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-[#8696a0]">
                        <span>{call.debrief?.reached_count || 0} reached</span>
                        {(call.debrief?.missed_count || 0) > 0 && (
                          <span>{call.debrief.missed_count} missed</span>
                        )}
                        {(call.harmful_advice || []).length > 0 && (
                          <span className="text-[#d8bd86] flex items-center gap-1">
                            <AlertTriangle className="h-3 w-3" />
                            <span>Harmful advice flagged</span>
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => onOpenDebrief(call)}
                      className="shrink-0 self-start sm:self-center px-3.5 py-2 rounded-xl text-[#e9edef] text-xs font-semibold hover:bg-white/5 transition flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open debrief</span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-[#8696a0]">Saved in this browser only.</p>
          </section>
        </div>
      </div>
    </div>
  );
};
