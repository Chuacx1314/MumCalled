import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { SkipBack, Pause, Play, SkipForward, Square, Loader2, RefreshCw } from "lucide-react";
import {
  type CallEventItem,
  type ExpertStep,
  type ExpertToolType,
} from "../../services/api";
import { loadExpertScriptDeduped } from "../../utils/expertScriptLoader";
import { audioManager } from "../../utils/audioEffects";
import {
  initialExpertPlayer,
  expertPlayerReducer,
  type ExpertPlayerState,
  type ExpertPlayerAction,
} from "../../utils/expertPlayer";
import { useActionRunner, type ActionRunnerTiming } from "../../utils/useActionRunner";
import { actionsForStep } from "../../utils/expertActions";
import { GhostCursor } from "./GhostCursor";
import { SpotlightOverlay } from "./SpotlightOverlay";
import { MockBrowserView } from "./MockBrowserModal";
import { toCameraTransformStyle } from "../../utils/cameraTransform";

export interface ExpertTakeoverTiming extends Partial<ActionRunnerTiming> {
  wordMs?: number;
  advanceMs?: number;
}

export interface ExpertTakeoverLayerProps {
  scenarioId: string;
  helperTimeline?: CallEventItem[];
  preloadedSteps?: ExpertStep[];
  onScriptLoaded?: (steps: ExpertStep[]) => void;
  onMumMessage: (text: string) => void;
  onExit: () => void;
  timing?: ExpertTakeoverTiming;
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
  return expertPlayerReducer(state, action);
}

