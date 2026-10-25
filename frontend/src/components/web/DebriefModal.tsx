import React from "react";
import {
  Award,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RotateCcw,
  X,
  Loader2,
  RefreshCw,
  Clock,
  ShieldCheck,
  Quote,
  Lightbulb,
  Printer,
  Send,
} from "lucide-react";
import {
  fetchDebriefEvaluation,
  askDebriefQuestion,
  type GradeResponse,
  type ChatMessageItem,
  type DebriefEvaluationResponse,
} from "../../services/api";
import type { CallEventItem } from "../../services/api";
import {
  savePastCall,
  computeCallScore,
  extractKeyMilestoneTime,
  getPastSummaries,
} from "../../services/pastCallsService";

interface DebriefModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRestart: () => void;
  callDuration: string;
  scenarioId: string;
  conversationHistory: ChatMessageItem[];
  language?: string;
  eventLog?: CallEventItem[];
  callId?: string;
  preloadedDebrief?: DebriefEvaluationResponse | null;
  phase?: string;
  scenarioTitle?: string;
  // Retry the same scenario. Shown as the primary action when containment was not achieved.
  onRetry?: () => void;
}

// Containment wording per tier, so a low tier never shows the S-tier line.
const TIER_CONTAINMENT_LABEL: Record<string, string> = {
  S: "Effective Containment",
  A: "Strong Containment",
  B: "Partial Containment",
  C: "Containment Not Achieved",
};

// Tier from reached milestones (late does not count). 5/5 S, 4/5 A, 2-3/5 B, 0-1/5 C.
// No milestones gives "—" so an empty debrief never shows S.
const tierFromDebrief = (debrief: DebriefEvaluationResponse | null): string => {
  if (!debrief || !debrief.total_milestones) return "—";
  const score = computeCallScore(debrief);
  if (score >= 100) return "S";
  if (score >= 80) return "A";
  if (score >= 40) return "B";
  return "C";
};

// The backend adds "Repeated mistake:" and "..., repeated from a previous call." around each item.
// The box heading already says it, so both are removed here. Backend data is unchanged.
const cleanRepeatedMistake = (text: string): string =>
  text
    .replace(/^\s*(Repeated (mistake|harmful advice)( from (a )?(previous|earlier) call)?:\s*)+/i, "")
    .replace(/,?\s*(which was )?(also missed|repeated) (in a |from (a |an )?)(previous|earlier) (call|session)\.?\s*$/i, "")
    .trim();

// The box label already says "Skipped check would have shown:", so any leading
// "<tool> would have shown:" repeats in the text are removed.
const cleanSkippedResult = (text: string): string =>
  text.replace(/^(?:\s*(?:[A-Za-z][A-Za-z ]*?\s+)?would have shown:\s*)+/i, "").trim();

