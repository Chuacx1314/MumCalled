import { useEffect, useRef } from "react";
import {
  askDebriefQuestion,
  type CallEventItem,
  type ExpertStep,
} from "../services/api";
import { audioManager } from "./audioEffects";
import type { SpeechQueue } from "./speechQueue";
import type {
  ExpertPlayerStatus,
  ExpertPlayerAction,
} from "./expertPlayer";

export interface UseExpertInterruptOptions {
  scenarioId: string;
  helperTimeline: CallEventItem[];
  status: ExpertPlayerStatus;
  currentStep?: ExpertStep;
  queue: SpeechQueue | null;
  dispatch: (action: ExpertPlayerAction) => void;
}

export function useExpertInterrupt({
  scenarioId,
  helperTimeline,
  status,
  currentStep,
  queue,
  dispatch,
}: UseExpertInterruptOptions): void {
  const statusRef = useRef<ExpertPlayerStatus>(status);
  const currentStepRef = useRef<ExpertStep | undefined>(currentStep);
  const scenarioIdRef = useRef<string>(scenarioId);
  const helperTimelineRef = useRef<CallEventItem[]>(helperTimeline);
  const queueRef = useRef<SpeechQueue | null>(queue);
  const dispatchRef = useRef(dispatch);
  const pendingQuestionRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const requestCounterRef = useRef<number>(0);
  const lastErrorRef = useRef<string | null>(null);
  const micDeniedRef = useRef<boolean>(false);
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  statusRef.current = status;
  currentStepRef.current = currentStep;
  scenarioIdRef.current = scenarioId;
  helperTimelineRef.current = helperTimeline;
  queueRef.current = queue;
  dispatchRef.current = dispatch;

  if (status === "playing") {
    pendingQuestionRef.current = false;
  }

  useEffect(() => {
    isMountedRef.current = true;

    const SpeechRecognitionClass =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition ||
          (window as any).webkitSpeechRecognition
        : undefined;

    if (!SpeechRecognitionClass) {
      return;
    }

    let recognizer: any = null;
    try {
      recognizer = new SpeechRecognitionClass();
      recognizer.continuous = true;
      recognizer.interimResults = true;
      recognizer.lang = "en-US";
    } catch (e) {
      console.warn("Failed to create SpeechRecognition:", e);
      return;
    }

    recognizer.onspeechstart = () => {};

    recognizer.onresult = (event: any) => {
      const results = event?.results;
      if (!results) return;

      const startIndex =
        typeof event?.resultIndex === "number" ? event.resultIndex : 0;
      let joinedTranscript = "";
      let hasFinalWithNonEmptyText = false;
      let finalTranscript = "";

      for (let i = startIndex; i < results.length; i++) {
        const item = results[i];
        if (!item) continue;
        const text = (item[0]?.transcript || "").trim();
        if (text) {
          joinedTranscript += (joinedTranscript ? " " : "") + text;
        }
        if (item.isFinal && text) {
          hasFinalWithNonEmptyText = true;
          finalTranscript += (finalTranscript ? " " : "") + text;
        }
      }

      const words = joinedTranscript.trim().split(/\s+/).filter(Boolean);
      const hasAtLeastTwoWords = words.length >= 2;

      if (statusRef.current === "playing") {
        if (hasFinalWithNonEmptyText || hasAtLeastTwoWords) {
          queueRef.current?.clear();
          audioManager.stopSpeaking();
          dispatchRef.current({ type: "askStart" });
          statusRef.current = "asking";
          pendingQuestionRef.current = false;
        }
      }

      const transcript = finalTranscript.trim();
      if (!hasFinalWithNonEmptyText || !transcript) {
        return;
      }

      if (/\bcontinue\b/i.test(transcript)) {
        const isPausedOrAskingWithoutPending =
          statusRef.current === "paused" ||
          (statusRef.current === "asking" && !pendingQuestionRef.current);

        if (isPausedOrAskingWithoutPending) {
          dispatchRef.current({ type: "resume" });
          statusRef.current = "playing";
          pendingQuestionRef.current = false;
          return;
        }
      }

      if (statusRef.current !== "asking") {
        dispatchRef.current({ type: "askStart" });
        statusRef.current = "asking";
      }
      pendingQuestionRef.current = true;

      const step = currentStepRef.current;
      const stepSay = step?.say ?? "";
      const question = `Current step: "${stepSay}". Question: ${transcript}`;

      const token = ++requestCounterRef.current;

      askDebriefQuestion(
        scenarioIdRef.current,
        question,
        helperTimelineRef.current
      )
        .then((data) => {
          if (!isMountedRef.current) return;
          if (
            token !== requestCounterRef.current ||
            statusRef.current !== "asking"
          ) {
            return;
          }
          const answer = data?.answer ?? "";
          queueRef.current?.clear();
          audioManager.stopSpeaking();
          queueRef.current?.enqueue(
            answer,
            { role: "expert" },
            undefined,
            () => {
              if (!isMountedRef.current) return;
              dispatchRef.current({ type: "askEnd" });
              statusRef.current = "paused";
              pendingQuestionRef.current = false;
            }
          );
        })
        .catch((err) => {
          if (!isMountedRef.current) return;
          if (
            token !== requestCounterRef.current ||
            statusRef.current !== "asking"
          ) {
            return;
          }
          console.error("Debrief question failed:", err);
          queueRef.current?.clear();
          audioManager.stopSpeaking();
          queueRef.current?.enqueue(
            "Sorry, I couldn't answer that. Press play to continue.",
            { role: "expert" },
            undefined,
            () => {
              if (!isMountedRef.current) return;
              dispatchRef.current({ type: "askEnd" });
              statusRef.current = "paused";
              pendingQuestionRef.current = false;
            }
          );
        });
    };

    recognizer.onerror = (event: any) => {
      const err = event?.error;
      lastErrorRef.current = err;
      if (err === "not-allowed" || err === "service-not-allowed") {
        micDeniedRef.current = true;
        if (restartTimerRef.current) {
          clearTimeout(restartTimerRef.current);
          restartTimerRef.current = null;
        }
      }
    };

    recognizer.onend = () => {
      if (restartTimerRef.current) {
        clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      if (!isMountedRef.current || micDeniedRef.current) {
        return;
      }
      restartTimerRef.current = setTimeout(() => {
        if (isMountedRef.current && !micDeniedRef.current) {
          try {
            recognizer.start();
          } catch {}
        }
      }, 300);
    };

    try {
      recognizer.start();
    } catch (e) {
      console.warn("SpeechRecognition start failed:", e);
    }

    return () => {
      isMountedRef.current = false;
      if (restartTimerRef.current) {
        clearTimeout(restartTimerRef.current);
        restartTimerRef.current = null;
      }
      recognizer.onresult = null;
      recognizer.onspeechstart = null;
      recognizer.onerror = null;
      recognizer.onend = null;
      try {
        recognizer.abort?.();
      } catch {}
      try {
        recognizer.stop?.();
      } catch {}
    };
  }, []);
}
