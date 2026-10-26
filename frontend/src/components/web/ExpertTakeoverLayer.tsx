import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { SkipBack, Pause, Play, SkipForward, Square } from "lucide-react";
import {
  fetchExpertScript,
  type CallEventItem,
  type ExpertStep,
  type ExpertToolType,
} from "../../services/api";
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
  onMumMessage,
  onExit,
  timing,
}: ExpertTakeoverLayerProps) {
  const [state, dispatch] = useReducer(
    playerReducer,
    [],
    initialExpertPlayer
  );

  const [stepRevision, setStepRevision] = useState<number>(0);
  const [isExiting, setIsExiting] = useState<boolean>(false);
  const exitedRef = useRef<boolean>(false);

  const layerRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef(state.status);
  statusRef.current = state.status;

  const stepRunIdRef = useRef<number>(0);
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

  const handleExit = useCallback(() => {
    if (exitedRef.current) return;
    exitedRef.current = true;
    setIsExiting(true);
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    audioManager.stopSpeaking();
    onExit();
  }, [onExit]);

  // Load expert script on mount / scenarioId change
  useEffect(() => {
    let active = true;
    fetchExpertScript(scenarioId, helperTimeline)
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
  }, [scenarioId, helperTimeline]);

  // Caption words & streaming with step fade-out transition
  const [displayedIndex, setDisplayedIndex] = useState<number>(state.index);
  const [isFadingOut, setIsFadingOut] = useState<boolean>(false);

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

  // Forward declarations for progression
  const scheduleAdvance = useCallback(() => {
    if (statusRef.current !== "playing") return;
    const advanceMs = timing?.advanceMs ?? 1500;
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
    }
    advanceTimerRef.current = setTimeout(() => {
      if (statusRef.current !== "playing") return;
      if (state.index >= state.steps.length - 1) {
        handleExit();
      } else {
        setStepRevision((r) => r + 1);
        dispatch({ type: "next" });
      }
    }, advanceMs);
  }, [timing?.advanceMs, state.index, state.steps.length, handleExit]);

  const triggerNextPhase = useCallback(() => {
    if (statusRef.current !== "playing") return;
    if (!expertSpeechDoneRef.current || !runnerDoneRef.current) return;

    const step = currentStepRef.current;
    if (!step) return;

    if (step.mum) {
      if (!mumStartedRef.current) {
        mumStartedRef.current = true;
        onMumMessageRef.current(step.mum);
        audioManager.speak(
          step.mum,
          { emotionalState: "DISTRESSED" },
          undefined,
          () => {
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
    if (state.status !== "playing" || state.steps.length === 0) return;
    const step = state.steps[state.index];
    if (!step) return;

    const runId = ++stepRunIdRef.current;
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
        setWordCount(words.length);
        triggerNextPhase();
      }
    );

    return () => {
      audioManager.stopSpeaking();
    };
  }, [state.index, stepRevision, state.steps, words.length, triggerNextPhase]);

  // Handle resume from pause
  useEffect(() => {
    if (state.status === "playing") {
      triggerNextPhase();
    } else if (state.status === "paused") {
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
    }
  }, [state.status, triggerNextPhase]);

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

  const handleStop = () => {
    stepRunIdRef.current++;
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    handleExit();
  };

  // Block real user typing and keyboard input during takeover; Escape exits
  useEffect(() => {
    const handleKeyDownCapture = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        handleStop();
        return;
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
      {/* 1. Takeover Glow: blue inset edge glow */}
      <div
        data-testid="takeover-glow"
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-30 transition-opacity duration-300 ${
          isExiting ? "opacity-0" : "opacity-100"
        }`}
        style={{
          boxShadow:
            "inset 0 0 60px 12px rgba(59, 130, 246, 0.45), inset 0 0 20px 4px rgba(59, 130, 246, 0.3)",
        }}
      />

      {/* 2. Takeover Input Blocker: transparent layer that swallows clicks/keys on the app beneath */}
      <div
        data-testid="takeover-input-blocker"
        className="fixed inset-0 z-30 bg-transparent pointer-events-auto"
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
        className="fixed top-3 sm:top-4 left-1/2 -translate-x-1/2 z-40 flex items-center space-x-1.5 sm:space-x-3 rounded-full border border-blue-500/40 bg-[#111b21]/95 backdrop-blur-md px-2.5 sm:px-4 py-1.5 sm:py-2 text-white shadow-2xl pointer-events-auto max-w-[calc(100vw-24px)]"
      >
        <span className="flex h-2 w-2 sm:h-2.5 sm:w-2.5 rounded-full bg-blue-500 animate-pulse shrink-0" />
        <span className="text-xs sm:text-sm font-semibold tracking-wide text-gray-200 whitespace-nowrap">
          <span className="hidden sm:inline">Expert in control</span>
          <span className="sm:hidden">Expert</span>
          {" · "}
          <span className="hidden sm:inline">Step </span>
          {totalSteps > 0 ? `${currentStepNumber}/${totalSteps}` : "—"}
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
          className="fixed inset-x-4 top-18 bottom-36 md:inset-x-20 md:top-20 md:bottom-36 z-20 flex items-center justify-center pointer-events-none"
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

      {/* 7. Bottom Caption Bar */}
      <div
        className={`fixed bottom-20 left-1/2 -translate-x-1/2 md:left-[calc(50%+130px)] z-40 max-w-xl w-[90%] px-5 py-3 rounded-2xl bg-black/85 backdrop-blur-md border border-white/10 text-white text-center shadow-2xl transition-opacity duration-300 ${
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