export function ExpertTakeoverLayer({
  scenarioId,
  helperTimeline,
  preloadedSteps,
  onScriptLoaded,
  onMumMessage,
  onExit,
  timing,
}: ExpertTakeoverLayerProps) {
  const initialSteps = preloadedSteps && preloadedSteps.length > 0 ? preloadedSteps : [];
  const [state, dispatch] = useReducer(
    playerReducer,
    initialSteps,
    initialExpertPlayer
  );

  const [loadState, setLoadState] = useState<"loading" | "ready" | "error">(
    initialSteps.length > 0 ? "ready" : "loading"
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState<number>(0);

  const [stepRevision, setStepRevision] = useState<number>(0);
  const [isExiting, setIsExiting] = useState<boolean>(false);
  const exitedRef = useRef<boolean>(false);

  const layerRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef(state.status);
  statusRef.current = state.status;
  const stateIndexRef = useRef(state.index);
  stateIndexRef.current = state.index;
  const stepsLengthRef = useRef(state.steps.length);
  stepsLengthRef.current = state.steps.length;
  const stateStepsRef = useRef(state.steps);
  stateStepsRef.current = state.steps;

  const helperTimelineRef = useRef<CallEventItem[] | undefined>(helperTimeline);
  helperTimelineRef.current = helperTimeline;
  const preloadedStepsRef = useRef<ExpertStep[] | undefined>(preloadedSteps);
  preloadedStepsRef.current = preloadedSteps;
  const onScriptLoadedRef = useRef(onScriptLoaded);
  onScriptLoadedRef.current = onScriptLoaded;
  const timingRef = useRef(timing);
  timingRef.current = timing;

  const stepRunIdRef = useRef<number>(0);
  const stepStartedKeyRef = useRef<string | null>(null);
  const expertSpeechDoneRef = useRef<boolean>(false);
  const runnerDoneRef = useRef<boolean>(false);
  const mumStartedRef = useRef<boolean>(false);
  const mumSpeechDoneRef = useRef<boolean>(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const currentStep: ExpertStep | undefined = state.steps[state.index];
  const currentStepRef = useRef<ExpertStep | undefined>(currentStep);
  currentStepRef.current = currentStep;

  const onMumMessageRef = useRef(onMumMessage);
  onMumMessageRef.current = onMumMessage;
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  const handleExit = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    setIsExiting(true);
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    audioManager.stopSpeaking();
    onExitRef.current();
  }, []);

  // Caption words & streaming with step fade-out transition
  const [displayedIndex, setDisplayedIndex] = useState<number>(state.index);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);

  // Load expert script on mount / scenarioId change (deduplicated against StrictMode double-mount)
  useEffect(() => {
    let active = true;
    if (retryCount === 0 && preloadedStepsRef.current && preloadedStepsRef.current.length > 0) {
      if (stateStepsRef.current !== preloadedStepsRef.current) {
        dispatch({ type: "load", steps: preloadedStepsRef.current });
        setDisplayedIndex(0);
        setIsFadingOut(false);
      }
      setLoadState("ready");
      setLoadError(null);
      return () => {
        active = false;
      };
    }

    setLoadState("loading");
    setLoadError(null);
    loadExpertScriptDeduped(scenarioId, helperTimelineRef.current)
      .then((data) => {
        if (!active) return;
        if (data?.steps && data.steps.length > 0) {
          onScriptLoadedRef.current?.(data.steps);
          dispatch({ type: "load", steps: data.steps });
          setDisplayedIndex(0);
          setIsFadingOut(false);
          setLoadState("ready");
        } else {
          setLoadState("error");
          setLoadError("No expert walkthrough steps were available.");
        }
      })
      .catch((err) => {
        if (!active) return;
        console.error("Failed to fetch expert script:", err);
        setLoadState("error");
        setLoadError("Could not load the expert walkthrough.");
      });
    return () => {
      active = false;
    };
  }, [scenarioId, retryCount]);

  useEffect(() => {
    if (state.index === displayedIndex) return;

    setIsFadingOut(true);
    const fadeDelay = timing?.wordMs !== undefined && timing.wordMs < 10 ? 10 : 250;
    const timer = setTimeout(() => {
      setDisplayedIndex(state.index);
      setIsFadingOut(false);
    }, fadeDelay);

    return () => clearTimeout(timer);
  }, [state.index, displayedIndex, timing?.wordMs]);

  const captionStep = state.steps[displayedIndex];
  const words = useMemo(() => {
    if (!captionStep?.say) return [];
    return captionStep.say.trim().split(/\s+/).filter(Boolean);
  }, [captionStep?.say]);

  const [wordCount, setWordCount] = useState<number>(0);

  useEffect(() => {
    if (!words.length || isFadingOut) {
      setWordCount(0);
      return;
    }
    setWordCount(1);
    if (words.length <= 1) return;

    const wordMs = timing?.wordMs ?? 70;
    const interval = setInterval(() => {
      if (statusRef.current !== "playing") return;
      setWordCount((prev) => {
        if (prev >= words.length) {
          clearInterval(interval);
          return prev;
        }
        return prev + 1;
      });
    }, wordMs);

    return () => clearInterval(interval);
  }, [words, timing?.wordMs, displayedIndex, stepRevision, isFadingOut]);

  const captionText = useMemo(() => {
    if (!words.length || wordCount <= 0 || isFadingOut) return "";
    return words.slice(0, wordCount).join(" ");
  }, [words, wordCount, isFadingOut]);

  // Forward declarations for progression (kept stable via refs so parent re-renders never restart speech)
  const scheduleAdvance = useCallback(() => {
    if (statusRef.current !== "playing") return;
    const advanceMs = timingRef.current?.advanceMs ?? 1500;
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
    }
    advanceTimerRef.current = setTimeout(() => {
      if (statusRef.current !== "playing") return;
      if (stateIndexRef.current >= stepsLengthRef.current - 1) {
        handleExit();
      } else {
        setStepRevision((r) => r + 1);
        dispatch({ type: "next" });
      }
    }, advanceMs);
  }, [handleExit]);

  const triggerNextPhase = useCallback(() => {
    if (statusRef.current !== "playing") return;
    if (!expertSpeechDoneRef.current || !runnerDoneRef.current) return;

    const step = currentStepRef.current;
    if (!step) return;

    if (step.mum) {
      if (!mumStartedRef.current) {
        mumStartedRef.current = true;
        const runId = stepRunIdRef.current;
        onMumMessageRef.current(step.mum);
        audioManager.speak(
          step.mum,
          { emotionalState: "DISTRESSED" },
          undefined,
          () => {
            if (runId !== stepRunIdRef.current) return;
            mumSpeechDoneRef.current = true;
            if (statusRef.current !== "playing") return;
            scheduleAdvance();
          }
        );
      } else if (mumSpeechDoneRef.current) {
        scheduleAdvance();
      }
    } else {
      scheduleAdvance();
    }
  }, [scheduleAdvance]);

  // Action runner for tool driving
  const runnerActions = useMemo(() => {
    if (!currentStep) return [];
    return actionsForStep(currentStep);
  }, [currentStep]);

  const handleRunnerDone = useCallback(() => {
    runnerDoneRef.current = true;
    triggerNextPhase();
  }, [triggerNextPhase]);

  const isRunnerActive = state.status === "playing" && runnerActions.length > 0;

  const runner = useActionRunner({
    actions: runnerActions,
    rootRef: layerRef,
    run: isRunnerActive,
    runKey: `${state.index}-${stepRevision}`,
    timing,
    onDone: handleRunnerDone,
  });

  // Step audio & progression effect
  useEffect(() => {
    if (statusRef.current !== "playing" || state.steps.length === 0) return;
    const step = state.steps[state.index];
    if (!step) return;

    const runId = ++stepRunIdRef.current;
    stepStartedKeyRef.current = `${state.index}-${stepRevision}`;
    const stepWordCount = step.say ? step.say.trim().split(/\s+/).filter(Boolean).length : 0;
    expertSpeechDoneRef.current = false;
    runnerDoneRef.current = actionsForStep(step).length === 0;
    mumStartedRef.current = false;
    mumSpeechDoneRef.current = false;

    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }

    audioManager.speak(
      step.say,
      { role: "expert" },
      undefined,
      () => {
        if (runId !== stepRunIdRef.current) return;
        expertSpeechDoneRef.current = true;
        setWordCount(stepWordCount);
        triggerNextPhase();
      }
    );

    return () => {
      audioManager.stopSpeaking();
    };
  }, [state.index, stepRevision, state.steps, triggerNextPhase]);

  // Handle resume from pause
  useEffect(() => {
    if (state.status === "playing") {
      const currentKey = `${stateIndexRef.current}-${stepRevision}`;
      if (stepsLengthRef.current > 0 && stepStartedKeyRef.current !== currentKey) {
        setStepRevision((r) => r + 1);
      } else {
        triggerNextPhase();
      }
    } else if (state.status === "paused") {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
    }
  }, [state.status, stepRevision, triggerNextPhase]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
      }
      audioManager.stopSpeaking();
    };
  }, []);

  const handlePrev = () => {
    stepRunIdRef.current++;
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    audioManager.stopSpeaking();
    setStepRevision((r) => r + 1);
    dispatch({ type: "prev" });
  };

  const handleNext = () => {
    stepRunIdRef.current++;
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    audioManager.stopSpeaking();
    setStepRevision((r) => r + 1);
    dispatch({ type: "next" });
  };

  const handleTogglePause = () => {
    if (state.status === "playing") {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      dispatch({ type: "pause" });
    } else {
      dispatch({ type: "resume" });
    }
  };

  const handleStop = useCallback(() => {
    stepRunIdRef.current++;
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    handleExit();
  }, [handleExit]);

  // Block real user typing and keyboard input during takeover; Escape exits
  useEffect(() => {
    const handleKeyDownCapture = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleStop();
        return;
      }
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[role="status"][aria-label="Expert in control"], [data-testid="takeover-error-banner"], aside[aria-label="Main navigation"]'
        )
      ) {
        if (e.key === "Enter" || e.key === " " || e.key === "Tab") {
          return;
        }
      }
      e.stopPropagation();
      e.preventDefault();
    };
    const handleBeforeInputCapture = (e: Event) => {
      e.stopPropagation();
      e.preventDefault();
    };
    window.addEventListener("keydown", handleKeyDownCapture, { capture: true });
    window.addEventListener("keypress", handleKeyDownCapture, { capture: true });
    window.addEventListener("beforeinput", handleBeforeInputCapture, { capture: true });
    return () => {
      window.removeEventListener("keydown", handleKeyDownCapture, { capture: true });
      window.removeEventListener("keypress", handleKeyDownCapture, { capture: true });
      window.removeEventListener("beforeinput", handleBeforeInputCapture, { capture: true });
    };
  }, [handleStop]);

  const totalSteps = state.steps.length;
  const currentStepNumber = totalSteps > 0 ? state.index + 1 : 1;
  const isControlsDisabled = totalSteps === 0;

  return (
    <div
      ref={layerRef}
      className="fixed inset-0 z-50 overflow-hidden pointer-events-none select-none"
    >
      {/* 1. Takeover Glow: blue inset edge glow around chat workspace (leaves 64px nav rail clear) */}
      <div
        data-testid="takeover-glow"
        aria-hidden="true"
        className={`pointer-events-none fixed top-0 right-0 bottom-0 left-16 z-30 transition-opacity duration-300 ${
          isExiting ? "opacity-0" : "opacity-100"
        }`}
        style={{
          boxShadow:
            "inset 0 0 60px 12px rgba(59, 130, 246, 0.45), inset 0 0 20px 4px rgba(59, 130, 246, 0.3)",
        }}
      />

      {/* 2. Takeover Input Blocker: swallows clicks on the workspace beneath without blocking the left nav rail */}
      <div
        data-testid="takeover-input-blocker"
        className="fixed top-0 right-0 bottom-0 left-16 z-30 bg-transparent pointer-events-auto"
        onClick={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
        onMouseDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
        }}
      />

      {/* 3. Top-centre status pill */}
      <div
        role="status"
        aria-label="Expert in control"
        className="fixed top-3 sm:top-3.5 left-[calc(50%+32px)] -translate-x-1/2 z-40 flex items-center space-x-1.5 sm:space-x-3 rounded-full border border-blue-500/40 bg-[#111b21]/95 backdrop-blur-md px-2.5 sm:px-4 py-1.5 sm:py-2 text-white shadow-2xl pointer-events-auto max-w-[calc(100vw-80px)]"
      >
        {loadState === "loading" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-400 shrink-0" aria-hidden="true" />
        ) : (
          <span
            className={`flex h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full shrink-0 ${
              loadState === "error" ? "bg-red-400" : "bg-blue-500 animate-pulse"
            }`}
          />
        )}
        <span className="text-xs sm:text-sm font-semibold tracking-wide text-gray-200 whitespace-nowrap">
          <span className="hidden sm:inline">Expert in control</span>
          <span className="sm:hidden">Expert</span>
          {" · "}
          {loadState === "loading" ? (
            <span className="text-blue-300">Loading…</span>
          ) : loadState === "error" ? (
            <span className="text-red-300">Unavailable</span>
          ) : (
            <>
              <span className="hidden sm:inline">Step </span>
              {`${currentStepNumber}/${totalSteps}`}
            </>
          )}
        </span>
        <div className="h-3.5 sm:h-4 w-px bg-white/20 mx-0.5 sm:mx-1 shrink-0" />
        <div className="flex items-center space-x-1 sm:space-x-1.5 shrink-0">
          <button
            type="button"
            aria-label="Previous step"
            onClick={handlePrev}
            disabled={isControlsDisabled}
            className={`flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-xs text-white transition ${
              isControlsDisabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
            }`}
          >
            <SkipBack className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </button>
          {state.status !== "paused" ? (
            <button
              type="button"
              aria-label="Pause"
              onClick={handleTogglePause}
              disabled={isControlsDisabled}
              className={`flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-xs text-white transition ${
                isControlsDisabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
              }`}
            >
              <Pause className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              aria-label="Resume"
              onClick={handleTogglePause}
              disabled={isControlsDisabled}
              className={`flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-xs text-white transition ${
                isControlsDisabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
              }`}
            >
              <Play className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
            </button>
          )}
          <button
            type="button"
            aria-label="Next step"
            onClick={handleNext}
            disabled={isControlsDisabled}
            className={`flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 active:scale-95 text-xs text-white transition ${
              isControlsDisabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"
            }`}
          >
            <SkipForward className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
          </button>
          <button
            type="button"
            aria-label="Stop expert"
            onClick={handleStop}
            className="flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-red-500/20 hover:bg-red-500/30 text-red-300 active:scale-95 text-xs transition cursor-pointer ml-0.5 sm:ml-1"
          >
            <Square className="h-3 w-3 sm:h-3.5 sm:w-3.5 fill-current" />
          </button>
        </div>
      </div>

      {/* 4. Tool panel for MockBrowserView when current step uses a tool */}
      {currentStep?.tool && (
        <div
          className="fixed left-20 right-4 top-18 bottom-36 md:left-24 md:right-8 md:top-20 md:bottom-36 z-20 flex items-center justify-center pointer-events-none"
          style={toCameraTransformStyle(runner.camera)}
        >
          <div className="w-full max-w-4xl h-full rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-[#111b21] flex flex-col pointer-events-none">
            <MockBrowserView
              key={`expert-browser-${currentStep.tool}-${state.index}-${stepRevision}`}
              scenarioId={scenarioId}
              initialTool={currentStep.tool as ExpertToolType}
              recordEvents={false}
            />
          </div>
        </div>
      )}

      {/* 5. Spotlight Overlay */}
      {runner.focusSpot && (
        <SpotlightOverlay
          spot={runner.focusSpot}
          caption=""
          dim="light"
        />
      )}

      {/* 6. Ghost Cursor */}
      <GhostCursor
        x={runner.cursor.x}
        y={runner.cursor.y}
        clicking={runner.cursor.clicking}
      />

      {/* 7. Loading / Error Status Banner (only shown while loading or on fetch error) */}
      {loadState === "loading" && (
        <div
          data-testid="takeover-loading-banner"
          className="fixed bottom-20 left-[calc(50%+32px)] -translate-x-1/2 z-40 max-w-md w-[calc(100vw-96px)] px-4 py-2.5 rounded-2xl bg-[#111b21]/95 backdrop-blur-md border border-blue-500/30 text-blue-100 text-center shadow-2xl flex items-center justify-center gap-2 pointer-events-none"
        >
          <Loader2 className="h-4 w-4 animate-spin text-blue-400 shrink-0" aria-hidden="true" />
          <span className="text-xs sm:text-sm font-medium">Preparing expert walkthrough…</span>
        </div>
      )}

      {loadState === "error" && (
        <div
          data-testid="takeover-error-banner"
          role="alert"
          className="fixed bottom-20 left-[calc(50%+32px)] -translate-x-1/2 z-40 max-w-md w-[calc(100vw-96px)] px-4 py-3 rounded-2xl bg-[#111b21]/95 backdrop-blur-md border border-red-500/40 text-red-100 shadow-2xl flex items-center justify-between gap-3 pointer-events-auto"
        >
          <span className="text-xs sm:text-sm font-medium">
            {loadError || "Could not load the expert walkthrough."}
          </span>
          <button
            type="button"
            onClick={() => setRetryCount((c) => c + 1)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-400/40 px-3 py-1.5 text-xs font-semibold text-blue-200 transition cursor-pointer shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* 8. Bottom Caption Bar */}
      <div
        className={`fixed bottom-20 left-[calc(50%+32px)] -translate-x-1/2 md:left-[calc(50%+130px)] z-40 max-w-xl w-[calc(100vw-96px)] px-5 py-3 rounded-2xl bg-black/85 backdrop-blur-md border border-white/10 text-white text-center shadow-2xl transition-opacity duration-300 ${
          captionText.trim().length > 0 && !isFadingOut ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      >
        <div
          data-testid="expert-caption"
          className="text-sm md:text-base font-medium text-gray-100 leading-relaxed min-h-[1.5rem]"
        >
          {captionText}
        </div>
      </div>
    </div>
  );
}

export default ExpertTakeoverLayer;