export const DebriefModal: React.FC<DebriefModalProps> = ({
  isOpen,
  onClose,
  onRestart,
  onRetry,
  callDuration,
  scenarioId,
  conversationHistory,
  language: _language = "english",
  eventLog,
  callId,
  preloadedDebrief,
  phase,
  scenarioTitle,
}) => {
  // Legacy grade scorecard: the /api/grade fallback was removed, so this stays null.
  const [data] = React.useState<GradeResponse | null>(null);
  const [debriefEval, setDebriefEval] = React.useState<DebriefEvaluationResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isCertModalOpen, setIsCertModalOpen] = React.useState<boolean>(false);
  // Certificate ID is set once when the certificate opens, so re-renders keep it.
  const [certId, setCertId] = React.useState<string>("");
  const [qaHistory, setQaHistory] = React.useState<Array<{ question: string; answer: string }>>([]);
  const [currentQuestion, setCurrentQuestion] = React.useState<string>("");
  const [isAsking, setIsAsking] = React.useState<boolean>(false);
  const [qaError, setQaError] = React.useState<string | null>(null);
  // Used only when the parent gives no callId. Kept in a ref so every re-run of loadDebrief
  // uses the same id, which lets the call exclude itself and dedupe on save.
  const fallbackCallIdRef = React.useRef<string | null>(null);

  const handleAskQuestion = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const q = currentQuestion.trim();
    if (!q || isAsking) return;

    setIsAsking(true);
    setQaError(null);
    try {
      const resp = await askDebriefQuestion(
        scenarioId,
        q,
        eventLog || [],
        callId
      );
      setQaHistory((prev) => [...prev, { question: q, answer: resp.answer }]);
      setCurrentQuestion("");
    } catch (err: any) {
      setQaError(err.message || "Failed to get answer from Debrief Agent.");
    } finally {
      setIsAsking(false);
    }
  };

  const loadDebrief = React.useCallback(async () => {
    if (preloadedDebrief) {
      setDebriefEval(preloadedDebrief);
      setIsLoading(false);
      return;
    }

    if (!scenarioId) return;
    const hasHistory = Boolean(conversationHistory && conversationHistory.length > 0);
    const hasEvents = Boolean(eventLog && eventLog.length > 0);

    if (!hasHistory && !hasEvents && !callId) {
      setDebriefEval(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    if (!fallbackCallIdRef.current) {
      fallbackCallIdRef.current = `call-${Date.now()}`;
    }
    const debriefCallId = callId || fallbackCallIdRef.current;

    // 1. Fetch deterministic debrief evaluation (milestones & timeline)
    let evalData: DebriefEvaluationResponse | null = null;
    try {
      // Earlier calls only: this call is excluded, so a re-run after save never counts itself.
      const pastSummaries = getPastSummaries(debriefCallId);
      const rawEval = await fetchDebriefEvaluation(scenarioId, eventLog || [], callId, pastSummaries);
      // No earlier calls means nothing can repeat, so drop any repeated-mistakes text.
      evalData = pastSummaries.length > 0 ? rawEval : { ...rawEval, repeated_mistakes: [] };
      setDebriefEval(evalData);

      // Save finished call to browser storage
      savePastCall({
        call_id: debriefCallId,
        date: new Date().toISOString(),
        scenario_id: scenarioId,
        scenario_title:
          scenarioId === "pos_laju_fpx"
            ? "Pos Laju Parcel Tax & Fake Maybank2u FPX"
            : "PDRM Traffic Summons ZIP with Hidden VBS Script",
        // Same clock as the debrief hero: hang-up time from the timeline, else the call timer.
        call_duration: [...(evalData.timeline ?? [])].reverse().find((t) => t.type === "call_ended")?.time_formatted || callDuration || "00:00",
        score: computeCallScore(evalData),
        key_milestone_times: {},
        time_to_key_step: extractKeyMilestoneTime(evalData),
        event_log: eventLog || [],
        debrief: evalData,
        missed_milestones: evalData.milestones.filter((m) => m.status === "missed").map((m) => m.id),
        harmful_advice: evalData.harmful_advice || [],
      });
    } catch (evalErr: any) {
      console.warn("Failed to fetch debrief evaluation:", evalErr);
    }

    setIsLoading(false);
  }, [scenarioId, conversationHistory, callDuration, eventLog, callId, preloadedDebrief]);

  React.useEffect(() => {
    if (isOpen) {
      loadDebrief();
    }
  }, [isOpen, loadDebrief]);

  if (!isOpen) return null;

  const tier = data?.tier_rank || tierFromDebrief(debriefEval);
  // Hang-up time from the timeline (same clock as the timeline), else the call timer.
  const hangUpEvent = [...(debriefEval?.timeline ?? [])].reverse().find((t) => t.type === "call_ended");
  const heroDuration = hangUpEvent?.time_formatted || callDuration;
  const hasRubric = (data?.criteria_breakdown?.length ?? 0) > 0;

  // Certificate is only offered when every milestone in this call was reached.
  const debriefMilestones = debriefEval?.milestones ?? [];
  const reachedMilestones = debriefMilestones.filter((m) => m.status === "reached");
  const allMilestonesReached = debriefMilestones.length > 0 && reachedMilestones.length === debriefMilestones.length;
  // "00:00" is the loadDebrief default, so it counts as unknown.
  const hasCertDuration = !!heroDuration && heroDuration !== "00:00";
  const certSituation = scenarioTitle ? `the "${scenarioTitle}" training call` : "this training call";

  // Tier theme colors
  const getTierTheme = (t: string) => {
    switch (t) {
      case "—":
        return {
          glow: "border-white/15 bg-white/5 text-gray-300",
          badgeColor: "bg-gray-500 text-white font-bold",
          titleColor: "text-gray-300",
        };
      case "SSS":
        return {
          glow: "border-white/10 bg-white/[0.03] text-[#d8bd86]",
          badgeColor: "bg-[#c9a35f] text-black font-extrabold shadow-lg",
          titleColor: "text-[#d8bd86]",
        };
      case "SS":
        return {
          glow: "border-white/10 bg-white/[0.04] text-[#8cc7ad]",
          badgeColor: "bg-[#00a884] text-black font-extrabold shadow-lg",
          titleColor: "text-[#8cc7ad]",
        };
      case "S":
        return {
          glow: "border-white/10 bg-white/[0.04] text-[#8cc7ad]",
          badgeColor: "bg-[#5fae8c] text-black font-bold",
          titleColor: "text-[#8cc7ad]",
        };
      case "A":
        return {
          glow: "border-white/10 bg-white/[0.04] text-[#a8bccb]",
          badgeColor: "bg-[#7f9bb0] text-black font-bold",
          titleColor: "text-[#a8bccb]",
        };
      case "B":
        return {
          glow: "border-white/10 bg-white/[0.04] text-[#d8bd86]",
          badgeColor: "bg-[#c9a35f] text-black font-bold",
          titleColor: "text-[#d8bd86]",
        };
      default:
        return {
          glow: "border-white/10 bg-white/[0.04] text-[#e2a0a0]",
          badgeColor: "bg-[#c97575] text-white font-bold",
          titleColor: "text-[#e2a0a0]",
        };
    }
  };

  const tierTheme = getTierTheme(tier);

  // One flag drives both the hero outcome and the footer. Only S and A count as achieved;
  // B (Partial) and C (Not Achieved) and "—" (no data) show retry first.
  const containmentAchieved = tier === "S" || tier === "A";
  const retryFirst = !containmentAchieved && Boolean(onRetry);
  const heroDurationText = data?.call_duration || heroDuration;
  const showHeroDuration = Boolean(heroDurationText) && heroDurationText !== "00:00";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm animate-in fade-in">
      <div className="relative flex flex-col max-h-[92vh] w-full max-w-xl rounded-3xl border border-white/10 bg-[#121b22] text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 px-6 pt-5 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-semibold text-gray-100">
                Incident Response Debrief
              </h3>
              {phase === "pre_incident" && (
                <span className="rounded-full border border-white/10 px-2 py-0.5 text-xs text-gray-300">
                  Pre-Incident Defense
                </span>
              )}
            </div>
            <p className="mt-0.5 text-sm text-gray-400">
              Call review (training)
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-gray-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-16 space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-[#00a884]" />
              <p className="text-xs text-gray-400">
                Reviewing your call...
              </p>
            </div>
          ) : (!conversationHistory || conversationHistory.length === 0) && !data && !debriefEval ? (
            <div className="rounded-2xl border border-white/10 bg-[#182229] p-8 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#00a884]/20 text-[#00a884]">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h4 className="text-sm font-bold text-gray-200">
                No Call Records Yet
              </h4>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">
                {"Accept Mum's call and guide her through containment. The system will debrief and grade your crisis management upon hangup!"}
              </p>
            </div>
          ) : error && !data && !debriefEval ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-center">
              <AlertTriangle className="h-6 w-6 text-[#e2a0a0] mx-auto mb-2" />
              <p className="text-xs text-[#e2a0a0] font-semibold mb-2">{error}</p>
              <button
                onClick={loadDebrief}
                className="inline-flex items-center space-x-1.5 rounded-lg bg-white/[0.04] px-3 py-1.5 text-xs text-[#e2a0a0] hover:bg-white/[0.04] transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry Evaluation</span>
              </button>
            </div>
          ) : (
            <>
              {/* Tactical Tier Hero Banner (SSS / SS / S / A / B / C) */}
              <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-5">
                <div className="flex items-end gap-4">
                  {/* Grade letter: the largest thing on the page */}
                  <span data-testid="hero-tier" className={`text-6xl font-semibold leading-none tabular-nums ${tierTheme.titleColor}`}>
                    {tier}
                  </span>

                  {/* The only heading in the hero: the outcome in plain words */}
                  <div className="pb-1">
                    <h4 data-testid="hero-outcome" className="text-xl font-semibold text-gray-100">
                      {(data?.containment_status?.match(/\((.*?)\)/)?.[1] || data?.containment_status || TIER_CONTAINMENT_LABEL[tier] || "No Debrief Data")}
                    </h4>
                    {showHeroDuration && (
                      <p className="mt-1 text-sm text-gray-400">
                        {"Duration: "}
                        <span data-testid="hero-duration" className="tabular-nums text-gray-200">{heroDurationText}</span>
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Harmful Advice Alert Banner */}
              {debriefEval?.harmful_advice && debriefEval.harmful_advice.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2">
                  <div className="flex items-center space-x-2 text-[#e2a0a0]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <h4 className="text-sm font-semibold">
                      Harmful Advice Identified
                    </h4>
                  </div>
                  <ul className="space-y-1 pl-6 list-disc text-xs text-gray-300">
                    {debriefEval.harmful_advice.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Repeated Mistakes Alert Banner */}
              {debriefEval?.repeated_mistakes && debriefEval.repeated_mistakes.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2">
                  <div className="flex items-center space-x-2 text-[#d8bd86]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <h4 className="text-sm font-semibold">
                      Repeated from earlier calls
                    </h4>
                  </div>
                  <ul className="space-y-1 pl-6 list-disc text-sm text-gray-200">
                    {debriefEval.repeated_mistakes.map((item, idx) => (
                      <li key={idx} className="leading-relaxed">
                        {cleanRepeatedMistake(item)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Debrief Agent Critique: Key Corrections (2-3 items) */}
              {debriefEval?.critique && debriefEval.critique.length > 0 && (
                <section className="space-y-3">
                  <h4 className="text-base font-semibold text-gray-100">
                    Debrief Critique (Key Corrections)
                  </h4>
                  <div className="space-y-2.5">
                    {debriefEval.critique.map((crit, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-white/10 p-4 space-y-2"
                      >
                        {/* Order: timestamp, mistake, what to do instead, skipped check, source */}
                        <span className="block font-mono text-xs text-gray-400">
                          {crit.time_formatted || "00:00"}
                        </span>
                        <div className="text-[15px] font-medium leading-relaxed text-gray-100">
                          {crit.what_happened}
                        </div>
                        <div className="text-sm leading-relaxed text-gray-200">
                          <span className="font-bold text-[#00a884]">What to do instead: </span>
                          {crit.what_to_do_instead}
                        </div>
                        {crit.skipped_check_result && (
                          <div className="mt-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-2 text-sm text-gray-300">
                            <span className="font-bold text-[#a8bccb]">Skipped check would have shown: </span>
                            {cleanSkippedResult(crit.skipped_check_result)}
                          </div>
                        )}
                        {crit.source && (
                          <details className="text-xs text-gray-400">
                            <summary className="cursor-pointer">Source</summary>
                            <p className="mt-1 italic">{crit.source}</p>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Golden Path Milestones Section (Deterministic) */}
              {debriefEval?.milestones && debriefEval.milestones.length > 0 && (
                <section className="space-y-3">
                  <div className="flex items-baseline justify-between">
                    <h4 className="text-base font-semibold text-gray-100">
                      Golden Path Milestones
                    </h4>
                    <span className="text-sm tabular-nums text-gray-400">
                      {debriefEval.reached_count}/{debriefEval.total_milestones} Reached
                      {debriefEval.late_count > 0 && ` • ${debriefEval.late_count} Late`}
                    </span>
                  </div>

                  <div className="rounded-xl border border-white/10 divide-y divide-white/10">
                    {debriefEval.milestones.map((m) => {
                      const isReached = m.status === "reached";
                      const isLate = m.status === "late";
                      const isMissed = m.status === "missed";

                      return (
                        <div key={m.id} className="px-4 py-3">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start space-x-2">
                              {isReached ? (
                                <CheckCircle2 className="h-4 w-4 text-[#00a884] shrink-0 mt-0.5" />
                              ) : isLate ? (
                                <Clock className="h-4 w-4 text-[#d8bd86] shrink-0 mt-0.5" />
                              ) : (
                                <XCircle className="h-4 w-4 text-[#e2a0a0] shrink-0 mt-0.5" />
                              )}
                              <div>
                                <div className="text-sm font-semibold text-gray-100">{m.goal}</div>
                                {m.details && (
                                  <p className="mt-1 text-sm text-gray-300 leading-relaxed">
                                    {m.details}
                                  </p>
                                )}
                                {m.source && (
                                  <div className="mt-1.5 flex items-center space-x-1 text-xs text-gray-400 italic">
                                    <span className="font-semibold text-gray-500 not-italic">Source:</span>
                                    <span>{m.source}</span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Status Badge */}
                            <div className="shrink-0 text-right">
                              <span
                                className={`text-xs font-semibold tabular-nums ${
                                  isReached ? "text-[#8cc7ad]" : isLate ? "text-[#d8bd86]" : "text-[#e2a0a0]"
                                }`}
                              >
                                {isReached && (
                                  <span>Reached {m.time_formatted ? `at ${m.time_formatted}` : ""}</span>
                                )}
                                {isLate && (
                                  <span>Late {m.time_formatted ? `at ${m.time_formatted}` : ""}</span>
                                )}
                                {isMissed && <span>Missed</span>}
                              </span>
                              {m.deadline_seconds && (
                                <div className="text-xs text-gray-500 font-mono mt-0.5">
                                  Deadline: {Math.floor(m.deadline_seconds / 60)}:{(m.deadline_seconds % 60).toString().padStart(2, "0")}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Count-Up Call Timeline Section */}
              {debriefEval?.timeline && debriefEval.timeline.length > 0 && (
                <section className="space-y-3">
                  <h4 className="text-base font-semibold text-gray-100">
                    Call Timeline (From Call Answer)
                  </h4>

                  <div className="relative border-l border-white/15 ml-1.5 pl-4 space-y-3">
                    {debriefEval.timeline.map((item, idx) => {
                      const isHelper = item.actor === "helper";
                      const isMum = item.actor === "mum";
                      const isHotline = item.actor === "nsrc" || item.actor === "bank";

                      return (
                        <div key={idx} className="relative group">
                          {/* Timeline Dot */}
                          <div
                            className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#121b22] ${
                              isHelper
                                ? "bg-[#00a884]"
                                : isMum
                                ? "bg-[#c9a35f]"
                                : isHotline
                                ? "bg-[#7f9bb0]"
                                : "bg-gray-400"
                            }`}
                          />

                          <div>
                            <div className="flex items-baseline gap-2">
                              <span className="font-mono text-xs text-gray-400">
                                {item.time_formatted}
                              </span>
                              <span
                                className={`text-xs font-semibold capitalize ${
                                  isHelper
                                    ? "text-[#8cc7ad]"
                                    : isMum
                                    ? "text-[#d8bd86]"
                                    : isHotline
                                    ? "text-[#a8bccb]"
                                    : "text-gray-400"
                                }`}
                              >
                                {item.actor}
                              </span>
                            </div>
                            <p className="mt-0.5 text-sm text-gray-200 leading-relaxed">
                              {item.description}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Ask Debrief Agent Question Box (Always Available) */}
              <section className="rounded-xl border border-white/10 p-4 space-y-3">
                <div>
                  <h4 className="text-base font-semibold text-gray-100">
                    Ask Debrief Agent (About This Call)
                  </h4>
                  <p className="mt-0.5 text-xs text-gray-400">
                    Answers come from this call's event log and the golden path.
                  </p>
                </div>

                {/* Q&A History */}
                {qaHistory.length > 0 && (
                  <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                    {qaHistory.map((item, idx) => (
                      <div key={idx} className="space-y-1.5 text-xs">
                        <div className="flex items-start space-x-2">
                          <span className="font-bold text-[#00a884] shrink-0 font-mono">Q:</span>
                          <span className="text-gray-200 font-semibold">{item.question}</span>
                        </div>
                        <div className="rounded-xl border border-white/5 bg-black/40 p-2.5 text-xs text-gray-300 leading-relaxed ml-4">
                          <span className="font-bold text-[#d8bd86] mr-1.5">Debrief Agent:</span>
                          {item.answer}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Question Input Form */}
                <form onSubmit={handleAskQuestion} className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <input
                      type="text"
                      value={currentQuestion}
                      onChange={(e) => setCurrentQuestion(e.target.value)}
                      placeholder="Ask a question about your call..."
                      disabled={isAsking}
                      className="flex-1 rounded-xl border border-white/10 bg-[#0d1418] px-3.5 py-2 text-xs text-white placeholder-gray-500 focus:border-[#00a884] focus:outline-none transition disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={isAsking || !currentQuestion.trim()}
                      className="flex items-center space-x-1.5 rounded-xl bg-[#00a884] px-4 py-2 text-xs font-bold text-black transition hover:bg-[#06cf9c] disabled:opacity-40 disabled:cursor-not-allowed shadow-md shrink-0 cursor-pointer"
                    >
                      {isAsking ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Thinking...</span>
                        </>
                      ) : (
                        <>
                          <Send className="h-3.5 w-3.5" />
                          <span>Ask</span>
                        </>
                      )}
                    </button>
                  </div>
                  {qaError && (
                    <p className="text-xs text-[#e2a0a0] font-medium pl-1">{qaError}</p>
                  )}
                </form>
              </section>

              {/* AI Debrief Tactical Appraisal */}
              {data?.debrief_summary && (
                <div className="rounded-2xl border border-white/10 bg-[#182229] p-3.5">
                  <div className="flex items-center space-x-2 text-base font-semibold text-gray-100 mb-1.5">
                    <Quote className="h-4 w-4 text-[#00a884]" />
                    <span>Tactical After-Action Review</span>
                  </div>
                  <p className="text-sm leading-relaxed text-gray-300">
                    {data.debrief_summary}
                  </p>
                </div>
              )}

              {/* Rubric Criteria Breakdown (Qualitative Badges) */}
              {hasRubric && (
              <div className="space-y-2.5">
                <h4 className="text-base font-semibold text-gray-100">
                  {phase === "pre_incident"
                    ? "Pre-Incident Defense Rubric:"
                    : "Post-Incident Containment Rubric:"}
                </h4>

                <div className="space-y-2">
                  {data?.criteria_breakdown?.map((crit) => {
                    const isExcellent = crit.status === "EXCELLENT" || crit.status === "PASS";
                    const isEffective = crit.status === "EFFECTIVE";
                    const isPartial = crit.status === "PARTIAL";

                    const badgeLabel = isExcellent ? "PASSED" : isEffective ? "EFFECTIVE" : isPartial ? "PARTIAL" : "MISSED";

                    const displayTitle = crit.title.includes("(") ? crit.title.split("(")[1].replace(")", "") : crit.title;

                    return (
                      <div
                        key={crit.id}
                        className={`rounded-2xl border p-3.5 transition ${
                          isExcellent || isEffective
                            ? "border-white/10 bg-white/[0.04]"
                            : isPartial
                            ? "border-white/10 bg-white/[0.04]"
                            : "border-white/10 bg-white/[0.04]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2">
                            {isExcellent || isEffective ? (
                              <CheckCircle2 className="h-4 w-4 text-[#00a884] shrink-0" />
                            ) : isPartial ? (
                              <AlertTriangle className="h-4 w-4 text-[#d8bd86] shrink-0" />
                            ) : (
                              <XCircle className="h-4 w-4 text-[#e2a0a0] shrink-0" />
                            )}
                            <span className="text-xs font-bold text-gray-100">
                              {displayTitle}
                            </span>
                          </div>

                          {/* Qualitative Achievement Badge */}
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                              isExcellent || isEffective
                                ? "bg-white/[0.04] text-[#00a884] border border-white/10"
                                : isPartial
                                ? "bg-white/[0.04] text-[#d8bd86] border border-white/10"
                                : "bg-white/[0.04] text-[#e2a0a0] border border-white/10"
                            }`}
                          >
                            {badgeLabel.charAt(0) + badgeLabel.slice(1).toLowerCase()}
                          </span>
                        </div>

                        <p className="mt-1.5 text-sm text-gray-300 pl-6 leading-relaxed">
                          {crit.feedback}
                        </p>

                        {/* Dialogue quote citation */}
                        {crit.quote && (
                          <div className="mt-2 ml-6 rounded-lg bg-black/40 border border-white/5 px-2.5 py-1 text-xs text-gray-400 italic">
                            <span className="text-gray-500 not-italic font-mono">
                              {"Call Transcript Quote: "}
                            </span>
                            {crit.quote}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
              )}

              {/* Actionable Tips */}
              {data?.actionable_tips && data.actionable_tips.length > 0 && (
                <div className="rounded-2xl border border-white/10 bg-[#182229] p-3.5 space-y-2">
                  <div className="flex items-center space-x-2 text-base font-semibold text-gray-100">
                    <Lightbulb className="h-4 w-4 text-[#d8bd86]" />
                    <span>Defense tips</span>
                  </div>
                  <div className="space-y-1.5 text-sm text-gray-300">
                    {data.actionable_tips.map((tip, idx) => (
                      <div key={idx} className="flex items-start space-x-2">
                        <span className="text-[#00a884] font-bold">•</span>
                        <span className="leading-relaxed">{tip}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#182229] px-6 py-3.5">
          {retryFirst && (
            <button
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-gray-300 hover:bg-white/10 transition"
            >
              Back to chat
            </button>
          )}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            {allMilestonesReached && (
              <button
                onClick={() => {
                  setCertId(`0x${Date.now().toString(16).toUpperCase()}`);
                  setIsCertModalOpen(true);
                }}
                className="flex items-center space-x-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs font-bold text-[#d8bd86] hover:bg-white/[0.04] transition shadow-md active:scale-95 cursor-pointer"
              >
                <Award className="h-4 w-4 text-[#d8bd86]" />
                <span>Generate Defense Certificate</span>
              </button>
            )}
            {retryFirst ? (
              <>
                <button
                  onClick={onRestart}
                  className="rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/10 transition"
                >
                  <span>Choose another scenario</span>
                </button>
                <button
                  onClick={onRetry}
                  className="flex items-center space-x-1.5 rounded-xl bg-[#00a884] px-5 py-2 text-xs font-bold text-black transition hover:bg-[#06cf9c] shadow-lg active:scale-95"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Try this call again</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={onClose}
                  className="rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/10 transition"
                >
                  Back to chat
                </button>
                <button
                  onClick={onRestart}
                  className="flex items-center space-x-1.5 rounded-xl bg-[#00a884] px-5 py-2 text-xs font-bold text-black transition hover:bg-[#06cf9c] shadow-lg active:scale-95"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Choose another scenario</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Training completion certificate modal (not an official document) */}
      {isCertModalOpen && allMilestonesReached && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in select-none">
          <div data-testid="certificate" className="relative w-full max-w-2xl rounded-3xl border-2 border-white/10 bg-white/[0.03] p-6 sm:p-8 text-white flex flex-col justify-between">
            {/* Top Close Button */}
            <button
              onClick={() => setIsCertModalOpen(false)}
              className="absolute top-4 right-4 p-1 rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer print:hidden"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Certificate Header Banner */}
            <div className="text-center space-y-1.5 border-b border-white/10 pb-4">
              <div className="inline-flex items-center space-x-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-mono text-[#d8bd86]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#d8bd86]" />
                <span>Training copy - not an official document</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-[#d8bd86] font-serif">
                Training Completion Certificate
              </h2>
              <p className="text-xs text-gray-400">
                Issued by this simulator. Not an accreditation or official qualification.
              </p>
            </div>

            {/* Certificate Body */}
            <div className="my-5 space-y-4">
              <div className="text-center space-y-1">
                <p className="text-xs text-gray-400 italic">This is proudly awarded to:</p>
                <p className="text-base sm:text-lg font-bold text-[#d8bd86] font-mono">
                  Family Cyber Shield Trainee
                </p>
                <p className="text-xs text-gray-300 leading-relaxed max-w-lg mx-auto pt-1">
                  {`Completed ${certSituation} with all ${debriefMilestones.length} milestones reached${hasCertDuration ? ` in ${heroDuration}` : ""}.`}
                </p>
              </div>

              {/* Performance Metrics Cards */}
              <div className={`grid ${hasCertDuration ? "grid-cols-3" : "grid-cols-2"} gap-2.5 pt-2`}>
                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-center">
                  <span className="text-xs text-gray-400 font-semibold block">
                    Tactical Grade
                  </span>
                  <span className="text-2xl font-black text-[#d8bd86] font-mono mt-0.5 block">
                    Grade {tier}
                  </span>
                  <span className="text-xs text-[#8cc7ad] font-mono">
                    Line Secured
                  </span>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-3 text-center">
                  <span className="text-xs text-gray-400 font-semibold block">
                    Milestones Reached
                  </span>
                  <span className="text-lg sm:text-xl font-black text-[#8cc7ad] font-mono mt-0.5 block">
                    {reachedMilestones.length}/{debriefMilestones.length}
                  </span>
                  <span className="text-xs text-[#8cc7ad] font-mono">
                    From this call's debrief
                  </span>
                </div>

                {hasCertDuration && (
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3 text-center">
                    <span className="text-xs text-gray-400 font-semibold block">
                      Call Duration
                    </span>
                    <span className="text-lg sm:text-xl font-black text-gray-200 font-mono mt-0.5 block">
                      {heroDuration}
                    </span>
                    <span className="text-xs text-[#a8bccb] font-mono">
                      From call log
                    </span>
                  </div>
                )}
              </div>

              {/* Milestones actually reached in this call (from debrief data) */}
              <div className="rounded-2xl border border-white/10 bg-black/40 p-3.5 space-y-1.5 text-xs">
                <span className="text-xs font-bold text-gray-400 block mb-1">
                  Milestones Reached In This Call:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-gray-300">
                  {reachedMilestones.map((m) => (
                    <div key={m.id} className="flex items-start space-x-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#00a884] shrink-0 mt-px" />
                      <span>{m.goal}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Certificate Footer Stamp & Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-between border-t border-white/10 pt-4 gap-3">
              <div className="text-left text-xs text-gray-400 font-mono space-y-0.5">
                <div className="text-[#d8bd86] font-semibold">Certificate ID: {certId}</div>
                <div>Anti-Scam Simulator • Training copy</div>
              </div>

              <div className="flex items-center space-x-2 print:hidden">
                <button
                  onClick={() => window.print()}
                  className="flex items-center space-x-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/20 transition cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  onClick={() => setIsCertModalOpen(false)}
                  className="rounded-xl bg-[#00a884] px-4 py-2 text-xs font-bold text-black hover:bg-[#06cf9c] transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

