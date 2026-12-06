import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { X } from "lucide-react";
import {
  type CallEventItem,
  type ExpertStep,
  type ExpertToolType,
} from "../../services/api";
import { loadExpertScriptDeduped } from "../../utils/expertScriptLoader";
import { audioManager } from "../../utils/audioEffects";
import { createSpeechQueue, type SpeechQueue } from "../../utils/speechQueue";
import {
  initialExpertPlayer,
  expertPlayerReducer,
  type ExpertPlayerState,
  type ExpertPlayerAction,
  type ExpertPlayerStatus,
} from "../../utils/expertPlayer";
import { useExpertInterrupt } from "../../utils/useExpertInterrupt";
import { useActionRunner, type ActionRunnerTiming } from "../../utils/useActionRunner";
import { actionsForStep, type ExpertAction } from "../../utils/expertActions";
import { MockBrowserView } from "./MockBrowserModal";
import { SpotlightOverlay } from "./SpotlightOverlay";
import { ExpertCallStage, type ExpertCallMessage } from "./ExpertCallStage";

export interface ExpertDemoViewProps {
  scenarioId: string;
  helperTimeline?: CallEventItem[];
  onClose: () => void;
  takeover?: boolean;
  timing?: Partial<ActionRunnerTiming>;
}

type Action =
  | ExpertPlayerAction
  | { type: "load"; steps: ExpertStep[] };

function playerReducer(
  state: ExpertPlayerState<ExpertStep>,
  action: Action
): ExpertPlayerState<ExpertStep> {
  if (action.type === "load") {
    return initialExpertPlayer(action.steps);
  }
  if (state.status === "done") {
    if (action.type === "resume") {
      if (state.steps.length === 0) return state;
      const index = state.index >= state.steps.length - 1 ? 0 : state.index;
      return { ...state, index, status: "playing" };
    }
    if (action.type === "prev") {
      if (state.steps.length === 0) return state;
      return { ...state, index: Math.max(0, state.index - 1), status: "playing" };
    }
    if (action.type === "next") {
      if (state.steps.length === 0) return state;
      const index = state.index >= state.steps.length - 1 ? 0 : state.index + 1;
      return { ...state, index, status: "playing" };
    }
  }
  return expertPlayerReducer(state, action);
}

