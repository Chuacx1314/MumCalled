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
  type DebriefMilestoneResult,
} from "../../services/api";
import type { CallEventItem } from "../../services/api";
import { stripAudioTags } from "../../utils/audioTags";
import {
  savePastCall,
  computeCallScore,
  extractKeyMilestoneTime,
  getPastSummaries,
} from "../../services/pastCallsService";
import { momentToBeat, tierLabel } from "../../utils/debriefScore";
import { formatRM } from "../../utils/money";
import { ExpertDemoView } from "./ExpertDemoView";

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
const TIMELINE_ACTOR_LABELS: Record<string, string> = {
  nsrc: "997",
  bank: "Bank",
  mum: "Mum",
  helper: "Helper",
  system: "System",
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

const computeMoneyLost = (
  debrief: DebriefEvaluationResponse | null,
  events?: CallEventItem[]
): number => {
  let total = 0;
  if (events && events.length > 0) {
    for (const e of events) {
      if (typeof (e.payload as any)?.cost === "number") total += (e.payload as any).cost;
      else if (typeof (e.payload as any)?.money_lost === "number") total += (e.payload as any).money_lost;
      else if (typeof (e.payload as any)?.amount === "number") total += (e.payload as any).amount;
    }
  }
  if (debrief?.timeline) {
    for (const t of debrief.timeline) {
      if (typeof (t.payload as any)?.cost === "number") total = Math.max(total, (t.payload as any).cost);
      else if (typeof (t.payload as any)?.money_lost === "number") total = Math.max(total, (t.payload as any).money_lost);
      else if (typeof (t.payload as any)?.amount === "number") total = Math.max(total, (t.payload as any).amount);
    }
  }
  return total;
};

const usePrefersReducedMotion = () => {
  const [prefersReducedMotion, setPrefersReducedMotion] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.("change", handler);
    return () => mq.removeEventListener?.("change", handler);
  }, []);

  return prefersReducedMotion;
};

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
  const prefersReducedMotion = usePrefersReducedMotion();

  // Legacy grade scorecard: the /api/grade fallback was removed, so this stays null.
  const [data] = React.useState<GradeResponse | null>(null);
  const [debriefEval, setDebriefEval] = React.useState<DebriefEvaluationResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [isCertModalOpen, setIsCertModalOpen] = React.useState<boolean>(false);
  const [isExpertDemoOpen, setIsExpertDemoOpen] = React.useState<boolean>(false);
  // Certificate ID is set once when the certificate opens, so re-renders keep it.
  const [certId, setCertId] = React.useState<string>("");
  const [qaHistory, setQaHistory] = React.useState<Array<{ question: string; answer: string }>>([]);
  const [currentQuestion, setCurrentQuestion] = React.useState<string>("");
  const [isAsking, setIsAsking] = React.useState<boolean>(false);
  const [qaError, setQaError] = React.useState<string | null>(null);

  // Scrubber & timeline interactive state
  const [scrubberTime, setScrubberTime] = React.useState<number>(0);
  const [selectedEventIndex, setSelectedEventIndex] = React.useState<number>(0);
  const eventRefs = React.useRef<(HTMLDivElement | null)[]>([]);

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
      setError("We could not review this call. Try again.");
    }

    setIsLoading(false);
  }, [scenarioId, conversationHistory, callDuration, eventLog, callId, preloadedDebrief]);

  React.useEffect(() => {
    if (isOpen) {
      loadDebrief();
    }
  }, [isOpen, loadDebrief]);

  // Certificate focus: move focus into the certificate on open, back to its trigger on close.
  const certTriggerRef = React.useRef<HTMLButtonElement | null>(null);
  const certPanelRef = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (isCertModalOpen) {
      certPanelRef.current?.focus();
    } else {
      certTriggerRef.current?.focus();
    }
  }, [isCertModalOpen]);

  const timelineEvents = debriefEval?.timeline ?? [];
  const maxTimelineMs = React.useMemo(() => {
    let max = 0;
    for (const e of timelineEvents) {
      if (typeof e.t_ms === "number" && e.t_ms > max) max = e.t_ms;
    }
    return max;
  }, [timelineEvents]);

  // Reset selected event when timeline changes
  React.useEffect(() => {
    if (timelineEvents.length > 0) {
      setSelectedEventIndex(0);
      setScrubberTime(timelineEvents[0]?.t_ms || 0);
    }
  }, [timelineEvents]);

  // Scroll highlighted event into view smoothly
  React.useEffect(() => {
    if (selectedEventIndex >= 0 && eventRefs.current[selectedEventIndex]) {
      eventRefs.current[selectedEventIndex]?.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "nearest",
      });
    }
  }, [selectedEventIndex, prefersReducedMotion]);

  const handleScrubberChange = (val: number) => {
    setScrubberTime(val);
    if (timelineEvents.length === 0) return;
    let bestIdx = 0;
    for (let i = 0; i < timelineEvents.length; i++) {
      if (timelineEvents[i].t_ms <= val) {
        bestIdx = i;
      } else {
        break;
      }
    }
    setSelectedEventIndex(bestIdx);
  };

  const handleMilestoneClick = (m: DebriefMilestoneResult) => {
    if (m.t_ms != null && timelineEvents.length > 0) {
      setScrubberTime(m.t_ms);
      let bestIdx = 0;
      for (let i = 0; i < timelineEvents.length; i++) {
        if (timelineEvents[i].t_ms <= m.t_ms) {
          bestIdx = i;
        } else {
          break;
        }
      }
      setSelectedEventIndex(bestIdx);
    }
  };

  // Score count-up animation
  const computedScore = React.useMemo(() => {
    if (!debriefEval) return null;
    return computeCallScore(debriefEval);
  }, [debriefEval]);

  const [displayScore, setDisplayScore] = React.useState<number | null>(null);

  React.useEffect(() => {
    if (!debriefEval || computedScore === null) {
      setDisplayScore(null);
      return;
    }

    if (prefersReducedMotion) {
      setDisplayScore(computedScore);
      return;
    }

    let rafId: number;
    const startTime = performance.now();
    const duration = 900;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Ease-out cubic: 1 - (1 - t)^3
      const easeOut = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(easeOut * computedScore);
      setDisplayScore(current);

      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplayScore(computedScore);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [debriefEval, computedScore, prefersReducedMotion]);

  if (!isOpen) return null;

  const tier = data?.tier_rank || tierLabel(computedScore);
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

  // Tier theme colors: S and A are the green status, B amber, C red, no tier neutral.
  const getTierTheme = (t: string) => {
    switch (t) {
      case "—":
        return { titleColor: "text-gray-300" };
      case "S":
      case "A":
        return { titleColor: "text-[#8cc7ad]" };
      case "B":
        return { titleColor: "text-[#d8bd86]" };
      default:
        return { titleColor: "text-[#e2a0a0]" };
    }
  };

  const tierTheme = getTierTheme(tier);

  // One flag drives both the hero outcome and the footer. Only S and A count as achieved;
  // B (Partial) and C (Not Achieved) and "—" (no data) show retry first.
  const containmentAchieved = tier === "S" || tier === "A";
  const retryFirst = !containmentAchieved && Boolean(onRetry);
  const heroDurationText = data?.call_duration || heroDuration;
  const showHeroDuration = Boolean(heroDurationText) && heroDurationText !== "00:00";

  const totalMoneyLost = computeMoneyLost(debriefEval, eventLog);
  const moneyLostText = totalMoneyLost > 0 ? `${formatRM(totalMoneyLost)} lost` : "No money lost";

  const beat = momentToBeat(debriefEval?.milestones);
  const beatGoal = beat?.goal;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm animate-in fade-in">
      <style>{`
        @keyframes tickIn {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes flipIn {
          from {
            opacity: 0;
            transform: perspective(600px) rotateX(90deg);
          }
          to {
            opacity: 1;
            transform: perspective(600px) rotateX(0deg);
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-tick-in, .animate-flip-in {
            animation: none !important;
            transform: none !important;
            opacity: 1 !important;
          }
        }
      `}</style>
      <div className="relative flex flex-col max-h-[92vh] w-full max-w-xl lg:max-w-6xl rounded-3xl border border-white/10 bg-[#111b21] text-white shadow-2xl overflow-hidden select-text">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-white/10 px-6 pt-5 pb-4">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold text-gray-100">
              Incident Response Debrief
            </h3>
            <p className="mt-0.5 text-sm text-gray-400">
              {phase === "pre_incident" && (
                <>
                  <span>Pre-Incident Defense</span>
                  {" · "}
                </>
              )}
              {scenarioTitle && `${scenarioTitle} · `}
              Call review (training)
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-400 hover:bg-white/10 hover:text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-7">
          {isLoading ? (
            <div role="status" aria-live="polite" className="flex flex-col items-center justify-center py-16 space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-[#00a884]" />
              <p className="text-sm text-gray-300">
                Reviewing your call...
              </p>
            </div>
          ) : (!conversationHistory || conversationHistory.length === 0) && !data && !debriefEval && !error ? (
            <div className="rounded-2xl border border-white/10 bg-[#182229] p-8 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#00a884]/20 text-[#00a884]">
                <ShieldCheck className="h-6 w-6" />
              </div>
              <h4 className="text-sm font-bold text-gray-200">
                No Call Records Yet
              </h4>
              <p className="text-xs text-gray-400 max-w-sm mx-auto">
                No call has been reviewed yet.
              </p>
            </div>
          ) : error && !data && !debriefEval ? (
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-center">
              <AlertTriangle className="h-6 w-6 text-[#e2a0a0] mx-auto mb-2" />
              <p role="alert" className="text-xs text-[#e2a0a0] font-semibold mb-2">{error}</p>
              <button
                onClick={loadDebrief}
                className="inline-flex h-11 items-center space-x-1.5 rounded-lg bg-[#00a884] px-4 text-xs font-bold text-black hover:bg-[#06cf9c] transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry</span>
              </button>
            </div>
          ) : (
            <>
              {/* Tactical Tier Hero Banner (SSS / SS / S / A / B / C) & Score */}
              <div className="flex items-end justify-between gap-4 border-b border-white/10 pb-5">
                <div className="flex items-end gap-4">
                  {/* Grade letter: the largest thing on the page */}
                  <span data-testid="hero-tier" className={`text-6xl font-semibold leading-none tabular-nums ${tierTheme.titleColor}`}>
                    {tier}
                  </span>

                  {/* Outcome and factual details */}
                  <div className="min-w-0 break-words pb-1">
                    <h4 data-testid="hero-outcome" className="text-xl font-semibold text-gray-100">
                      {(data?.containment_status?.match(/\((.*?)\)/)?.[1] || data?.containment_status || TIER_CONTAINMENT_LABEL[tier] || "No Debrief Data")}
                    </h4>
                    {showHeroDuration && (
                      <p className="mt-1 text-sm text-gray-400">
                        {"Duration: "}
                        <span data-testid="hero-duration" className="tabular-nums text-gray-200">{heroDurationText}</span>
                      </p>
                    )}
                    <p className="mt-1 text-xs text-gray-400">
                      {moneyLostText}
                    </p>
                  </div>
                </div>

                {/* Score counting up from 0 to computeDebriefScore over 900ms */}
                <div className="text-right">
                  <div className="flex items-baseline justify-end gap-1">
                    <span
                      data-testid="debrief-score"
                      className="text-4xl font-bold tabular-nums text-gray-100"
                    >
                      {displayScore === null ? "—" : displayScore}
                    </span>
                    {displayScore !== null && (
                      <span className="text-xs text-gray-400 font-medium">/100</span>
                    )}
                  </div>
                  <span className="text-[11px] text-gray-500 uppercase tracking-wider block mt-0.5">
                    Score
                  </span>
                </div>
              </div>

              {/* Repeated Mistakes Alert Banner */}
              {debriefEval?.repeated_mistakes && debriefEval.repeated_mistakes.length > 0 && (
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-3.5 space-y-2">
                  <div className="flex items-center space-x-2 text-[#d8bd86]">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <h4 className="text-base font-semibold">
                      Repeated from earlier calls
                    </h4>
                  </div>
                  <ul className="divide-y divide-white/10 text-sm text-gray-200">
                    {debriefEval.repeated_mistakes.map((item, idx) => (
                      <li key={idx} className="py-2 leading-relaxed">
                        {cleanRepeatedMistake(item)}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Three Panels Side by Side (Desktop >= 1024px) / Stacked (< 1024px) */}
              <div className="flex flex-col lg:flex-row gap-6">
                {/* 1. Call timeline (left, 34%) */}
                <section
                  role="region"
                  aria-label="Call timeline"
                  className="w-full lg:w-[34%] space-y-3 flex flex-col"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-base font-semibold text-gray-100">
                      Call Timeline
                    </h4>
                  </div>

                  {/* Scrubber */}
                  {timelineEvents.length > 0 && (
                    <div className="rounded-xl border border-white/10 bg-[#182229] p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-xs text-gray-400 font-mono">
                        <span>Scrub timeline</span>
                        <span>Time: {timelineEvents[selectedEventIndex]?.time_formatted || "00:00"}</span>
                      </div>
                      <input
                        type="range"
                        aria-label="Scrub timeline"
                        min={0}
                        max={maxTimelineMs || 100}
                        value={scrubberTime}
                        onChange={(e) => handleScrubberChange(Number(e.target.value))}
                        className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-[#00a884]"
                      />
                    </div>
                  )}

                  {/* Timeline events vertical list */}
                  {timelineEvents.length > 0 ? (
                    <div className="relative border-l border-white/10 ml-2 pl-3 space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                      {timelineEvents.map((item, idx) => {
                        const isHelper = item.actor === "helper";
                        const isMum = item.actor === "mum";
                        const isHotline = item.actor === "nsrc" || item.actor === "bank";
                        const isSelected = idx === selectedEventIndex;

                        return (
                          <div
                            key={idx}
                            ref={(el) => {
                              eventRefs.current[idx] = el;
                            }}
                            aria-current={isSelected ? "true" : undefined}
                            onClick={() => {
                              setSelectedEventIndex(idx);
                              setScrubberTime(item.t_ms);
                            }}
                            className={`group relative rounded-xl p-2.5 transition cursor-pointer select-text ${
                              isSelected
                                ? "border-l-2 border-[#00a884] bg-[#182229]"
                                : "border-l-2 border-transparent hover:bg-white/[0.02]"
                            }`}
                          >
                            {/* Dot on the rail */}
                            <div
                              className={`absolute -left-[18px] top-4 h-2.5 w-2.5 rounded-full border-2 border-[#111b21] ${
                                isSelected
                                  ? "bg-[#00a884] ring-2 ring-[#00a884]/40"
                                  : isHelper
                                  ? "bg-[#00a884]"
                                  : isMum
                                  ? "bg-[#d8bd86]"
                                  : isHotline
                                  ? "bg-[#7f9bb0]"
                                  : "bg-gray-400"
                              }`}
                            />

                            <div className="flex items-baseline gap-2">
                              <span className="font-mono text-[12px] text-gray-400">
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
                                {TIMELINE_ACTOR_LABELS[item.actor] ?? item.actor}
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-gray-200 leading-relaxed">
                              {item.actor === "mum" ? stripAudioTags(item.description) : item.description}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-white/10 bg-[#182229] p-4 text-xs text-gray-400">
                      No timeline events recorded.
                    </div>
                  )}
                </section>

                {/* 2. Golden path (middle, 33%) */}
                <section
                  role="region"
                  aria-label="Golden path"
                  className="w-full lg:w-[33%] space-y-3 flex flex-col"
                >
                  <div className="flex items-baseline justify-between">
                    <h4 className="text-base font-semibold text-gray-100">
                      Golden Path Milestones
                    </h4>
                    {debriefEval && (
                      <span className="text-sm tabular-nums text-gray-400">
                        {debriefEval.reached_count}/{debriefEval.total_milestones} Reached
                        {debriefEval.late_count > 0 && ` • ${debriefEval.late_count} Late`}
                      </span>
                    )}
                  </div>

                  {debriefMilestones.length > 0 ? (
                    <div className="space-y-2.5 max-h-[480px] overflow-y-auto pr-1">
                      {debriefMilestones.map((m, idx) => {
                        const isReached = m.status === "reached";
                        const isLate = m.status === "late";
                        const isMissed = m.status === "missed";

                        return (
                          <button
                            key={m.id}
                            type="button"
                            aria-label={m.goal}
                            onClick={() => handleMilestoneClick(m)}
                            className="w-full text-left rounded-xl border border-white/10 bg-[#182229] p-3.5 transition hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 cursor-pointer animate-tick-in select-text"
                            style={
                              prefersReducedMotion
                                ? { opacity: 1 }
                                : {
                                    animation: `tickIn 220ms ease-out forwards`,
                                    animationDelay: `${idx * 120}ms`,
                                    opacity: 0,
                                  }
                            }
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-start space-x-2">
                                {isReached ? (
                                  <CheckCircle2 className="h-4 w-4 text-[#00a884] shrink-0 mt-0.5" />
                                ) : isLate ? (
                                  <Clock className="h-4 w-4 text-[#f5b74a] shrink-0 mt-0.5" />
                                ) : (
                                  <XCircle className="h-4 w-4 text-[#ff6b6b] shrink-0 mt-0.5" />
                                )}
                                <div>
                                  <div className="text-sm font-semibold text-gray-100">{m.goal}</div>
                                  {m.details && (
                                    <p className="mt-1 text-xs text-gray-300 leading-relaxed">
                                      {m.details}
                                    </p>
                                  )}
                                  {m.source && (
                                    <div className="mt-1.5 flex items-center space-x-1 text-xs text-gray-400">
                                      <span className="font-semibold">Source:</span>
                                      <span>{m.source}</span>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Status Badge */}
                              <div className="shrink-0 text-right">
                                <span
                                  className={`text-xs font-semibold tabular-nums ${
                                    isReached ? "text-[#00a884]" : isLate ? "text-[#f5b74a]" : "text-[#ff6b6b]"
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
                                {m.deadline_seconds != null && m.deadline_seconds > 0 && (
                                  <div className="text-xs text-gray-400 font-mono mt-0.5">
                                    Deadline: {Math.floor(m.deadline_seconds / 60)}:{(m.deadline_seconds % 60).toString().padStart(2, "0")}
                                  </div>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-white/10 bg-[#182229] p-4 text-xs text-gray-400">
                      No milestones recorded.
                    </div>
                  )}
                </section>

                {/* 3. Key corrections (right, 33%) */}
                <section
                  role="region"
                  aria-label="Key corrections"
                  className="w-full lg:w-[33%] space-y-3 flex flex-col"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="text-base font-semibold text-gray-100">
                      Debrief Critique (Key Corrections)
                    </h4>
                  </div>

                  <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
                    {/* Harmful Advice Alert Banner at Top */}
                    {debriefEval?.harmful_advice && debriefEval.harmful_advice.length > 0 && (
                      <div className="rounded-xl border border-[#ff6b6b]/60 bg-red-950/20 p-3.5 space-y-2">
                        <div className="flex items-center space-x-2 text-[#ff6b6b]">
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

                    {/* Critique Cards */}
                    {debriefEval?.critique && debriefEval.critique.length > 0 ? (
                      debriefEval.critique.map((crit, idx) => {
                        const milestonesFinishMs =
                          debriefMilestones.length > 0
                            ? (debriefMilestones.length - 1) * 120 + 220
                            : 0;
                        const delayMs = milestonesFinishMs + idx * 150;

                        return (
                          <div
                            key={idx}
                            className="rounded-xl border border-white/10 bg-[#182229] p-3.5 space-y-2 animate-flip-in select-text"
                            style={
                              prefersReducedMotion
                                ? { opacity: 1 }
                                : {
                                    animation: `flipIn 260ms ease-out forwards`,
                                    animationDelay: `${delayMs}ms`,
                                    opacity: 0,
                                    transformOrigin: "top",
                                  }
                            }
                          >
                            {/* Time chip */}
                            <span className="font-mono text-[12px] text-gray-400 block">
                              {crit.time_formatted || "00:00"}
                            </span>

                            {/* What happened */}
                            <div>
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-0.5">
                                What happened
                              </div>
                              <div className="text-sm font-medium leading-relaxed text-gray-100">
                                {crit.what_happened}
                              </div>
                            </div>

                            {/* Do instead */}
                            <div>
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#00a884] mb-0.5">
                                Do instead
                              </div>
                              <div className="text-sm leading-relaxed text-gray-200">
                                <span className="font-bold text-[#00a884]">What to do instead: </span>
                                {crit.what_to_do_instead}
                              </div>
                            </div>

                            {/* Skipped check result */}
                            {crit.skipped_check_result && (
                              <div className="mt-1.5 rounded-xl border border-white/10 bg-white/[0.04] p-2 text-sm text-gray-300">
                                <span className="font-bold text-[#a8bccb]">
                                  Skipped check would have shown:{" "}
                                </span>
                                {cleanSkippedResult(crit.skipped_check_result)}
                              </div>
                            )}

                            {/* Source in 11px muted */}
                            {crit.source && (
                              <div className="text-[11px] text-gray-400 italic">
                                {crit.source}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      !debriefEval?.harmful_advice?.length && (
                        <div className="rounded-xl border border-white/10 bg-[#182229] p-4 text-xs text-gray-400">
                          No critique items recorded.
                        </div>
                      )
                    )}
                  </div>
                </section>
              </div>

              {/* Ask Debrief Agent Question Box (Always Available) */}
              <section className="rounded-xl border border-white/10 bg-[#182229] p-4 space-y-3">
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
                  <div className="space-y-3">
                    {qaHistory.map((item, idx) => (
                      <div key={idx} className="space-y-1.5 text-sm">
                        <div className="flex items-start space-x-2">
                          <span className="font-bold text-[#00a884] shrink-0 font-mono">Q:</span>
                          <span className="text-gray-200 font-semibold">{item.question}</span>
                        </div>
                        <div className="rounded-xl border border-white/5 bg-black/40 p-2.5 text-sm text-gray-300 leading-relaxed ml-4">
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
                      aria-label="Question about this call"
                      value={currentQuestion}
                      onChange={(e) => {
                        setCurrentQuestion(e.target.value);
                        setQaError(null);
                      }}
                      placeholder="Ask a question about your call..."
                      disabled={isAsking}
                      className="flex-1 rounded-xl border border-white/10 bg-[#0d1418] px-3.5 py-2 text-xs text-white placeholder-gray-500 focus:border-[#00a884] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 transition disabled:opacity-50"
                    />
                    <button
                      type="submit"
                      disabled={isAsking || !currentQuestion.trim()}
                      className="flex items-center space-x-1.5 rounded-xl bg-[#00a884] px-4 py-2 text-xs font-bold text-black transition hover:bg-[#06cf9c] disabled:opacity-40 disabled:cursor-not-allowed shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60"
                    >
                      {isAsking ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span role="status">Thinking...</span>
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
                    <p role="alert" className="text-sm text-[#e2a0a0] font-medium pl-1">{qaError}</p>
                  )}
                </form>
              </section>

              {/* Rubric Criteria Breakdown (Qualitative Badges) */}
              {hasRubric && (
                <div className="space-y-2.5">
                  <h4 className="text-base font-semibold text-gray-100">
                    {phase === "pre_incident"
                      ? "Pre-Incident Defense Rubric"
                      : "Post-Incident Containment Rubric"}
                  </h4>

                  <div className="rounded-xl border border-white/10 divide-y divide-white/10 bg-[#182229]">
                    {data?.criteria_breakdown?.map((crit) => {
                      const isExcellent = crit.status === "EXCELLENT" || crit.status === "PASS";
                      const isEffective = crit.status === "EFFECTIVE";
                      const isPartial = crit.status === "PARTIAL";

                      const badgeLabel = isExcellent ? "PASSED" : isEffective ? "EFFECTIVE" : isPartial ? "PARTIAL" : "MISSED";

                      const displayTitle = crit.title.includes("(") ? crit.title.split("(")[1].replace(")", "") : crit.title;

                      return (
                        <div key={crit.id} className="px-4 py-3">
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
              className="min-h-11 rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60"
            >
              Back to chat
            </button>
          )}
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <button
              onClick={() => setIsExpertDemoOpen(true)}
              className="flex min-h-11 items-center space-x-1.5 rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 active:scale-95 cursor-pointer"
            >
              <span>Watch the expert</span>
            </button>
            {allMilestonesReached && (
              <button
                ref={certTriggerRef}
                onClick={() => {
                  setCertId(`0x${Date.now().toString(16).toUpperCase()}`);
                  setIsCertModalOpen(true);
                }}
                className="flex min-h-11 items-center space-x-1.5 rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 active:scale-95 cursor-pointer"
              >
                <Award className="h-4 w-4" />
                <span>Training certificate</span>
              </button>
            )}
            {retryFirst ? (
              <>
                <button
                  onClick={onRestart}
                  className="min-h-11 rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60"
                >
                  <span>Choose another scenario</span>
                </button>
                <button
                  onClick={onRetry}
                  aria-label="Try again"
                  className="flex min-h-11 items-center space-x-1.5 rounded-xl bg-[#00a884] px-5 py-2 text-xs font-bold text-black transition hover:bg-[#06cf9c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 active:scale-95 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                  <span>{beatGoal ? `Retry — beat: ${beatGoal}` : "Try again"}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={onClose}
                  className="min-h-11 rounded-xl border border-white/20 px-4 py-2 text-xs font-bold text-gray-200 hover:bg-white/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60"
                >
                  Back to chat
                </button>
                <button
                  onClick={onRestart}
                  className="flex min-h-11 items-center space-x-1.5 rounded-xl bg-[#00a884] px-5 py-2 text-xs font-bold text-black transition hover:bg-[#06cf9c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 active:scale-95"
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
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in">
          <div
            ref={certPanelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cert-title"
            data-testid="certificate"
            className="relative w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-3xl border-2 border-white/10 bg-white/[0.03] p-6 sm:p-8 text-white flex flex-col justify-between select-text focus:outline-none"
          >
            {/* Top Close Button */}
            <button
              onClick={() => setIsCertModalOpen(false)}
              aria-label="Close certificate"
              className="absolute top-4 right-4 inline-flex h-11 w-11 items-center justify-center rounded-full text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 print:hidden"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Certificate Header Banner */}
            <div className="text-center space-y-1.5 border-b border-white/10 pb-4">
              <div className="inline-flex items-center space-x-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-xs font-mono text-[#d8bd86]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#d8bd86]" />
                <span>Training copy</span>
              </div>
              <h2 id="cert-title" className="text-xl sm:text-2xl font-bold text-gray-100">
                Training Completion Certificate
              </h2>
              <p className="text-xs text-gray-400">
                Issued by this simulator. Not an official document, accreditation or qualification.
              </p>
            </div>

            {/* Certificate Body */}
            <div className="my-5 space-y-4">
              <div className="text-center space-y-1">
                <p className="text-base sm:text-lg font-bold text-[#d8bd86] font-mono">
                  Family Cyber Shield Trainee
                </p>
                <p className="text-xs text-gray-300 leading-relaxed max-w-lg mx-auto pt-1">
                  {`Completed ${certSituation}${hasCertDuration ? ` in ${heroDuration}` : ""}.`}
                </p>
              </div>

              {/* Performance Metrics Cards */}
              <div className="divide-y divide-white/10 border-y border-white/10">
                <div className="flex items-center justify-between gap-4 py-3">
                  <div className="space-y-0.5">
                    <p className="text-xs text-gray-400 font-semibold">Tactical Grade</p>
                    <p className="text-xs text-[#8cc7ad] font-mono">Line Secured</p>
                  </div>
                  <p className="text-2xl font-black text-[#d8bd86] font-mono">Grade {tier}</p>
                </div>

                <div className="flex items-center justify-between gap-4 py-3">
                  <div className="space-y-0.5">
                    <p className="text-xs text-gray-400 font-semibold">Milestones Reached</p>
                    <p className="text-xs text-[#8cc7ad] font-mono">From this call's debrief</p>
                  </div>
                  <p className="text-lg sm:text-xl font-black text-[#8cc7ad] font-mono">
                    {reachedMilestones.length}/{debriefMilestones.length}
                  </p>
                </div>

                {hasCertDuration && (
                  <div className="flex items-center justify-between gap-4 py-3">
                    <div className="space-y-0.5">
                      <p className="text-xs text-gray-400 font-semibold">Call Duration</p>
                      <p className="text-xs text-[#a8bccb] font-mono">From call log</p>
                    </div>
                    <p className="text-lg sm:text-xl font-black text-gray-200 font-mono">{heroDuration}</p>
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
                <div className="text-gray-300">Certificate ID: {certId}</div>
                <div>Anti-Scam Simulator • Training copy</div>
              </div>

              <div className="flex w-full sm:w-auto items-center gap-2 print:hidden">
                <button
                  onClick={() => window.print()}
                  className="flex min-h-11 flex-1 sm:flex-none items-center justify-center space-x-1.5 rounded-xl bg-[#00a884] px-5 py-2 text-xs font-bold text-black hover:bg-[#06cf9c] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 active:scale-95"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  onClick={() => setIsCertModalOpen(false)}
                  className="min-h-11 flex-1 sm:flex-none rounded-xl px-4 py-2 text-xs font-bold text-gray-300 hover:text-white hover:bg-white/10 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Expert walkthrough view */}
      {isExpertDemoOpen && (
        <ExpertDemoView
          scenarioId={scenarioId}
          helperTimeline={eventLog ?? []}
          onClose={() => setIsExpertDemoOpen(false)}
        />
      )}
    </div>
  );
};