function formatTime(t_ms?: number): string {
  if (typeof t_ms !== "number" || isNaN(t_ms)) return "00:00";
  const totalSeconds = Math.max(0, Math.floor(t_ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function getEventLabel(item: CallEventItem): string {
  if (!item) return "Event";

  // Message events: You: <text> (actor helper) / Mum: <text> (actor mum or victim)
  if (
    item.type === "message" ||
    item.type === "hotline_message" ||
    (!item.type && (typeof item.payload === "string" || item.payload?.text || item.payload?.say))
  ) {
    let speaker = "You";
    const rawActor =
      item.actor ||
      item.payload?.role ||
      item.payload?.sender ||
      item.payload?.from ||
      "";
    const actor = String(rawActor).toLowerCase();
    if (actor === "mum" || actor === "victim") {
      speaker = "Mum";
    } else if (actor === "helper" || actor === "player" || actor === "user") {
      speaker = "You";
    } else if (actor === "nsrc") {
      speaker = "NSRC";
    } else if (actor === "bank") {
      speaker = "Bank";
    } else if (actor === "pdrm") {
      speaker = "PDRM";
    } else if (actor === "bnm") {
      speaker = "BNM";
    } else if (rawActor) {
      speaker = String(rawActor).charAt(0).toUpperCase() + String(rawActor).slice(1);
    }

    const rawText =
      typeof item.payload === "string"
        ? item.payload
        : item.payload?.text ??
          item.payload?.message ??
          item.payload?.content ??
          item.payload?.say ??
          "";
    const text = String(rawText)
      .replace(/\[([a-z]+(?: [a-z]+)?)\]/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    return text ? `${speaker}: ${text}` : speaker;
  }

  // Dial events: Dialled <number>
  if (item.type === "dial" || ((item.payload?.number || item.payload?.target) && (!item.type || item.type === "call_started"))) {
    const dest = item.payload?.number || item.payload?.target;
    return dest ? `Dialled ${dest}` : "Dialled";
  }

  // Call ended events
  if (item.type === "call_ended") {
    const rawActor = item.actor || item.payload?.by || "";
    const actor = String(rawActor).toLowerCase();
    const reason = item.payload?.reason ? String(item.payload.reason).toLowerCase() : "";

    if (actor === "mum" || actor === "victim") {
      if (reason === "rude") return "Mum hung up (upset)";
      if (reason === "told_to_act") return "Mum hung up (acting on advice)";
      return "Mum hung up";
    }
    if (actor === "helper" || actor === "player" || actor === "user") {
      return "You hung up";
    }
    return "Call ended";
  }

  // Tool events: Checked <Tool name> (Semak Mule, Domain WHOIS, File Scanner, Search)
  const isToolAction =
    (item.type as string) === "tool_used" ||
    item.type === "tool_query" ||
    item.type === "tool_opened" ||
    (!item.type && (item.payload?.tool || item.payload?.tool_name));

  if (isToolAction || item.type === "tool_result") {
    const rawTool = item.payload?.tool || item.payload?.tool_name || item.payload?.name || "";
    const key = String(rawTool).toLowerCase().replace(/[- ]/g, "_");
    let toolName = "";
    if (key === "semak_mule" || key === "semakmule") {
      toolName = "Semak Mule";
    } else if (key === "domain_lookup" || key === "domain_whois" || key === "whois") {
      toolName = "Domain WHOIS";
    } else if (key === "file_scan" || key === "file_scanner" || key === "filescan") {
      toolName = "File Scanner";
    } else if (key === "search") {
      toolName = "Search";
    } else if (rawTool) {
      toolName = String(rawTool).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }

    if (item.type === "tool_result") {
      return toolName ? `${toolName} Result` : "Tool Result";
    }

    if (item.type === "tool_opened") {
      return toolName ? `Opened ${toolName}` : "Opened tool";
    }

    if (item.type === "tool_query" && item.payload?.query) {
      return toolName ? `Checked ${toolName}: ${item.payload.query}` : `Checked tool: ${item.payload.query}`;
    }

    return toolName ? `Checked ${toolName}` : "Checked tool";
  }

  if (item.type === "tool_rejected") {
    const rawTool = item.payload?.tool || item.payload?.tool_name || item.payload?.name || "";
    const key = String(rawTool).toLowerCase().replace(/[- ]/g, "_");
    let toolName = "";
    if (key === "semak_mule" || key === "semakmule") {
      toolName = "Semak Mule";
    } else if (key === "domain_lookup" || key === "domain_whois" || key === "whois") {
      toolName = "Domain WHOIS";
    } else if (key === "file_scan" || key === "file_scanner" || key === "filescan") {
      toolName = "File Scanner";
    } else if (key === "search") {
      toolName = "Search";
    } else if (rawTool) {
      toolName = String(rawTool).replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return toolName ? `Tool rejected: ${toolName}` : "Tool rejected";
  }

  if (item.type === "link_clicked") {
    const target = item.payload?.label || item.payload?.url;
    return target ? `Clicked link: ${target}` : "Clicked link";
  }

  if (item.type === "action_taken" && (item.payload?.action_id || item.payload?.action)) {
    const actionName = String(item.payload.action_id || item.payload.action)
      .replace(/_/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    return `Action: ${actionName}`;
  }

  if (item.type === "fact_revealed") {
    const fact = item.payload?.fact_id || item.payload?.fact || item.payload?.name;
    if (fact) {
      const formatted = String(fact)
        .replace(/^fact_/i, "")
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      return `Fact revealed: ${formatted}`;
    }
    return "Fact revealed";
  }

  if (item.type === "evidence_sent") {
    const evName =
      item.payload?.evidence_id ||
      item.payload?.title ||
      (typeof item.payload?.evidence === "string" ? item.payload.evidence : item.payload?.evidence?.title);
    if (evName) {
      const formatted = String(evName)
        .replace(/^evidence_/i, "")
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      return `Evidence sent: ${formatted}`;
    }
    return "Evidence sent";
  }

  if (item.payload?.label) return String(item.payload.label);
  if (item.payload?.name) return String(item.payload.name);
  if (item.payload?.number) return `Dialled ${item.payload.number}`;

  if (item.type) {
    const words = item.type.replace(/_/g, " ");
    return words.charAt(0).toUpperCase() + words.slice(1);
  }

  return "Event";
}

export function ExpertDemoView({
  scenarioId,
  helperTimeline,
  onClose,
  takeover = false,
  timing,
}: ExpertDemoViewProps) {
  const [state, dispatch] = useReducer(
    playerReducer,
    [],
    initialExpertPlayer
  );

  const helperTimelineRef = useRef<CallEventItem[] | undefined>(helperTimeline);
  helperTimelineRef.current = helperTimeline;

  const queueRef = useRef<SpeechQueue | null>(null);
  if (!queueRef.current) {
    queueRef.current = createSpeechQueue((text, options, onStart, onEnd) => {
      audioManager.speak(
        text,
        { role: "expert", ...options },
        onStart,
        onEnd
      );
    });
  }

  const [stagePhase, setStagePhase] = useState<"ringing" | "connected">("ringing");
  const [takeoverPhase, setTakeoverPhase] = useState<"ringing" | "expert_greet" | "mum_greet" | "steps">("ringing");
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [callMessages, setCallMessages] = useState<ExpertCallMessage[]>([]);
  const [stepRevision, setStepRevision] = useState<number>(0);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const statusRef = useRef<ExpertPlayerStatus>(state.status);
  statusRef.current = state.status;

  const expertGreetedRef = useRef<boolean>(false);
  const mumGreetedRef = useRef<boolean>(false);

  const stepRunIdRef = useRef<number>(0);
  const expertDoneRef = useRef<boolean>(false);
  const runnerDoneRef = useRef<boolean>(false);
  const stepMessagesAddedRef = useRef<Set<number>>(new Set());
  const mumMessagesAddedRef = useRef<Set<number>>(new Set());
  const checkCompletionRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Fetch expert script on mount / scenarioId change
  useEffect(() => {
    let active = true;
    setStagePhase("ringing");
    setTakeoverPhase("ringing");
    setElapsedSec(0);
    setCallMessages([]);
    setStepRevision(0);
    expertGreetedRef.current = false;
    mumGreetedRef.current = false;
    stepMessagesAddedRef.current.clear();
    mumMessagesAddedRef.current.clear();

    loadExpertScriptDeduped(scenarioId, helperTimelineRef.current)
      .then((data) => {
        if (active && data?.steps) {
          dispatch({ type: "load", steps: data.steps });
        }
      })
      .catch((err) => {
        console.error("Failed to fetch expert script:", err);
      });
    return () => {
      active = false;
    };
  }, [scenarioId]);

  // Call timer (takeover mode when connected)
  useEffect(() => {
    if (!takeover || stagePhase !== "connected" || state.status !== "playing") return;
    const interval = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [takeover, stagePhase, state.status]);

  const currentStep: ExpertStep | undefined = state.steps[state.index];
  const currentStepRef = useRef<ExpertStep | undefined>(currentStep);
  currentStepRef.current = currentStep;

  // Actions for runner
  const runnerActions = useMemo<ExpertAction[]>(() => {
    if (!takeover) return [];
    if (stagePhase === "ringing") {
      return [{ kind: "click", spot: "call-accept" }];
    }
    if (takeoverPhase === "steps" && currentStep) {
      return actionsForStep(currentStep);
    }
    return [];
  }, [takeover, stagePhase, takeoverPhase, currentStep]);

  const runnerRun = Boolean(
    takeover &&
      state.status === "playing" &&
      ((stagePhase === "ringing" && state.steps.length > 0) || takeoverPhase === "steps")
  );

  const runnerKey =
    stagePhase === "ringing" ? "ringing" : `${state.index}-${stepRevision}`;

  const handleRunnerDone = useCallback(() => {
    if (!takeover || stagePhase !== "connected" || takeoverPhase !== "steps") return;
    if (statusRef.current !== "playing") return;
    runnerDoneRef.current = true;
    checkCompletionRef.current?.();
  }, [takeover, stagePhase, takeoverPhase]);

  const runner = useActionRunner({
    actions: runnerActions,
    rootRef: stageRef,
    run: runnerRun,
    runKey: runnerKey,
    timing,
    onDone: handleRunnerDone,
  });

  const handleAcceptCall = useCallback(() => {
    setStagePhase("connected");
    setTakeoverPhase("expert_greet");
  }, []);

  // Takeover Phase 2: Greetings
  useEffect(() => {
    if (!takeover || stagePhase !== "connected" || state.status !== "playing") return;

    if (takeoverPhase === "expert_greet") {
      if (!expertGreetedRef.current) {
        expertGreetedRef.current = true;
        setCallMessages((prev) => [
          ...prev,
          { from: "expert", text: "Hello Mum, it's me. Stay on the line, don't press anything." },
        ]);
      }
      audioManager.speak(
        "Hello Mum, it's me. Stay on the line, don't press anything.",
        { role: "expert" },
        undefined,
        () => {
          if (!isMountedRef.current || statusRef.current !== "playing") return;
          setTakeoverPhase("mum_greet");
        }
      );
    } else if (takeoverPhase === "mum_greet") {
      if (!mumGreetedRef.current) {
        mumGreetedRef.current = true;
        setCallMessages((prev) => [
          ...prev,
          { from: "mum", text: "Boy? Aiyo, they said my account will be frozen!" },
        ]);
      }
      audioManager.speak(
        "Boy? Aiyo, they said my account will be frozen!",
        { emotionalState: "DISTRESSED" },
        undefined,
        () => {
          if (!isMountedRef.current || statusRef.current !== "playing") return;
          setTakeoverPhase("steps");
        }
      );
    }

    return () => {
      audioManager.stopSpeaking();
    };
  }, [takeover, stagePhase, takeoverPhase, state.status]);

  // Takeover Phase 3: Steps execution
  useEffect(() => {
    if (!takeover || takeoverPhase !== "steps" || state.status !== "playing" || state.steps.length === 0) {
      return;
    }
    const step = state.steps[state.index];
    if (!step) return;

    const runId = ++stepRunIdRef.current;
    expertDoneRef.current = false;
    runnerDoneRef.current = actionsForStep(step).length === 0;

    if (!stepMessagesAddedRef.current.has(state.index)) {
      stepMessagesAddedRef.current.add(state.index);
      setCallMessages((prev) => [
        ...prev,
        { from: "expert", text: step.say },
      ]);
    }

    const checkCompletion = () => {
      if (!isMountedRef.current || runId !== stepRunIdRef.current) return;
      if (statusRef.current !== "playing") return;
      if (!expertDoneRef.current || !runnerDoneRef.current) return;

      if (step.mum) {
        if (!mumMessagesAddedRef.current.has(state.index)) {
          mumMessagesAddedRef.current.add(state.index);
          setCallMessages((prev) => [
            ...prev,
            { from: "mum", text: step.mum! },
          ]);
        }
        audioManager.speak(
          step.mum,
          { emotionalState: "DISTRESSED" },
          undefined,
          () => {
            if (!isMountedRef.current || runId !== stepRunIdRef.current) return;
            if (statusRef.current !== "playing") return;
            dispatch({ type: "lineEnded" });
          }
        );
      } else {
        dispatch({ type: "lineEnded" });
      }
    };

    checkCompletionRef.current = checkCompletion;

    audioManager.speak(
      step.say,
      { role: "expert" },
      undefined,
      () => {
        if (!isMountedRef.current || runId !== stepRunIdRef.current) return;
        if (statusRef.current !== "playing") return;
        expertDoneRef.current = true;
        checkCompletion();
      }
    );

    return () => {
      audioManager.stopSpeaking();
    };
  }, [takeover, takeoverPhase, state.index, state.status, state.steps, stepRevision]);

  // Non-takeover speech effect (existing behaviour)
  useEffect(() => {
    if (takeover) return;
    if (state.status !== "playing" || state.steps.length === 0) {
      return;
    }
    const step = state.steps[state.index];
    if (!step) return;

    queueRef.current?.clear();
    audioManager.stopSpeaking();
    queueRef.current?.enqueue(
      step.say,
      { role: "expert" },
      undefined,
      () => {
        dispatch({ type: "lineEnded" });
      }
    );
  }, [takeover, state.index, state.status, state.steps, stepRevision]);

  // Pause / non-playing speech handling
  useEffect(() => {
    if (state.status !== "playing") {
      stepRunIdRef.current++;
      queueRef.current?.clear();
      audioManager.stopSpeaking();
    }
  }, [state.status]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      queueRef.current?.clear();
      audioManager.stopSpeaking();
    };
  }, []);

  // Keyboard listener for Escape key to dismiss dialog
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  const handleTogglePlay = () => {
    if (state.status === "playing") {
      stepRunIdRef.current++;
      queueRef.current?.clear();
      audioManager.stopSpeaking();
      dispatch({ type: "pause" });
    } else {
      if (state.status === "done") {
        setStepRevision((r) => r + 1);
        setElapsedSec(0);
        setCallMessages([
          { from: "expert", text: "Hello Mum, it's me. Stay on the line, don't press anything." },
          { from: "mum", text: "Boy? Aiyo, they said my account will be frozen!" },
        ]);
        stepMessagesAddedRef.current.clear();
        mumMessagesAddedRef.current.clear();
      }
      dispatch({ type: "resume" });
    }
  };

  const handlePrev = () => {
    if (takeover && takeoverPhase !== "steps") {
      setStagePhase("connected");
      setTakeoverPhase("steps");
    }
    setStepRevision((r) => r + 1);
    stepRunIdRef.current++;
    queueRef.current?.clear();
    audioManager.stopSpeaking();
    dispatch({ type: "prev" });
  };

  const handleNext = () => {
    if (takeover && takeoverPhase !== "steps") {
      setStagePhase("connected");
      setTakeoverPhase("steps");
    }
    if (state.status === "done" && state.index >= state.steps.length - 1) {
      setElapsedSec(0);
      setCallMessages([
        { from: "expert", text: "Hello Mum, it's me. Stay on the line, don't press anything." },
        { from: "mum", text: "Boy? Aiyo, they said my account will be frozen!" },
      ]);
      stepMessagesAddedRef.current.clear();
      mumMessagesAddedRef.current.clear();
    }
    setStepRevision((r) => r + 1);
    stepRunIdRef.current++;
    queueRef.current?.clear();
    audioManager.stopSpeaking();
    dispatch({ type: "next" });
  };

  useExpertInterrupt({
    scenarioId,
    helperTimeline: helperTimeline ?? [],
    status: state.status,
    currentStep,
    queue: queueRef.current,
    dispatch,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Expert Demo View"
      className="fixed inset-0 z-50 flex flex-col bg-[#0b1014] text-white select-text"
    >
      {/* Header Bar */}
      <header className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-6 bg-[#111b21]">
        <div className="flex items-center space-x-3">
          <div className="h-3 w-3 rounded-full bg-[#00a884] animate-pulse" />
          <div>
            <h2 className="text-base font-semibold text-gray-100">
              Expert Golden Path Walkthrough
            </h2>
            <p className="text-xs text-gray-400">
              Scenario: <span className="font-mono text-gray-300">{scenarioId}</span>
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center space-x-2">
          <button
            type="button"
            aria-label="Previous step"
            onClick={handlePrev}
            className="flex h-10 px-3 items-center justify-center rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 active:scale-95 cursor-pointer text-sm font-medium"
          >
            <span aria-hidden="true" className="mr-1">⏮</span>
          </button>

          {state.status === "playing" ? (
            <button
              type="button"
              aria-label="Pause"
              onClick={handleTogglePlay}
              className="flex h-10 px-4 items-center justify-center rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 active:scale-95 cursor-pointer text-sm font-medium"
            >
              <span aria-hidden="true" className="mr-1">⏸</span>
            </button>
          ) : (
            <button
              type="button"
              aria-label="Play"
              onClick={handleTogglePlay}
              className="flex h-10 px-4 items-center justify-center rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 active:scale-95 cursor-pointer text-sm font-medium"
            >
              <span aria-hidden="true" className="mr-1">▶</span>
            </button>
          )}

          <button
            type="button"
            aria-label="Next step"
            onClick={handleNext}
            className="flex h-10 px-3 items-center justify-center rounded-xl border border-white/20 bg-white/5 hover:bg-white/10 text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 active:scale-95 cursor-pointer text-sm font-medium"
          >
            <span aria-hidden="true" className="mr-1">⏭</span>
          </button>

          <div className="h-6 w-px bg-white/10 mx-2" />

          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-10 items-center space-x-1.5 rounded-xl border border-white/20 bg-white/5 px-4 text-xs font-bold text-gray-200 hover:bg-white/10 hover:text-white transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]/60 active:scale-95 cursor-pointer"
          >
            <X className="h-4 w-4" />
            <span>Close</span>
          </button>
        </div>
      </header>

      {/* Main Container: Left / Main Area + Side Column */}
      <div className="flex flex-1 min-h-0 overflow-hidden">
        {/* Left / Main Workspace Area */}
        <main className="flex-1 flex flex-col min-w-0 min-h-0 relative overflow-hidden bg-black/40">
          {takeover ? (
            <ExpertCallStage
              phase={stagePhase}
              elapsedSec={elapsedSec}
              messages={callMessages}
              camera={runner.camera}
              cursor={runner.cursor}
              spot={runner.focusSpot}
              caption={currentStep?.caption ?? ""}
              onAccept={handleAcceptCall}
              stageRef={stageRef}
            >
              {currentStep ? (
                currentStep.tool ? (
                  <MockBrowserView
                    key={`expert-browser-${currentStep.tool}`}
                    scenarioId={scenarioId}
                    initialTool={currentStep.tool as ExpertToolType}
                    recordEvents={false}
                  />
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-900/40 rounded-2xl border border-white/10 m-6">
                    {currentStep.caption && (
                      <div className="text-2xl font-bold text-white max-w-lg mb-4 tracking-tight leading-snug">
                        {currentStep.caption}
                      </div>
                    )}
                    <div className="text-base text-gray-300 max-w-xl leading-relaxed">
                      {currentStep.say}
                    </div>
                  </div>
                )
              ) : null}
            </ExpertCallStage>
          ) : currentStep ? (
            currentStep.tool ? (
              <div className="relative flex-1 h-full min-h-0 overflow-hidden">
                <MockBrowserView
                  key={`expert-browser-${currentStep.tool}`}
                  scenarioId={scenarioId}
                  initialTool={currentStep.tool as ExpertToolType}
                />
                <SpotlightOverlay
                  spot={currentStep.spot ?? null}
                  caption={currentStep.caption ?? ""}
                />
                {!currentStep.spot && currentStep.caption && (
                  <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-xl bg-slate-900/95 text-slate-100 border border-slate-700/80 shadow-2xl text-sm font-medium">
                    {currentStep.caption}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-900/40 rounded-2xl border border-white/10 m-6">
                {currentStep.caption && (
                  <div className="text-2xl font-bold text-white max-w-lg mb-4 tracking-tight leading-snug">
                    {currentStep.caption}
                  </div>
                )}
                <div className="text-base text-gray-300 max-w-xl leading-relaxed">
                  {currentStep.say}
                </div>
              </div>
            )
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-gray-400">
              Loading expert walkthrough...
            </div>
          )}
        </main>

        {/* Side Column: Expert Steps + Helper Timeline */}
        <aside className="w-80 lg:w-96 shrink-0 flex flex-col border-l border-white/10 bg-[#0d1418] p-5 space-y-6 overflow-y-auto">
          {/* Expert Steps Section */}
          <div data-testid="expert-steps" className="flex flex-col space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                Expert Steps
              </h3>
              {state.steps.length > 0 && (
                <span className="text-[11px] font-mono text-gray-400">
                  {state.index + 1} / {state.steps.length}
                </span>
              )}
            </div>
            <div className="space-y-2">
              {state.steps.map((step, idx) => {
                const isCurrent = idx === state.index;
                return (
                  <div
                    key={idx}
                    data-current={isCurrent ? "true" : "false"}
                    className={`p-3 rounded-xl border text-xs transition leading-relaxed ${
                      isCurrent
                        ? "border-[#00a884] bg-[#00a884]/15 text-white font-medium shadow-sm ring-1 ring-[#00a884]/40"
                        : "border-white/10 bg-white/[0.03] text-gray-400"
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
                      <span className={isCurrent ? "text-[#00a884]" : "text-gray-400"}>
                        Step {idx + 1}
                      </span>
                      {isCurrent && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] bg-[#00a884]/20 text-[#00a884] font-bold">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="break-words">{step.say}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Helper Timeline Section */}
          <div data-testid="helper-timeline" className="flex flex-col space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400">
              Helper Timeline
            </h3>
            <div className="space-y-2">
              {helperTimeline && helperTimeline.length > 0 ? (
                helperTimeline.map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.03] border border-white/5 text-xs text-gray-300"
                  >
                    <span className="font-mono text-[#00a884] shrink-0 font-semibold text-[11px]">
                      {formatTime(item.t_ms)}
                    </span>
                    <span className="truncate">{getEventLabel(item)}</span>
                  </div>
                ))
              ) : (
                <div className="text-xs text-gray-500 italic p-2">
                  No events recorded
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
