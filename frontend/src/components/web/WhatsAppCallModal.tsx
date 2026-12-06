import React from "react";
import {
  Lock,
  Phone,
  PhoneOff,
  PhoneCall,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  Minus,
  Maximize2,
  Minimize2,
  X,
  Heart,
  User,
  MessageSquare,
  ChevronDown,
  ShieldAlert,
  FileText,
  ExternalLink,
  Globe,
  Grid3x3,
  Sparkles,
  Check,
  Mail,
  PhoneIncoming,
} from "lucide-react";
import { MockBrowserView } from "./MockBrowserModal";
import { WhatsAppLogo, WdsPersonFilled } from "./WhatsAppIcons";
import { audioManager } from "../../utils/audioEffects";
import { stripAudioTags } from "../../utils/audioTags";
import { createBargeInDetector, echoFloorFrom, truncateSpoken } from "../../utils/bargeIn";
import { createSpeechQueue } from "../../utils/speechQueue";
import { sendChatTurn, sendCallMessage, resumeCall, fetchPressureEvents, mumActsAlone, type ChatMessageItem } from "../../services/api";
import { globalEventLogger } from "../../services/eventLogger";
import type { CallEventItem, CallEvent, CallState, PressureEventItem } from "../../services/api";
import { PrivacyPreviewLine, getVisiblePrivacyPreview, type PendingPrivacyPreview } from "./PrivacyPreviewLine";
import { EmergencyAlertBanner } from "./EmergencyAlertBanner";
import { GeminiWaveformBar, type WaveState } from "./GeminiWaveformBar";
import { panicGlowLevel, mapMoodToEmotionalState, mapEmotionalStateToMood } from "../../utils/panicGlow";
import { useCrisisFlash } from "../../utils/useCrisisFlash";
import { formatRM } from "../../utils/money";
import { useIdleNudge, nudgeLine } from "../../utils/idleNudge";

interface WhatsAppCallModalProps {
  status: "ringing" | "active" | "minimized" | "hidden";
  isOutgoingCall?: boolean;
  onAccept: () => void;
  onDecline: () => void;
  onEndCall: (duration: string, fullTranscript?: Array<{ sender: "mum" | "user" | "bank" | "system"; text: string; time: string }>, eventLog?: CallEventItem[]) => void;
  onMinimize: () => void;
  onExpand: () => void;
  onAdviceSent?: (text: string) => void;
  callDuration?: string;
  onDurationChange?: (duration: string) => void;
  scenarioId?: string;
  initialOpener?: string;
  initialOpenerEn?: string;
  onTurnComplete?: (userText: string, mumReply: string, emotionalState: string) => void;
  currentLanguage?: string;
  onLanguageChange?: (lang: string) => void;
  phase?: string;
  injectedAdvice?: string;
  callMode?: "normal" | "callback_mum";
  evidenceData?: {
    mule_bank?: string;
    mule_account?: string;
    loss_amount?: string;
    victim_bank?: string;
    isKillSwitchActive?: boolean;
  };
  onEvidenceCollected?: (evidence: {
    mule_bank: string;
    mule_account: string;
    loss_amount: string;
    victim_bank: string;
    isKillSwitchActive: boolean;
  }) => void;
  onTriggerDialer997?: () => void;
  onInspectFile?: () => void;
  hasForwardedFile?: boolean;
  onForwardFile?: () => void;
  callId?: string;
  initialLoss?: string;
  isFrozen?: boolean;
  // Called for each sms/email pressure item so the parent can forward it into the WhatsApp chat.
  onPressureItem?: (item: PressureEventItem) => void;
  idleNudgeMs?: number;
}

// "scam" entries are scripted pressure messages shown in the call transcript only.
type TranscriptEntry = {
  sender: "mum" | "user" | "bank" | "system" | "scam";
  text: string;
  time: string;
  from?: string;
};

// A pressure card on the call screen. Collapses to one line after PRESSURE_CARD_COLLAPSE_MS.
type PressureCard = PressureEventItem & { key: string; collapsed: boolean };
const PRESSURE_CARD_COLLAPSE_MS = 8000;
const PRESSURE_POLL_MS = 10000;
const PRESSURE_FIRST_POLL_MS = 1000;
// Built-in pressure events are spaced 35–40s apart (first at 35–40s, last at 140–150s).
// Stop polling after 50s of empty ticks following the last delivered event, or 60s with zero events.
const PRESSURE_EXHAUST_IDLE_AFTER_DELIVERY_S = 50;
const PRESSURE_EXHAUST_NO_EVENTS_S = 60;
// Longest wait after Mum's final reply before she hangs up, if her speech does not report ending.
// Fallback when Mum's speech never starts. Once speech starts, it is allowed to finish.
const MUM_HANGUP_MAX_WAIT_MS = 3000;
// Reading time for a line that ends without being heard (speaker off).
const MUM_HANGUP_MS_PER_CHAR = 60;
const MUM_HANGUP_READ_MIN_MS = 2500;
const MUM_HANGUP_READ_MAX_MS = 6000;

export const WhatsAppCallModal: React.FC<WhatsAppCallModalProps> = ({
  status,
  isOutgoingCall = false,
  onAccept,
  onDecline,
  onEndCall,
  onMinimize,
  onExpand,
  onAdviceSent,
  onDurationChange,
  scenarioId = "pos_laju_fpx",
  callId,
  initialLoss,
  isFrozen = false,
  initialOpener,
  initialOpenerEn,
  onTurnComplete,
  currentLanguage = "english",
  onLanguageChange: _onLanguageChange,
  phase = "pre_incident",
  injectedAdvice,
  callMode = "normal",
  evidenceData,
  onEvidenceCollected,
  onTriggerDialer997,
  onInspectFile,
  hasForwardedFile = false,
  onForwardFile,
  onPressureItem,
  idleNudgeMs = 25000,
}) => {
  const [seconds, setSeconds] = React.useState(0);
  const [isMuted, setIsMuted] = React.useState(false);
  const isMutedRef = React.useRef(isMuted);
  const [isSpeechUnsupported, setIsSpeechUnsupported] = React.useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = React.useState(true);
  const [isSpeaking, setIsSpeaking] = React.useState(false);
  const [inputText, setInputText] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [isListening, setIsListening] = React.useState(false);
  const [interimTranscript, setInterimTranscript] = React.useState("");
  const [isContinuousVoice, setIsContinuousVoice] = React.useState(false);
  const [micSpeechCount, setMicSpeechCount] = React.useState(0);
  const [isInterruptedAnim, setIsInterruptedAnim] = React.useState(false);
  const [micAnalyser, setMicAnalyser] = React.useState<AnalyserNode | null>(null);
  const [callSession, setCallSession] = React.useState(0);
  const recognitionRef = React.useRef<any>(null);
  const isListeningRef = React.useRef(false);
  const silenceTimerRef = React.useRef<any>(null);
  const reconnectTimerRef = React.useRef<any>(null);
  const callTimersRef = React.useRef<any[]>([]);
  const speechQueueRef = React.useRef(
    createSpeechQueue((text, options, onStart, onEnd) => {
      audioManager.speak(text, options, onStart, onEnd);
    })
  );
  // Ticket 06: the cut-off part of Mum's last line, sent with the helper's next turn.
  const pendingInterruptedRef = React.useRef<string | null>(null);
  const bargeInHandlerRef = React.useRef<() => void>(() => {});

  const clearAllCallTimers = React.useCallback(() => {
    callTimersRef.current.forEach((t) => clearTimeout(t));
    callTimersRef.current = [];
  }, []);

  const safeSetTimeout = React.useCallback((fn: () => void, delayMs: number) => {
    let timer: any = null;
    timer = setTimeout(() => {
      callTimersRef.current = callTimersRef.current.filter((t) => t !== timer);
      fn();
    }, delayMs);
    callTimersRef.current.push(timer);
    return timer;
  }, []);

  // Dynamic Crisis Escalation & Loss states
  const parseLossNumber = (val?: string | number | null): number => {
    if (typeof val === "number") return Number.isFinite(val) ? val : 0;
    if (!val) return 0;
    const n = parseFloat(val.replace(/[^0-9.]/g, ""));
    return Number.isFinite(n) ? n : 0;
  };

  const [isCrisisEscalated, setIsCrisisEscalated] = React.useState(false);
  const [escalatedLoss, setEscalatedLoss] = React.useState<string | null>(null);
  const [lossAmount, setLossAmount] = React.useState<number>(() => parseLossNumber(initialLoss));
  const [bankSmsAlert, setBankSmsAlert] = React.useState<string | null>(null);
  const [nsrcCountdown, setNsrcCountdown] = React.useState(3600); // 1-Hour Golden Window (3600s)
  const [currentPhase, setCurrentPhase] = React.useState(phase);
  const isCrisisActive = isCrisisEscalated || currentPhase === "post_incident";

  // Ticket 07, 08 & 20: Crisis Alert & Panic Glow states
  const isEmergencyBannerVisible = Boolean(isCrisisActive && callMode !== "callback_mum");
  const {
    flash: isCrisisFlash,
    shake: isShaking,
    endShake,
    reset: resetCrisisFlash,
  } = useCrisisFlash(isEmergencyBannerVisible);
  const [isConnectingOutgoing, setIsConnectingOutgoing] = React.useState<boolean>(Boolean(isOutgoingCall));
  const [internalEvidence, setInternalEvidence] = React.useState<{
    mule_bank: string;
    mule_account: string;
    loss_amount: string;
    victim_bank: string;
    isKillSwitchActive: boolean;
  } | null>(evidenceData ? (evidenceData as any) : null);
  const internalEvidenceRef = React.useRef(internalEvidence);
  internalEvidenceRef.current = internalEvidence;

  React.useEffect(() => {
    setIsConnectingOutgoing(Boolean(isOutgoingCall));
  }, [isOutgoingCall]);

  React.useEffect(() => {
    const val = evidenceData ? (evidenceData as any) : null;
    internalEvidenceRef.current = val;
    setInternalEvidence(val);
  }, [evidenceData]);

  React.useEffect(() => {
    setCurrentPhase(phase);
  }, [phase]);

  // Golden 1-Hour NSRC Countdown effect when crisis escalates or post-incident
  React.useEffect(() => {
    if (!isCrisisActive) return;
    const timer = setInterval(() => {
      setNsrcCountdown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isCrisisActive]);

  const [isChatDrawerOpen, setIsChatDrawerOpen] = React.useState(true);
  const [isMaximized, setIsMaximized] = React.useState(false);

  // Ticket 38b / Critique 2 S1: Restore maximized call window via Escape key
  React.useEffect(() => {
    if (!isMaximized) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setIsMaximized(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMaximized]);
  const [sendError, setSendError] = React.useState<string | null>(null);
  const [pressureCards, setPressureCards] = React.useState<PressureCard[]>([]);
  const [pressureExhausted, setPressureExhausted] = React.useState(false);
  const pressureExhaustedRef = React.useRef(false);
  const pressureInFlightRef = React.useRef(false);
  const deliveredPressureIdsRef = React.useRef<Set<string>>(new Set());
  const lastPressureEventSecRef = React.useRef<number | null>(null);
  const emptyPressurePollsRef = React.useRef(0);
  const hasPolledPressureRef = React.useRef(false);
  const lastPressurePollAtRef = React.useRef(0);
  const secondsRef = React.useRef(0);
  const [isBrowserOpen, setIsBrowserOpen] = React.useState(false);
  const [hasNewMessagePing, setHasNewMessagePing] = React.useState(false);
  const [language, setLanguage] = React.useState<string>(
    currentLanguage === "manglish" ? "english" : currentLanguage
  );

  React.useEffect(() => {
    if (currentLanguage) {
      setLanguage(currentLanguage === "manglish" ? "english" : currentLanguage);
    }
  }, [currentLanguage]);

  // Auto-fill input if advice was injected from Sandbox
  React.useEffect(() => {
    if (injectedAdvice && injectedAdvice.trim()) {
      setInputText(injectedAdvice);
      setIsChatDrawerOpen(true);
    }
  }, [injectedAdvice]);

  // Live state tracking
  const isInitialAnxious = callMode === "callback_mum" || phase === "pre_incident";
  const [emotionalState, setEmotionalState] = React.useState<string>(isInitialAnxious ? "ANXIOUS" : "PANIC_MAX");
  const emotionalStateRef = React.useRef<string>(isInitialAnxious ? "ANXIOUS" : "PANIC_MAX");
  const lastKnownMoodRef = React.useRef<string>(isInitialAnxious ? "anxious" : "panicked");

  React.useEffect(() => {
    emotionalStateRef.current = emotionalState;
  }, [emotionalState]);
  const [disclosedFacts, setDisclosedFacts] = React.useState<string[]>([]);
  const [turnCount, setTurnCount] = React.useState<number>(1);
  const [suggestHangup, setSuggestHangup] = React.useState<boolean>(false);
  const [ttsEngine, setTtsEngine] = React.useState<"elevenlabs" | "webspeech">("webspeech");

  // Keep references up to date for speech loop callbacks
  const continuousVoiceRef = React.useRef(isContinuousVoice);
  React.useEffect(() => {
    continuousVoiceRef.current = isContinuousVoice;
  }, [isContinuousVoice]);

  const isSpeakingRef = React.useRef(isSpeaking);
  React.useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  const isLoadingRef = React.useRef(isLoading);
  React.useEffect(() => {
    isLoadingRef.current = isLoading;
  }, [isLoading]);

  const suggestHangupRef = React.useRef(suggestHangup);
  React.useEffect(() => {
    suggestHangupRef.current = suggestHangup;
  }, [suggestHangup]);

  React.useEffect(() => {
    setTtsEngine(audioManager.getEnginePreference());
  }, []);

  const getOpenerByLanguage = (lang: string) => {
    if (callMode === "callback_mum") {
      if (lang === "english" || lang === "manglish") {
        return "Hello? Ah boy! How is NSRC 997?! Did they manage to stop the payment?! Mum is so anxious!";
      }
      return "喂？Ah boy！997 那边怎样了？！钱截住了没有啊？！妈咪急到心都要跳出来了！";
    }
    if (lang === "english" || lang === "manglish") {
      return initialOpenerEn || initialOpener || "Hello? Ah boy ah!! Die already lah! What should I do now?!";
    }
    // Chinese
    return initialOpener || "喂？Ah boy啊！妈咪不知道怎么办，你快点救我啊！";
  };

  const activeOpener = getOpenerByLanguage(language);

  const currentOpener = React.useMemo(() => {
    if (callMode === "callback_mum") {
      return language === "chinese"
        ? "喂？Ah boy啊！你打去997了吗？！反诈中心怎么讲？！钱有被拦截下来吗？！"
        : "Hello? Ah boy ah!! Did you manage to contact 997?! What did they say?! Did they stop the transfer?!";
    }
    return activeOpener;
  }, [callMode, language, activeOpener]);

  // Voice Orb state computation for full-duplex conversational visualizer
  const computedOrbState: WaveState = React.useMemo(() => {
    if (isInterruptedAnim) return "interrupted";
    if (isMuted) return "idle";
    return "listening";


  }, [isInterruptedAnim, isMuted]);

  // Dialogue transcript inside the call window
  const [transcript, setTranscript] = React.useState<TranscriptEntry[]>([
    {
      sender: "mum",
      text: currentOpener,
      time: "00:01",
    },
  ]);
  // What the AI received for the helper's latest typed message (privacy preview).
  const [privacyPreview, setPrivacyPreview] = React.useState<PendingPrivacyPreview | null>(null);
  const visiblePrivacyPreview = getVisiblePrivacyPreview(privacyPreview, transcript);

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const transcriptRef = React.useRef(transcript);
  // Every transcript append goes through here: the ref and the state move together, so an
  // append from a pressure tick and one from a helper turn never overwrite each other.
  // Returns the full transcript after the append.
  const appendTranscript = (entries: TranscriptEntry[]): TranscriptEntry[] => {
    const next = [...transcriptRef.current, ...entries];
    transcriptRef.current = next;
    setTranscript(next);
    return next;
  };
  const transcriptEndRef = React.useRef<HTMLDivElement>(null);
  const isEndingCallRef = React.useRef(false);
  const hangupTimerRef = React.useRef<any>(null);
  // Set once Mum has hung up herself; guards against a second end (helper or speech callback).
  const mumHungUpRef = React.useRef(false);
  const actedAloneRef = React.useRef(false);
  const mumHangUpTimerRef = React.useRef<any>(null);
  // Reason from Mum's call_ended event, used when the call is logged as ended by the victim.
  const mumEndReasonRef = React.useRef<string>("hangup");
  // Resolves when the in-flight pressure tick finishes; a helper turn waits on it before sending.
  const pressureTickPromiseRef = React.useRef<Promise<void> | null>(null);
  const isSpeakerOnRef = React.useRef(isSpeakerOn);
  React.useEffect(() => {
    isSpeakerOnRef.current = isSpeakerOn;
  }, [isSpeakerOn]);

  React.useEffect(() => () => {
    if (mumHangUpTimerRef.current) {
      clearTimeout(mumHangUpTimerRef.current);
      mumHangUpTimerRef.current = null;
    }
  }, []);

  React.useEffect(() => {
    transcriptRef.current = transcript;
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript, isLoading]);

  // Synchronize duration cleanly without updating parent during child render
  React.useEffect(() => {
    if (onDurationChange && (status === "active" || status === "minimized")) {
      onDurationChange(formatTimer(seconds));
    }
  }, [seconds, status, onDurationChange]);

  const prevCallModeRef = React.useRef(callMode);
  const prevStatusRef = React.useRef(status);
  const prevScenarioIdRef = React.useRef(scenarioId);
  const prevCallIdRef = React.useRef(callId);
  const statusRef = React.useRef(status);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const isSendingRef = React.useRef(false);
  React.useEffect(() => {
    statusRef.current = status;
  }, [status]);
  /* extra status comment
  }, [status]); void (() => {

  */
  // Stop microphone listening & clear VAD timers
  const stopListening = React.useCallback(() => {
    if (silenceTimerRef.current) {
      clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
    if (reconnectTimerRef.current) {
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }
    isListeningRef.current = false;
    setIsListening(false);
    setInterimTranscript("");
  }, []);

  React.useEffect(() => {
    isMutedRef.current = isMuted;
    if (isMuted) {
      stopListening();
    }
  }, [isMuted, stopListening]);

  // Clean unmount safety
  React.useEffect(() => {
    return () => {
      clearAllCallTimers();
      stopListening();
      speechQueueRef.current.clear();
      audioManager.stopSpeaking();
      audioManager.stopOutgoingRingtone();
      audioManager.stopRingtone();
    };
  }, [clearAllCallTimers, stopListening]);

  // Reset transcript when starting a new incoming/outgoing call, switching scenario, or entering callback_mum
  React.useEffect(() => {
    const isModeChangedToCallback = callMode === "callback_mum" && prevCallModeRef.current !== "callback_mum";
    const isCallInitiated = prevStatusRef.current === "hidden" && (status === "active" || status === "ringing");
    const isScenarioChanged = scenarioId !== prevScenarioIdRef.current;
    const isCallIdChanged = Boolean(callId && callId !== prevCallIdRef.current);

    prevCallModeRef.current = callMode;
    prevStatusRef.current = status;
    prevScenarioIdRef.current = scenarioId;
    prevCallIdRef.current = callId;

    if (status === "hidden") {
      isEndingCallRef.current = false;
      mumHungUpRef.current = false;
      actedAloneRef.current = false;
      pressureExhaustedRef.current = false;
      setPressureExhausted(false);
      emptyPressurePollsRef.current = 0;
      if (mumHangUpTimerRef.current) {
        clearTimeout(mumHangUpTimerRef.current);
        mumHangUpTimerRef.current = null;
      }
      setPressureCards([]);
      setSuggestHangup(false);
      suggestHangupRef.current = false;
      resetCrisisFlash();
      clearAllCallTimers();
      stopListening();
      setMicSpeechCount(0);
      setCallSession((s) => s + 1);
      if (hangupTimerRef.current) {
        clearTimeout(hangupTimerRef.current);
        hangupTimerRef.current = null;
      }
      audioManager.stopOutgoingRingtone();
      audioManager.stopRingtone();
      speechQueueRef.current.clear();
      audioManager.stopSpeaking();
      return;
    }

    // Calling back in the SAME scenario: preserve state, append divider, resume backend call
    if (isCallInitiated && !isScenarioChanged && !isCallIdChanged && transcriptRef.current.length > 1) {
      isEndingCallRef.current = false;
      clearAllCallTimers();
      if (hangupTimerRef.current) {
        clearTimeout(hangupTimerRef.current);
        hangupTimerRef.current = null;
      }
      stopListening();
      setMicSpeechCount(0);
      setCallSession((s) => s + 1);

      // Append a system divider entry marking the gap between calls
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, "0");
      const mm = String(now.getMinutes()).padStart(2, "0");
      const dividerEntry = { sender: "system" as const, text: `Call ended · ${hh}:${mm}`, time: "" };
      const updatedTranscript = [...transcriptRef.current, dividerEntry];
      setTranscript(updatedTranscript);
      transcriptRef.current = updatedTranscript;

      // Resume the backend call (fire-and-forget; ignore errors)
      if (callId) {
        resumeCall(callId).then((st) => {
          if (st?.mood) {
            const mapped = mapMoodToEmotionalState(st.mood);
            if (mapped) {
              emotionalStateRef.current = mapped;
              setEmotionalState(mapped);
              lastKnownMoodRef.current = st.mood;
            }
          }
        }).catch(() => {});
      }
      return;
    }

    if (isCallInitiated || status === "ringing" || isCallIdChanged || isModeChangedToCallback || isScenarioChanged || (transcript.length <= 1 && transcript[0]?.sender === "mum")) {
      internalEvidenceRef.current = null;
      setInternalEvidence(null);
      setPressureCards([]);
      if (isCallIdChanged || isScenarioChanged || isCallInitiated || status === "ringing") {
        pressureExhaustedRef.current = false;
        setPressureExhausted(false);
        deliveredPressureIdsRef.current.clear();
        lastPressureEventSecRef.current = null;
        emptyPressurePollsRef.current = 0;
        hasPolledPressureRef.current = false;
        lastPressurePollAtRef.current = 0;
      }
      isEndingCallRef.current = false;
      mumHungUpRef.current = false;
      actedAloneRef.current = false;
      clearAllCallTimers();
      if (hangupTimerRef.current) {
        clearTimeout(hangupTimerRef.current);
        hangupTimerRef.current = null;
      }
      stopListening();
      setSeconds(0);
      setMicSpeechCount(0);
      setCallSession((s) => s + 1);

      const initialText = currentOpener;

      setTranscript([
        {
          sender: "mum",
          text: initialText,
          time: "00:01",
        },
      ]);
      transcriptRef.current = [
        {
          sender: "mum",
          text: initialText,
          time: "00:01",
        },
      ];
      setTurnCount(1);
      setDisclosedFacts([]);
      setInputText("");
      setIsCrisisEscalated(false);
      setEscalatedLoss(null);
      setLossAmount(parseLossNumber(initialLoss));
      setBankSmsAlert(null);
      setSuggestHangup(false);
      suggestHangupRef.current = false;
      resetCrisisFlash();

      if (callMode === "callback_mum" || currentPhase === "pre_incident" || phase === "pre_incident") {
        setEmotionalState("ANXIOUS");
        emotionalStateRef.current = "ANXIOUS";
        lastKnownMoodRef.current = "anxious";
      } else {
        setEmotionalState("PANIC_MAX");
        emotionalStateRef.current = "PANIC_MAX";
        lastKnownMoodRef.current = "panicked";
      }
    }
  }, [scenarioId, language, currentOpener, status, currentPhase, callMode, stopListening]);

  const handleSendTurnRef = React.useRef<(text?: string) => Promise<void>>(async () => {});

  // Hands-free continuous live listening
  const startContinuousListening = React.useCallback((force: boolean = false) => {
    if (!force && (!continuousVoiceRef.current || isMutedRef.current)) return;
    if (isSpeakingRef.current || isLoadingRef.current || suggestHangupRef.current) return;
    if (statusRef.current !== "active") return;

    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognition) return;
    if (isListeningRef.current) return;

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }

      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang =
        language === "chinese" ? "zh-CN" : language === "malay" ? "ms-MY" : "en-MY";

      recognition.onstart = () => {
        if (statusRef.current !== "active" || isSpeakingRef.current) {
          try { recognition.abort(); } catch {}
          return;
        }
        isListeningRef.current = true;
        setIsListening(true);
        setInterimTranscript("");
      };

      recognition.onspeechstart = () => {
        if (isSpeakingRef.current || isLoadingRef.current || statusRef.current !== "active" || isMutedRef.current) return;
        setMicSpeechCount((c) => c + 1);
      };

      recognition.onresult = (event: any) => {
        if (isSpeakingRef.current || isLoadingRef.current || statusRef.current !== "active" || isMutedRef.current) return;

        let interim = "";
        let final = "";
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) {
            final += event.results[i][0].transcript;
          } else {
            interim += event.results[i][0].transcript;
          }
        }

        const spoken = (final || interim).trim();
        if (spoken) {
          setInterimTranscript(spoken);

          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
          }

          // If speech reached a final result or user paused for 1.2s, auto-send advice turn
          const delay = final.trim().length > 1 ? 650 : 1200;
          silenceTimerRef.current = safeSetTimeout(() => {
            if (isSpeakingRef.current || isLoadingRef.current || statusRef.current !== "active") return;
            stopListening();
            if (handleSendTurnRef.current) {
              handleSendTurnRef.current(spoken);
            }
          }, delay);
        }
      };

      recognition.onerror = (e: any) => {
        if (e.error !== "no-speech") {
          console.warn("Speech recognition warning:", e.error);
        }
      };

      recognition.onend = () => {
        isListeningRef.current = false;
        setIsListening(false);
        // Continuous keepalive
        if (
          continuousVoiceRef.current &&
          !isSpeakingRef.current &&
          !isLoadingRef.current &&
          !suggestHangupRef.current &&
          statusRef.current === "active"
        ) {
          if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
          reconnectTimerRef.current = safeSetTimeout(() => {
            startContinuousListening();
          }, 350);
        }
      };

      recognition.start();
    } catch (err) {
      console.warn("Recognition start failed:", err);
      isListeningRef.current = false;
      setIsListening(false);
    }
  }, [language, stopListening, safeSetTimeout]);

  // Audio ringtone & call timer lifecycle
  React.useEffect(() => {
    if (status === "ringing") {
      audioManager.startRingtone();
    } else if (status === "active" || status === "minimized") {
      audioManager.stopRingtone();

      const timer = setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);

      let connectTimeout: any = null;

      if (seconds === 0) {
        if (isOutgoingCall) {
          // Realistic Outgoing Call: Dialing Mum with outgoing ringtone, auto-answers after 1.5s
          setIsConnectingOutgoing(true);
          audioManager.startOutgoingRingtone();

          connectTimeout = safeSetTimeout(() => {
            audioManager.stopOutgoingRingtone();
            audioManager.playConnectTone();
            setIsConnectingOutgoing(false);

            // Realistic file forwarding trigger: Mum says "Wait ah, I just forwarded the file to your WhatsApp!"
            if (!hasForwardedFile && onForwardFile && callMode !== "callback_mum") {
              safeSetTimeout(() => {
                if (statusRef.current === "active" || statusRef.current === "minimized") {
                  onForwardFile();
                }
              }, 1800);
            }

            // Ticket 21: On same-scenario callback (transcript already has turns), do NOT speak or append currentOpener.
            // Instead append and speak a short fixed callback greeting from Mum.
            const isSameScenarioCallback =
              callMode !== "callback_mum" &&
              (transcriptRef.current.some((t) => t.sender === "user" || t.sender === "system") ||
                transcriptRef.current.length > 1);

            const callbackGreeting = "Hello? Boy, you called back! What should mummy do now?";
            if (isSameScenarioCallback) {
              const callbackTime = formatTimer(seconds || 1);
              appendTranscript([{ sender: "mum" as const, text: callbackGreeting, time: callbackTime }]);
              globalEventLogger.recordMessage("mum", callbackGreeting, seconds * 1000);
            }

            const textToSpeak = isSameScenarioCallback ? callbackGreeting : currentOpener;
            const speakEmotion = isSameScenarioCallback
              ? (emotionalStateRef.current || (currentPhase === "pre_incident" ? "ANXIOUS" : "PANIC_MAX"))
              : (callMode === "callback_mum" ? "ANXIOUS" : (currentPhase === "pre_incident" ? "ANXIOUS" : "PANIC_MAX"));

            if (isSpeakerOn && !isMuted) {
              audioManager.speak(
                textToSpeak,
                { emotionalState: speakEmotion, isMuted: false },
                () => {
                  setIsSpeaking(true);
                  isSpeakingRef.current = true;
                  stopListening();
                  setTtsEngine(audioManager.getActiveEngine());
                },
                () => {
                  setIsSpeaking(false);
                  isSpeakingRef.current = false;
                  if (continuousVoiceRef.current && !suggestHangupRef.current) {
                    safeSetTimeout(() => {
                      startContinuousListening();
                    }, 300);
                  }
                }
              );
            } else if (continuousVoiceRef.current) {
              safeSetTimeout(() => {
                startContinuousListening();
              }, 400);
            }
          }, 2500);
        } else {
          // Normal Incoming Call (already accepted by user)
          audioManager.playConnectTone();
          setIsConnectingOutgoing(false);

          connectTimeout = safeSetTimeout(() => {
            // Realistic file forwarding trigger: Mum says "Wait ah, I just forwarded the file to your WhatsApp!"
            if (!hasForwardedFile && onForwardFile && callMode !== "callback_mum") {
              safeSetTimeout(() => {
                if (statusRef.current === "active" || statusRef.current === "minimized") {
                  onForwardFile();
                }
              }, 1800);
            }

            if (isSpeakerOn && !isMuted) {
              audioManager.speak(
                currentOpener,
                { emotionalState: callMode === "callback_mum" ? "ANXIOUS" : (currentPhase === "pre_incident" ? "ANXIOUS" : "PANIC_MAX"), isMuted: false },
                () => {
                  setIsSpeaking(true);
                  isSpeakingRef.current = true;
                  stopListening();
                  setTtsEngine(audioManager.getActiveEngine());
                },
                () => {
                  setIsSpeaking(false);
                  isSpeakingRef.current = false;
                  if (continuousVoiceRef.current && !suggestHangupRef.current) {
                    safeSetTimeout(() => {
                      startContinuousListening();
                    }, 300);
                  }
                }
              );
            } else {
              if (continuousVoiceRef.current) {
                safeSetTimeout(() => {
                  startContinuousListening();
                }, 600);
              }
            }
          }, 500);
        }
      }

      return () => {
        clearInterval(timer);
        if (connectTimeout) clearTimeout(connectTimeout);
        audioManager.stopOutgoingRingtone();
      };
    } else {
      audioManager.stopRingtone();
      audioManager.stopOutgoingRingtone();
      speechQueueRef.current.clear();
      audioManager.stopSpeaking();
      stopListening();
      setSeconds(0);
      setMicSpeechCount(0);
      setCallSession((s) => s + 1);
      setIsConnectingOutgoing(false);
    }
  }, [status, isOutgoingCall, stopListening, startContinuousListening, currentOpener, callMode, currentPhase, isSpeakerOn, isMuted]);


  const handleAcceptCall = () => {
    mumHungUpRef.current = false;
    actedAloneRef.current = false;
    const alreadyStartedForCall =
      Boolean(callId) &&
      typeof globalEventLogger.getCallId === "function" &&
      globalEventLogger.getCallId() === callId &&
      typeof globalEventLogger.getEvents === "function" &&
      globalEventLogger.getEvents().some(
        (ev) => ev.actor === "mum" && ev.type === "message" && ev.t_ms === 0
      );
    if (!alreadyStartedForCall) {
      globalEventLogger.startSession(Date.now(), callId);
      globalEventLogger.recordMessage("mum", currentOpener, 0);
    }
    onAccept();
  };

  const handleDeclineCall = () => {
    stopListening();
    audioManager.stopOutgoingRingtone();
    audioManager.playDisconnectTone();
    speechQueueRef.current.clear();
    audioManager.stopSpeaking();
    globalEventLogger.endSession("declined", "helper");
    onDecline();
  };

  const handleEndCall = () => {
    if (isEndingCallRef.current || mumHungUpRef.current) return;
    isEndingCallRef.current = true;
    setTimeout(() => {
      isEndingCallRef.current = false;
    }, 600);
    clearAllCallTimers();
    stopListening();
    if (hangupTimerRef.current) {
      clearTimeout(hangupTimerRef.current);
      hangupTimerRef.current = null;
    }
    if (mumHangUpTimerRef.current) {
      clearTimeout(mumHangUpTimerRef.current);
      mumHangUpTimerRef.current = null;
    }
    audioManager.stopOutgoingRingtone();
    audioManager.playDisconnectTone();
    speechQueueRef.current.clear();
    audioManager.stopSpeaking();
    globalEventLogger.endSession("hangup", "helper");
    const eventLog = globalEventLogger.getEvents();
    const persisted = transcriptRef.current.filter(
      (t): t is TranscriptEntry & { sender: "mum" | "user" | "bank" | "system" } => t.sender !== "scam"
    );
    onEndCall(formatTimer(seconds), persisted, eventLog);
  };

  // Mum hung up on her own (backend call_ended). Logged as the victim, never as the helper.
  // Reads secondsRef: it is called from timers that may hold an older render's closure.
  const endCallByMum = () => {
    if (mumHungUpRef.current || isEndingCallRef.current) return;
    mumHungUpRef.current = true;
    if (mumHangUpTimerRef.current) {
      clearTimeout(mumHangUpTimerRef.current);
      mumHangUpTimerRef.current = null;
    }
    const nowSeconds = secondsRef.current;
    clearAllCallTimers();
    stopListening();
    audioManager.stopOutgoingRingtone();
    audioManager.playDisconnectTone();
    speechQueueRef.current.clear();
    audioManager.stopSpeaking();
    globalEventLogger.endSession(mumEndReasonRef.current, "victim");
    const eventLog = globalEventLogger.getEvents();
    const withDivider = appendTranscript([
      { sender: "system", text: "Mum hung up", time: formatTimer(nowSeconds) },
    ]);
    const persisted = withDivider.filter(
      (t): t is TranscriptEntry & { sender: "mum" | "user" | "bank" | "system" } => t.sender !== "scam"
    );
    onEndCall(formatTimer(nowSeconds), persisted, eventLog);
  };

  // Mum's last line is spoken, then the call ends. Speech that starts gets to finish: the 3 s
  // fallback only fires when speech never starts. Speech that ends without starting (speaker
  // off, or a failed voice) gets reading time, because nothing was actually played.
  const hangUpAfterMumSpeaks = (text: string, emotion: string) => {
    speechQueueRef.current.clear();
    const clearHangUpTimer = () => {
      if (mumHangUpTimerRef.current) {
        clearTimeout(mumHangUpTimerRef.current);
        mumHangUpTimerRef.current = null;
      }
    };
    clearHangUpTimer();
    let started = false;
    mumHangUpTimerRef.current = window.setTimeout(() => {
      mumHangUpTimerRef.current = null;
      endCallByMum();
    }, MUM_HANGUP_MAX_WAIT_MS);
    audioManager.speak(
      text,
      { emotionalState: emotion, isMuted: !isSpeakerOnRef.current },
      () => {
        started = true;
        clearHangUpTimer();
        setIsSpeaking(true);
        isSpeakingRef.current = true;
        stopListening();
        setTtsEngine(audioManager.getActiveEngine());
      },
      () => {
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        if (started) {
          endCallByMum();
          return;
        }
        clearHangUpTimer();
        const readingMs = Math.min(MUM_HANGUP_READ_MAX_MS, Math.max(MUM_HANGUP_READ_MIN_MS, text.length * MUM_HANGUP_MS_PER_CHAR));
        mumHangUpTimerRef.current = window.setTimeout(() => {
          mumHangUpTimerRef.current = null;
          endCallByMum();
        }, readingMs);
      }
    );
  };

  const handleReplayVoice = (text: string) => {
    if (!isSpeakerOn) setIsSpeakerOn(true);
    stopListening();
    audioManager.speak(
      text,
      { emotionalState, isMuted: false },
      () => {
        setIsSpeaking(true);
        isSpeakingRef.current = true;
        stopListening();
        setTtsEngine(audioManager.getActiveEngine());
      },
      () => {
        setIsSpeaking(false);
        isSpeakingRef.current = false;
        if (continuousVoiceRef.current && !suggestHangupRef.current) {
          safeSetTimeout(() => {
            startContinuousListening();
          }, 300);
        }
      }
    );
  };

  // Toggle Continuous Voice Mute / Unmute
  const toggleSpeechRecognition = () => {
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSpeechUnsupported(true);
      return;
    }

    if (isContinuousVoice) {
      setIsContinuousVoice(false);
      continuousVoiceRef.current = false;
      stopListening();
    } else {
      setIsContinuousVoice(true);
      continuousVoiceRef.current = true;
      startContinuousListening();
    }
  };

  // Applies the effects of Mum's call events (facts, evidence, actions, loss, SMS alerts).
  // Shared by the helper's turn and by scripted pressure turns. Returns whether the call ended.
  const applyCallEvents = (events: CallEvent[] | undefined, state: CallState | undefined): { sawCallEnded: boolean } => {
    let sawCallEnded = false;
    if (events && events.length > 0) {
      for (const ev of events) {
        if (ev.type === "call_ended") {
          // Logged once, by endCallByMum as the victim (avoids a second call_ended from mum).
          sawCallEnded = true;
          if (typeof ev.payload?.reason === "string" && ev.payload.reason) {
            mumEndReasonRef.current = ev.payload.reason;
          }
          continue;
        }
        globalEventLogger.record("mum", ev.type as any, ev.payload, (secondsRef.current || 0) * 1000);
        if (ev.type === "fact_revealed" && ev.payload?.fact_id) {
          setDisclosedFacts((prev) => [...new Set([...prev, ev.payload.fact_id])]);
        } else if (ev.type === "evidence_sent") {
          if (onForwardFile) {
            onForwardFile();
          }
          const evidenceData = ev.payload?.evidence;
          if (evidenceData) {
            const muleTruth = evidenceData.tool_truth?.semak_mule;
            const internalEv = {
              mule_bank: muleTruth?.bank || "",
              mule_account: muleTruth?.account || "",
              loss_amount: escalatedLoss || initialLoss || "",
              victim_bank: "",
              isKillSwitchActive: false,
            };
            internalEvidenceRef.current = internalEv;
            setInternalEvidence(internalEv);
            if (onEvidenceCollected) onEvidenceCollected(internalEv);
          }
        } else if (ev.type === "call_ended") {
          sawCallEnded = true;
        } else if (ev.type === "action_taken") {
          const actPayload = ev.payload;
          const smsAlert = actPayload?.sms_alert || actPayload?.action?.sms_alert;
          const newLoss = typeof actPayload?.money_lost === "number"
            ? actPayload.money_lost
            : (typeof state?.money_lost === "number" ? state.money_lost : null);

          let formattedLoss = "";
          if (newLoss !== null && newLoss !== undefined) {
            setLossAmount(newLoss);
            formattedLoss = formatRM(newLoss);
            setEscalatedLoss(formattedLoss);
            setIsCrisisEscalated(true);

            const prev = internalEvidenceRef.current || internalEvidence;
            const updated = {
              mule_bank: prev?.mule_bank || "",
              mule_account: prev?.mule_account || "",
              loss_amount: formattedLoss,
              victim_bank: prev?.victim_bank || "",
              isKillSwitchActive: prev?.isKillSwitchActive || false,
            };
            internalEvidenceRef.current = updated;
            setInternalEvidence(updated);
            if (onEvidenceCollected) onEvidenceCollected(updated);
          }

          if (smsAlert) {
            setBankSmsAlert(smsAlert);
            const smsTime = formatTimer((secondsRef.current || 0) + 1);
            appendTranscript([
              {
                sender: "bank",
                text: smsAlert,
                time: smsTime,
              },
            ]);
          }
        }
      }
    }
    if (state && typeof state.money_lost === "number" && state.actions_taken && state.actions_taken.length > 0) {
      setLossAmount(state.money_lost);
      const totalLoss = formatRM(state.money_lost);
      setEscalatedLoss(totalLoss);
      setIsCrisisEscalated(true);
    }

    return { sawCallEnded };
  };

  const togglePressureCard = (key: string) => {
    setPressureCards((prev) => prev.map((c) => (c.key === key ? { ...c, collapsed: !c.collapsed } : c)));
  };

  const markPressureExhausted = React.useCallback(() => {
    if (!pressureExhaustedRef.current) {
      pressureExhaustedRef.current = true;
      setPressureExhausted(true);
    }
  }, []);

  React.useEffect(() => {
    pressureExhaustedRef.current = false;
    setPressureExhausted(false);
    deliveredPressureIdsRef.current.clear();
    lastPressureEventSecRef.current = null;
    emptyPressurePollsRef.current = 0;
    hasPolledPressureRef.current = false;
    lastPressurePollAtRef.current = 0;
  }, [callId, scenarioId]);

  // Scripted scammer pressure: fetch events due now, show them, then play Mum's reaction.
  // Pauses when the call is minimized (e.g. hotline/background) and stops once ended or exhausted.
  const runPressureTick = async () => {
    const id = callId;
    if (
      !id ||
      pressureExhaustedRef.current ||
      callMode === "callback_mum" ||
      isFrozen ||
      pressureInFlightRef.current ||
      isSendingRef.current ||
      isLoadingRef.current ||
      actedAloneRef.current ||
      suggestHangupRef.current ||
      mumHungUpRef.current ||
      isEndingCallRef.current
    )
      return;
    // Mum is still talking (a helper reply or an earlier pressure reply): do not start a tick
    // now, or its reply would cut hers off. The next tick picks the events up.
    if (isSpeakingRef.current) return;
    if (statusRef.current !== "active") return;
    pressureInFlightRef.current = true;
    hasPolledPressureRef.current = true;
    lastPressurePollAtRef.current = Date.now();
    let resolveTick: () => void = () => {};
    pressureTickPromiseRef.current = new Promise<void>((resolve) => { resolveTick = resolve; });
    try {
      const res = await fetchPressureEvents(id, secondsRef.current * 1000);
      if (
        actedAloneRef.current ||
        suggestHangupRef.current ||
        mumHungUpRef.current ||
        isEndingCallRef.current
      ) {
        return;
      }
      const events = res?.events ?? [];
      const nowTime = formatTimer(secondsRef.current);

      const rawDeliveredIds = (res?.state as { delivered_pressure_ids?: unknown } | undefined)?.delivered_pressure_ids;
      const stateDeliveredIds: string[] = Array.isArray(rawDeliveredIds)
        ? rawDeliveredIds.filter((x): x is string => typeof x === "string")
        : [];
      for (const deliveredId of stateDeliveredIds) {
        deliveredPressureIdsRef.current.add(deliveredId);
      }

      if (events.length > 0) {
        for (const ev of events) {
          deliveredPressureIdsRef.current.add(ev.id);
        }
        lastPressureEventSecRef.current = secondsRef.current;
        emptyPressurePollsRef.current = 0;

        const cards: PressureCard[] = events.map((ev, i) => ({
          ...ev,
          key: `${ev.id}-${Date.now()}-${i}`,
          collapsed: false,
        }));
        setPressureCards((prev) => [...prev, ...cards].slice(-2));
        for (const card of cards) {
          safeSetTimeout(() => {
            setPressureCards((prev) => prev.map((c) => (c.key === card.key ? { ...c, collapsed: true } : c)));
          }, PRESSURE_CARD_COLLAPSE_MS);
        }
        const scamEntries: TranscriptEntry[] = events.map((ev) => ({
          sender: "scam" as const,
          from: ev.sender,
          text: ev.text,
          time: nowTime,
        }));
        appendTranscript(scamEntries);
        if (onPressureItem) {
          for (const ev of events) {
            if (ev.kind === "sms" || ev.kind === "email") onPressureItem(ev);
          }
        }
      } else {
        emptyPressurePollsRef.current += 1;
      }

      if (res?.reply) {
        globalEventLogger.recordMessage("mum", res.reply, secondsRef.current * 1000);
        appendTranscript([{ sender: "mum", text: res.reply, time: nowTime }]);
      }

      const applied = applyCallEvents(res?.events_raw, res?.state);
      const mumEnded = applied.sawCallEnded || Boolean(res?.state?.ended);
      if (res?.state?.mood) {
        const mapped = mapMoodToEmotionalState(res.state.mood);
        if (mapped) {
          emotionalStateRef.current = mapped;
          setEmotionalState(mapped);
          lastKnownMoodRef.current = res.state.mood;
        }
      }

      const backendExhausted =
        (res as any)?.has_more === false ||
        (res as any)?.remaining_pressure_count === 0 ||
        Boolean(res?.state?.frozen);
      const clientExhausted =
        events.length === 0 &&
        emptyPressurePollsRef.current >= 2 &&
        (deliveredPressureIdsRef.current.size > 0
          ? lastPressureEventSecRef.current !== null &&
            secondsRef.current - lastPressureEventSecRef.current >= PRESSURE_EXHAUST_IDLE_AFTER_DELIVERY_S
          : secondsRef.current >= PRESSURE_EXHAUST_NO_EVENTS_S);

      if (mumEnded || backendExhausted || clientExhausted) {
        markPressureExhausted();
      }

      if (mumEnded) {
        // Same hang-up path as a helper turn: her reply plays, then the call ends.
        setSuggestHangup(true);
        if (res?.reply) {
          hangUpAfterMumSpeaks(res.reply, emotionalStateRef.current);
        } else {
          endCallByMum();
        }
      } else if (res?.reply && isSpeakerOn) {
        speechQueueRef.current.enqueue(
          res.reply,
          { emotionalState: emotionalStateRef.current, isMuted: false },
          () => {
            setIsSpeaking(true);
            isSpeakingRef.current = true;
            stopListening();
            setTtsEngine(audioManager.getActiveEngine());
          },
          () => {
            setIsSpeaking(false);
            isSpeakingRef.current = false;
            if (continuousVoiceRef.current && !suggestHangupRef.current) {
              safeSetTimeout(() => {
                startContinuousListening();
              }, 300);
            }
          }
        );
      }
    } catch (err: any) {
      // Stop polling if the call no longer exists on the backend; otherwise retry on next tick.
      const msg = String(err?.message || "");
      if (/\b404\b|not found/i.test(msg)) {
        markPressureExhausted();
      }
    } finally {
      pressureInFlightRef.current = false;
      resolveTick();
    }
  };

  const runPressureTickRef = React.useRef<() => Promise<void>>(async () => {});
  React.useEffect(() => {
    runPressureTickRef.current = runPressureTick;
  });

  React.useEffect(() => {
    secondsRef.current = seconds;
  }, [seconds]);

  const shouldPollPressure = Boolean(
    callId &&
    status === "active" &&
    callMode !== "callback_mum" &&
    !isFrozen &&
    !suggestHangup &&
    !pressureExhausted
  );
  React.useEffect(() => {
    if (!shouldPollPressure) return;
    const elapsedSinceLastPoll =
      lastPressurePollAtRef.current > 0 ? Date.now() - lastPressurePollAtRef.current : Infinity;
    const initialDelay = !hasPolledPressureRef.current
      ? PRESSURE_FIRST_POLL_MS
      : Math.max(PRESSURE_FIRST_POLL_MS, PRESSURE_POLL_MS - elapsedSinceLastPoll);

    let interval: number | null = null;
    const first = window.setTimeout(() => {
      void runPressureTickRef.current();
      interval = window.setInterval(() => {
        void runPressureTickRef.current();
      }, PRESSURE_POLL_MS);
    }, initialDelay);

    return () => {
      window.clearTimeout(first);
      if (interval !== null) {
        window.clearInterval(interval);
      }
    };
  }, [callId, shouldPollPressure]);

  // Send player's spoken advice turn to Mum (Victim Agent)
  const handleSendTurn = async (overrideText?: string) => {
    const text = overrideText || inputText;
    if (
      !text.trim() ||
      isSendingRef.current ||
      isLoading ||
      actedAloneRef.current ||
      mumHungUpRef.current ||
      isEndingCallRef.current
    )
      return;

    isSendingRef.current = true;
    stopListening();
    setSendError(null);
    setInputText("");
    const interruptedForTurn = pendingInterruptedRef.current;
    pendingInterruptedRef.current = null;
    setPrivacyPreview(null);
    const currentDuration = formatTimer(seconds);

    globalEventLogger.recordMessage("helper", text, seconds * 1000);

    const userEntry = {
      sender: "user" as const,
      text: text,
      time: currentDuration,
    };
    // Show the helper's line at once, then wait for any pressure tick already running so the
    // two never reach the backend or the transcript at the same time.
    const updatedTranscript = appendTranscript([userEntry]);
    const userIndex = updatedTranscript.length - 1;
    if (pressureInFlightRef.current && pressureTickPromiseRef.current) {
      await pressureTickPromiseRef.current;
    }

    if (onAdviceSent) {
      onAdviceSent(text);
    }

    setIsLoading(true);

    try {
      let replyContent = "";
      let emotionalStateVal = emotionalStateRef.current;
      let suggestHangupVal = false;
      let mumEnded = false;

      if (callMode === "callback_mum") {
        replyContent = language === "chinese"
          ? "真的吗？！谢天谢地！好彩有你啊 Ah boy！那笔钱截住了我就彻底安心了！我以后绝对不会乱按陌生链接了！我先准备下等你去警局做正式笔录，你路上小心啊，bye bye！"
          : "Really?! Oh thank God! Thank goodness you acted so fast Ah boy! The money is saved! I will never click suspicious links again! I'll get ready for the police report, take care on the road, bye bye!";
        suggestHangupVal = true;
        emotionalStateVal = "CALM";
        lastKnownMoodRef.current = "calm";
      } else if (callId) {
        const res = interruptedForTurn
          ? await sendCallMessage(callId, text, seconds * 1000, interruptedForTurn)
          : await sendCallMessage(callId, text, seconds * 1000);
        replyContent = res.reply;
        if (res.privacy_preview && res.privacy_preview.masked_text !== text) {
          setPrivacyPreview({
            index: userIndex,
            typed: text,
            masked_text: res.privacy_preview.masked_text,
            masked_by: res.privacy_preview.masked_by,
          });
        }
        suggestHangupVal = res.state.ended;

        const { sawCallEnded } = applyCallEvents(res.events, res.state);
        if (sawCallEnded) suggestHangupVal = true;
        mumEnded = Boolean(res.state.ended || sawCallEnded);

        if (res.state && res.state.mood) {
          const mapped = mapMoodToEmotionalState(res.state.mood);
          if (mapped) {
            emotionalStateVal = mapped;
            lastKnownMoodRef.current = res.state.mood;
          } else {
            emotionalStateVal = emotionalStateRef.current;
          }
        } else {
          emotionalStateVal = emotionalStateRef.current;
        }
      } else {
        const history: ChatMessageItem[] = updatedTranscript.map((t) => ({
          role: t.sender === "user" ? ("user" as const) : ("assistant" as const),
          content: t.text,
          timestamp: t.time,
        }));
        const res = await sendChatTurn({
          scenario_id: scenarioId,
          user_message: text,
          conversation_history: history,
          disclosed_fact_ids: disclosedFacts,
          turn_count: turnCount,
          call_mode: true,
          language: language,
          mood: lastKnownMoodRef.current,
        });

        replyContent = res.reply;
        emotionalStateVal =
          res.emotional_state ||
          (res.mood ? mapMoodToEmotionalState(res.mood) : undefined) ||
          emotionalStateRef.current;
        suggestHangupVal = res.suggest_hangup;
        if (res.mood) {
          lastKnownMoodRef.current = res.mood;
        } else if (res.emotional_state) {
          lastKnownMoodRef.current = mapEmotionalStateToMood(res.emotional_state) || lastKnownMoodRef.current;
        }

        if (res.crisis_escalated) {
          setIsCrisisEscalated(true);
          if (res.loss_amount) {
            setEscalatedLoss(res.loss_amount);
            setLossAmount(parseLossNumber(res.loss_amount));
          }
          if (res.phase_transition) {
            setCurrentPhase(res.phase_transition);
          }
        }

        if (res.new_disclosed_fact_ids && res.new_disclosed_fact_ids.length > 0) {
          setDisclosedFacts((prev) => [
            ...new Set([...prev, ...res.new_disclosed_fact_ids]),
          ]);
        }

        if (res.evidence_collected || res.mule_bank) {
          const ev = {
            mule_bank: res.mule_bank || "",
            mule_account: res.mule_account || "",
            loss_amount: res.loss_amount || escalatedLoss || initialLoss || "",
            victim_bank: "",
            isKillSwitchActive: res.kill_switch_confirmed ?? true,
          };
          internalEvidenceRef.current = ev;
          setInternalEvidence(ev);
          if (onEvidenceCollected) onEvidenceCollected(ev);
        }

        if ((res.file_forwarded || /forward|转发|发给你了/i.test(replyContent)) && onForwardFile) {
          onForwardFile();
        }
      }

      const replyTime = formatTimer(seconds + 1);
      globalEventLogger.recordMessage("mum", replyContent, (seconds + 1) * 1000);
      appendTranscript([{ sender: "mum" as const, text: replyContent, time: replyTime }]);

      emotionalStateRef.current = emotionalStateVal;
      setEmotionalState(emotionalStateVal);
      setTurnCount((prev) => prev + 1);

      if (onTurnComplete) {
        onTurnComplete(text, replyContent, emotionalStateVal);
      }

      if (!isChatDrawerOpen) {
        setHasNewMessagePing(true);
      }

      if (mumEnded && !mumHungUpRef.current) {
        // Mum hangs up herself: her reply plays, then the call ends.
        setSuggestHangup(true);
        hangUpAfterMumSpeaks(replyContent, emotionalStateVal);
      } else if (suggestHangupVal || callMode === "callback_mum") {
        // Backend-driven hangup suggestion
        setSuggestHangup(true);
        // Play reply completely. NEVER auto-hangup the user without their action!
        speechQueueRef.current.enqueue(
          replyContent,
          { emotionalState: emotionalStateVal, isMuted: !isSpeakerOn },
          () => {
            setIsSpeaking(true);
            isSpeakingRef.current = true;
            stopListening();
            setTtsEngine(audioManager.getActiveEngine());
          },
          () => {
            setIsSpeaking(false);
            isSpeakingRef.current = false;
            // No auto hangup!
          }
        );
      } else {
        if (isSpeakerOn) {
          speechQueueRef.current.enqueue(
            replyContent,
            { emotionalState: emotionalStateVal, isMuted: false },
            () => {
              setIsSpeaking(true);
              isSpeakingRef.current = true;
              stopListening();
              setTtsEngine(audioManager.getActiveEngine());
            },
            () => {
              setIsSpeaking(false);
              isSpeakingRef.current = false;
              if (continuousVoiceRef.current && !suggestHangupRef.current) {
                safeSetTimeout(() => {
                  startContinuousListening();
                }, 300);
              }
            }
          );
        } else {
          if (continuousVoiceRef.current && !suggestHangupRef.current) {
            safeSetTimeout(() => {
              startContinuousListening();
            }, 300);
          }
        }
      }
    } catch (err: any) {
      console.error("Chat turn error:", err);
      // Keep the cut-off note for the retry.
      if (interruptedForTurn && !pendingInterruptedRef.current) pendingInterruptedRef.current = interruptedForTurn;
      // System fault, not a Mum turn: keep it out of the transcript and out of speech.
      setSendError("Could not reach Mum. Your advice is still in the box.");
      // Restore the typed advice unless the helper has already started a new one.
      setInputText((current) => (current.trim() ? current : text));
    } finally {
      setIsLoading(false);
      isSendingRef.current = false;
      setTimeout(() => {
        inputRef.current?.focus();
      }, 50);
    }
  };

  React.useEffect(() => {
    handleSendTurnRef.current = handleSendTurn;
  });

  // Ticket 06: the helper talks over Mum. Stop her voice, cut her last bubble, start listening.
  const handleBargeIn = () => {
    if (
      actedAloneRef.current ||
      suggestHangupRef.current ||
      mumHungUpRef.current ||
      isEndingCallRef.current
    ) {
      return;
    }
    setMicSpeechCount((c) => c + 1);
    setIsInterruptedAnim(true);
    setTimeout(() => {
      setIsInterruptedAnim(false);
    }, 700);
    // Read progress before stopSpeaking() clears the audio element.
    const rawProgress = audioManager.getSpeechProgress();
    const progress = typeof rawProgress === "number" && Number.isFinite(rawProgress) ? rawProgress : 0;
    speechQueueRef.current.clear();
    audioManager.stopSpeaking();
    isSpeakingRef.current = false;
    setIsSpeaking(false);

    const list = transcriptRef.current;
    const mumIndex = list.map((t) => t.sender).lastIndexOf("mum");
    if (mumIndex >= 0) {
      const cut = truncateSpoken(list[mumIndex].text, progress);
      const next = list.map((t, i) => (i === mumIndex ? { ...t, text: cut } : t));
      transcriptRef.current = next;
      setTranscript(next);
      pendingInterruptedRef.current = cut;
    }

    // Hands-free mode may be off; a barge-in always opens the mic.
    startContinuousListening(true);
  };
  React.useEffect(() => {
    bargeInHandlerRef.current = handleBargeIn;
  });

  // Spacebar hotkey to interrupt Mum when she is speaking
  React.useEffect(() => {
    if (status !== "active") return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space" && isSpeakingRef.current) {
        const activeEl = document.activeElement;
        const isInput =
          activeEl &&
          (activeEl.tagName === "INPUT" ||
            activeEl.tagName === "TEXTAREA" ||
            (activeEl as HTMLElement).isContentEditable);
        if (!isInput) {
          e.preventDefault();
          bargeInHandlerRef.current();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [status]); void (() => {
  });

  // Live mic audio stream & analyzer: active during call for real-time waveform & barge-in
  const bargeInActive =
    // live mic active
    !isMuted &&
    status === "active" &&
    !actedAloneRef.current &&
    !suggestHangup &&
    !suggestHangupRef.current &&
    !mumHungUpRef.current &&
    !isEndingCallRef.current;
  React.useEffect(() => {
    if (!bargeInActive) return;
    const media = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    if (!media || typeof media.getUserMedia !== "function") return; // tests / unsupported browsers: fail silently

    let cancelled = false;
    let stream: MediaStream | null = null;
    let ctx: AudioContext | null = null;
    let sourceNode: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let timer: number | null = null;

    media
      .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      .then((s) => {
        if (cancelled) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = s;
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        try {
          ctx = new AudioCtx();
        } catch {
          s.getTracks().forEach((t) => t.stop());
          return;
        }
        if (ctx.state === "suspended" && typeof ctx.resume === "function") {
          ctx.resume().catch(() => {});
        }
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        analyser.smoothingTimeConstant = 0.6;
        sourceNode = ctx.createMediaStreamSource(s);
        sourceNode.connect(analyser);
        setMicAnalyser(analyser);
        const buf = new Float32Array(analyser.fftSize);

        const detector = createBargeInDetector({ threshold: 0.06, minMs: 300 });
        const startedAt = performance.now();
        const openingLevels: number[] = [];
        let floorSet = false;

        timer = window.setInterval(() => {
          if (!analyser || !isSpeakingRef.current) return;
          analyser.getFloatTimeDomainData(buf);
          let sum = 0;
          for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
          const rawLevel = Math.sqrt(sum / buf.length);
          const level = Number.isFinite(rawLevel) ? rawLevel : 0;
          const tMs = performance.now() - startedAt;

          // First 800 ms of playback: learn the echo floor from Mum's own voice.
          if (!floorSet) {
            openingLevels.push(level);
            if (tMs < 800) {
              return;
            }
            floorSet = true;
            detector.setEchoFloor(echoFloorFrom(openingLevels));
          }

          if (detector.push(level, tMs)) { /* keep stream alive
            if (timer !== null) {
              window.clearInterval(timer);
              timer = null;
            }
            try {
              sourceNode?.disconnect();
              analyser?.disconnect();
            } catch {}
            stream?.getTracks().forEach((t) => t.stop());
            ctx?.close().catch(() => {});
      setMicAnalyser(null); */
            detector.reset();
            bargeInHandlerRef.current();
          }
        }, 50);
      })
      .catch(() => {
        // Permission denied or no device: barge-in is simply unavailable.
      });

    return () => {
      cancelled = true;
      if (timer !== null) window.clearInterval(timer);
      try {
        sourceNode?.disconnect();
        analyser?.disconnect();
      } catch {}
      stream?.getTracks().forEach((t) => t.stop());
      ctx?.close().catch(() => {});
      setMicAnalyser(null);
    };
  }, [bargeInActive]);

  // Ticket 41b2: Idle nudges when helper is silent in an active call
  const helperMessageCount = React.useMemo(
    () => transcript.filter((t) => t.sender === "user").length,
    [transcript]
  );
  const activityKey = `${callSession}:${helperMessageCount}:${micSpeechCount}`;

  const isNudgeActive = Boolean(
    (status === "active" || status === "minimized") &&
    callMode !== "callback_mum" &&
    !isConnectingOutgoing &&
    !suggestHangup &&
    !suggestHangupRef.current &&
    !mumHungUpRef.current &&
    !isEndingCallRef.current &&
    !actedAloneRef.current &&
    !isSpeaking &&
    !isLoading &&
    !isSendingRef.current &&
    !pressureInFlightRef.current
  );

  const handleNudge = React.useCallback(
    (n: number) => {
      if (
        callMode === "callback_mum" ||
        actedAloneRef.current ||
        suggestHangupRef.current ||
        mumHungUpRef.current ||
        isEndingCallRef.current ||
        isSpeakingRef.current ||
        isLoadingRef.current ||
        isSendingRef.current ||
        pressureInFlightRef.current ||
        (statusRef.current !== "active" && statusRef.current !== "minimized")
      ) {
        return;
      }
      stopListening();
      const line = nudgeLine(n);
      const nowTime = formatTimer(secondsRef.current);
      appendTranscript([{ sender: "mum", text: line, time: nowTime }]);

      const nudgeEmotion = (isCrisisActive || currentPhase === "post_incident")
        ? "PANIC_MAX"
        : (n <= 1 ? "ANXIOUS" : n === 2 ? "PANIC_HIGH" : "PANIC_MAX");
      emotionalStateRef.current = nudgeEmotion;
      setEmotionalState(nudgeEmotion);
      if (!isCrisisActive && currentPhase !== "post_incident") {
        lastKnownMoodRef.current = n <= 1 ? "anxious" : "panicked";
      }

      globalEventLogger.recordMessage("mum", line, secondsRef.current * 1000);

      if (!isChatDrawerOpen) {
        setHasNewMessagePing(true);
      }

      audioManager.speak(
        line,
        { emotionalState: nudgeEmotion, isMuted: !isSpeakerOnRef.current },
        () => {
          if (
            mumHungUpRef.current ||
            isEndingCallRef.current ||
            actedAloneRef.current ||
            suggestHangupRef.current ||
            (statusRef.current !== "active" && statusRef.current !== "minimized")
          ) {
            audioManager.stopSpeaking();
            return;
          }
          setIsSpeaking(true);
          isSpeakingRef.current = true;
          stopListening();
          setTtsEngine(audioManager.getActiveEngine());
        },
        () => {
          setIsSpeaking(false);
          isSpeakingRef.current = false;
          if (
            continuousVoiceRef.current &&
            !suggestHangupRef.current &&
            !mumHungUpRef.current &&
            !isEndingCallRef.current &&
            !actedAloneRef.current &&
            (statusRef.current === "active" || statusRef.current === "minimized")
          ) {
            safeSetTimeout(() => {
              startContinuousListening();
            }, 300);
          }
        }
      );
    },
    [callMode, isChatDrawerOpen, stopListening, safeSetTimeout, startContinuousListening, isCrisisActive, currentPhase]
  );

  const handleGiveUp = React.useCallback(async () => {
    if (
      !callId ||
      callMode === "callback_mum" ||
      actedAloneRef.current ||
      mumHungUpRef.current ||
      isEndingCallRef.current ||
      isSpeakingRef.current ||
      isLoadingRef.current ||
      isSendingRef.current ||
      pressureInFlightRef.current ||
      (statusRef.current !== "active" && statusRef.current !== "minimized")
    ) {
      return;
    }
    actedAloneRef.current = true;
    mumEndReasonRef.current = "acted_alone";
    suggestHangupRef.current = true;
    setSuggestHangup(true);
    stopListening();
    isLoadingRef.current = true;
    setIsLoading(true);
    try {
      const res = await mumActsAlone(callId, (secondsRef.current || 0) * 1000);
      if (
        mumHungUpRef.current ||
        isEndingCallRef.current ||
        (statusRef.current !== "active" && statusRef.current !== "minimized")
      ) {
        return;
      }
      const reply = res?.reply;
      const nowTime = formatTimer(secondsRef.current + 1);
      if (reply) {
        globalEventLogger.recordMessage("mum", reply, (secondsRef.current + 1) * 1000);
        appendTranscript([{ sender: "mum", text: reply, time: nowTime }]);
      }
      applyCallEvents(res?.events, res?.state);

      if (!isChatDrawerOpen) {
        setHasNewMessagePing(true);
      }

      const panickedEmotion =
        (res?.state?.mood ? mapMoodToEmotionalState(res.state.mood) : undefined) ||
        "PANIC_MAX";
      emotionalStateRef.current = panickedEmotion;
      setEmotionalState(panickedEmotion);
      lastKnownMoodRef.current = "panicked";

      if (reply) {
        hangUpAfterMumSpeaks(reply, panickedEmotion);
      } else {
        endCallByMum();
      }
    } catch (err) {
      console.error("Mum acts alone failed:", err);
      if (
        !isEndingCallRef.current &&
        !mumHungUpRef.current &&
        (statusRef.current === "active" || statusRef.current === "minimized")
      ) {
        endCallByMum();
      }
    } finally {
      isLoadingRef.current = false;
      setIsLoading(false);
    }
  }, [callId, callMode, isChatDrawerOpen, stopListening]);

  useIdleNudge({
    active: isNudgeActive,
    activityKey,
    idleMs: idleNudgeMs,
    onNudge: handleNudge,
    onGiveUp: handleGiveUp,
  });

  if (status === "hidden") return null;

  // 1. WhatsApp Web Ringing Notification Card (1:1 Native Desktop/Web Design matching official WhatsApp)
  if (status === "ringing") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
        <div className="relative w-full max-w-[380px] rounded-2xl border border-white/10 bg-[#111b21] text-white shadow-2xl overflow-hidden flex flex-col">
          {/* Top Header Bar */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-transparent">
            <div className="flex items-center space-x-2">
              <WhatsAppLogo size={20} className="text-[#00a884]" />
              <span className="text-sm font-normal text-white">WhatsApp</span>
            </div>
            <button
              onClick={handleDeclineCall}
              className="-my-3 -mr-2 flex h-11 w-11 items-center justify-center rounded-md text-[#8696a0] hover:text-white transition hover:bg-white/5 cursor-pointer"
              title="Decline call"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Caller Details */}
          <div className="flex flex-col items-center pt-5 pb-2 px-6">
            {/* Contact Avatar Circle (~72px) */}
            <div className="w-[72px] h-[72px] rounded-full bg-[#8696a0]/30 flex items-center justify-center text-gray-300 ring-1 ring-white/10 overflow-hidden mb-4 shadow-md">
              <WdsPersonFilled size={46} className="text-[#8696a0]" />
            </div>

            {/* Caller Phone Number */}
            <h2 className="text-[20px] font-semibold text-white tracking-tight text-center">
              ~Mum
            </h2>

            {/* Caller Phone Number */}
            <p className="text-[13px] text-[#8696a0] mt-0.5 text-center">
              +60 12-883 4912
            </p>

            {/* Subtitle Call Type */}
            <p className="text-[13px] text-[#8696a0] mt-1 text-center font-normal">
              Voice call
            </p>

            {/* Mid Control: Mute Toggle Button */}
            <div className="my-6 flex flex-col items-center space-y-1.5">
              <button
                onClick={() => setIsMuted((prev) => !prev)}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition cursor-pointer ${
                  isMuted
                    ? "bg-white/[0.04] text-[#e2a0a0] ring-1 ring-white/15"
                    : "bg-[#202c33] text-white hover:bg-[#2a3942]"
                }`}
                title={isMuted ? "Unmute microphone" : "Mute microphone"}
              >
                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
              <span className="text-xs text-[#8696a0]" aria-hidden="true">
                {isMuted ? "Unmute" : "Mute"}
              </span>
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="flex items-center justify-between px-5 pb-5 pt-1 space-x-3 w-full">
            {/* Options (...) button removed: it had no handler. Spacer keeps Accept/Decline in the same place. */}
            <div className="w-12 h-12 shrink-0" aria-hidden="true" />

            {/* Accept Call Wide Pill Button */}
            <button
              type="button"
              onClick={handleAcceptCall}
              className="flex-1 h-12 rounded-full bg-[#00a884] hover:bg-[#02906f] active:scale-[0.98] text-black font-semibold text-[15px] flex items-center justify-center space-x-2 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111b21]"
              title="Accept call"
            >
              <Phone className="w-5 h-5 fill-black" />
              <span>Accept</span>
            </button>

            {/* Decline Call Round Button */}
            <button
              type="button"
              onClick={handleDeclineCall}
              className="w-12 h-12 rounded-full bg-[#ea4335] hover:bg-red-600 active:scale-95 text-white flex items-center justify-center cursor-pointer transition shadow-md shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#111b21]"
              title="Decline call"
            >
              <PhoneOff className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. Minimized Floating Call Dock
  if (status === "minimized") {
    return (
      <div
        onClick={onExpand}
        className="fixed bottom-6 right-6 z-50 flex cursor-pointer items-center space-x-3.5 rounded-2xl border border-[#00a884]/50 bg-[#182229] px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-md transition hover:border-[#00a884] group select-none animate-in slide-in-from-bottom-4"
        title="Ongoing call - Click to expand window"
      >
        <div className="relative">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#128C7E] text-white shadow">
            <User className="h-5 w-5" />
          </div>
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#00a884] shadow">
            <PhoneCall className="h-2.5 w-2.5 text-black" />
          </span>
        </div>

        <div>
          <div className="flex items-center space-x-1.5">
            <span className="text-xs font-bold text-gray-100">Mum</span>
            <span className="text-[10px] text-[#00a884] font-medium">• In Call</span>
            {isFrozen && (
              <span className="text-[9px] bg-white/[0.04] text-[#a8bccb] border border-white/10 px-1.5 py-0.2 rounded-full font-mono font-semibold">
                Frozen
              </span>
            )}
          </div>
          <div className="flex items-center space-x-1.5 text-xs font-mono font-bold text-[#00a884]">
            <span>{formatTimer(seconds)}</span>
            {isSpeaking && (
              <span className="text-[10px] text-[#d8bd86] font-normal">
                (Speaking...)
              </span>
            )}
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center space-x-3 pl-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsMuted(!isMuted);
            }}
            aria-pressed={isMuted}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition ${
              isMuted ? "bg-white/[0.04] text-[#e2a0a0] ring-1 ring-white/15" : "bg-white/10 text-white hover:bg-white/20"
            }`}
            title={isMuted ? "Unmute" : "Mute"}
          >
            {isMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleEndCall();
            }}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#ea4335] text-white shadow transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#182229]"
            title="End Call"
          >
            <PhoneOff className="h-3.5 w-3.5" />
          </button>
          <div className="pl-1 text-gray-400 group-hover:text-white">
            <Maximize2 className="h-4 w-4" />
          </div>
        </div>
      </div>
    );
  }

  // 3. Authentic 1:1 Desktop WhatsApp Calling Window (Screenshot 2 Match)
  const glowLevel = panicGlowLevel(emotionalState);
  const effectiveLevel = isCrisisFlash ? "red" : glowLevel;
  const srPanicText =
    effectiveLevel === "red"
      ? "Mum: panicking"
      : effectiveLevel === "amber"
      ? "Mum: worried"
      : "Mum: calm";

  return (
    <div className={`fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs animate-in fade-in ${
      isMaximized ? "p-0" : "p-2 sm:p-4"
    }`}>
      {/* Main Calling Window Frame */}
      <div
        data-testid="call-window"
        data-maximized={isMaximized ? "true" : "false"}
        className={`relative flex flex-col border border-white/10 bg-[#111b21] shadow-2xl overflow-hidden transition-all duration-300 w-full ${
          isShaking ? "call-shake" : ""
        } ${
          isMaximized
            ? "max-w-none w-full h-[100dvh] max-h-none rounded-none border-none"
            : isBrowserOpen
            ? "max-w-[1240px] h-[94vh] max-h-[720px] rounded-3xl"
            : isChatDrawerOpen
            ? "max-w-[880px] h-[92vh] max-h-[640px] rounded-3xl"
            : "max-w-[620px] h-[540px] rounded-3xl"
        }`}
        onAnimationEnd={(e) => {
          if (e.animationName === "call-shake") {
            endShake();
          }
        }}
      >
        {/* Ticket 08: Panic edge glow overlay */}
        <div
          data-testid="panic-glow"
          data-level={effectiveLevel}
          aria-hidden="true"
          className={`absolute inset-0 pointer-events-none z-[5] ${
            isMaximized ? "rounded-none" : "rounded-3xl"
          } ${
            effectiveLevel === "red" && !isCrisisFlash ? "panic-breathe" : ""
          }`}
          style={{
            boxShadow:
              effectiveLevel === "red"
                ? "inset 0 0 64px 10px rgba(255,64,64,.38)"
                : effectiveLevel === "amber"
                ? "inset 0 0 48px 6px rgba(245,180,60,.28)"
                : "inset 0 0 0 0 transparent",
            transition: isCrisisFlash ? "none" : "box-shadow 1200ms ease",
            opacity: isCrisisFlash ? 1 : undefined,
          }}
        />

        {/* Top Window Titlebar (Screenshot 2 Match: WhatsApp, Lock, Window controls) */}
        <div className="flex h-10 items-center justify-between px-4 bg-[#182229] border-b border-white/5 select-none shrink-0 relative z-10">
          {/* Left: WhatsApp Brand Icon & Text */}
          <div className="flex items-center space-x-2">
            <div className="flex h-4 w-4 items-center justify-center rounded-full bg-[#00a884] text-black">
              <Phone className="h-2.5 w-2.5 fill-black" />
            </div>
            <span className="text-xs font-semibold text-gray-200">WhatsApp</span>
          </div>

          {/* Center: End-to-end encrypted */}
          <div className="flex items-center space-x-1.5 text-[11px] text-gray-400 font-medium">
            <Lock className="h-3 w-3 text-gray-400" />
            <span>End-to-end encrypted</span>
          </div>

          {/* Right: Window Controls */}
          <div className="flex items-center space-x-3 text-gray-400">
            <button
              type="button"
              onClick={onMinimize}
              className="rounded-full hover:text-white p-2 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              title="Minimize call"
              aria-label="Minimize call"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsMaximized(!isMaximized)}
              className="rounded-full hover:text-white p-2 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              title={isMaximized ? "Restore call window" : "Maximize call window"}
              aria-label={isMaximized ? "Restore call window" : "Maximize call window"}
            >
              {isMaximized ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                isEndingCallRef.current = false;
                handleEndCall();
              }}
              className="rounded-full hover:text-[#e2a0a0] p-2 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
              title="End call"
              aria-label="End call"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Dynamic Crisis Escalation Alert Banner */}
        {isEmergencyBannerVisible && (
          <EmergencyAlertBanner
            loss={lossAmount}
            countdownSeconds={nsrcCountdown}
          />
        )}

        {/* Callback Mum Success Banner during Outgoing Call */}
        {callMode === "callback_mum" && (
          <div className="bg-white/[0.03] border-b border-white/10 px-4 py-2 flex items-center justify-between text-xs text-[#8cc7ad] shrink-0">
            <div className="flex items-center space-x-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className=" absolute inline-flex h-full w-full rounded-full bg-[#5fae8c] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#5fae8c]"></span>
              </span>
              <ShieldAlert className="h-4 w-4 text-[#8cc7ad] shrink-0" />
              <span className="font-bold">
                997 Freeze Order Active! Reporting stop-payment result to Mum...
              </span>
            </div>
            <span className="font-mono text-[11px] bg-white/[0.04] px-2.5 py-0.5 rounded-full border border-white/10 text-[#8cc7ad]">
              NSRC-2026-997812
            </span>
          </div>
        )}

        {/* Content Body: Left Call Stage + Optional Right Chat Drawer */}
        <div className="flex flex-1 min-h-0 overflow-hidden relative">
          
          {/* Left / Center Call Stage (Screenshot 2 Match) */}
          <div className="flex-1 min-w-0 flex flex-col min-h-0 relative bg-white/[0.03] overflow-hidden">
            {/* Scrollable content area: avatar, status, pressure cards, forwarded card */}
            <div
              data-testid="call-left-scroll"
              className="flex-1 min-h-0 overflow-y-auto flex flex-col items-center p-6"
            >
              {/* Top status indicator badge with real-time AI capsule */}
            <div className="flex items-center space-x-2 z-10 flex-wrap justify-center gap-y-1">
              <span className="sr-only" role="status" aria-live="polite">{srPanicText}</span>
              <span className="text-[10px] font-mono text-[#00a884] font-semibold bg-[#00a884]/10 px-2 py-0.5 rounded-full border border-[#00a884]/20">
                {formatTimer(seconds)}
              </span>
              {isFrozen && (
                <span className="rounded-full bg-white/[0.04] border border-white/10 text-[#a8bccb] px-2.5 py-0.5 text-[10px] font-semibold inline-flex items-center space-x-1 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#7f9bb0]" />
                  <span>Account Frozen</span>
                </span>
              )}
            </div>

            {/* Center Stage: Large Avatar & Contact Info */}
            <div className="w-full max-w-sm flex flex-col items-center justify-center my-auto min-h-0 z-10">
              <div className="relative flex items-center justify-center">
                {/* Speaking Wave Ripple */}
                {isSpeaking && (
                  <>
                    <div className=" absolute h-36 w-36 rounded-full border border-[#00a884]/40 bg-[#00a884]/10" />
                    <div className="absolute h-44 w-44 rounded-full border border-[#00a884]/20" />
                  </>
                )}

                {/* Big Avatar Circle */}
                <div className="h-28 w-28 rounded-full bg-[#374151] flex items-center justify-center text-gray-300 ring-2 ring-white/10 overflow-hidden">
                  <User className="h-16 w-16 text-gray-300" />
                </div>
              </div>

              {/* Contact Name & Safe Number */}
              <h2 className="mt-5 text-2xl font-bold tracking-tight text-white flex items-center space-x-1.5">
                <span>Mum</span>
                <Heart className="h-4 w-4 fill-[#ea4335] text-[#ea4335]" />
              </h2>
              <p className="mt-1 font-mono text-sm text-gray-400">+60 12-883 4912</p>

              {/* Real-time speech status */}
              <div className="mt-2.5 h-7 flex items-center space-x-2">
                {isConnectingOutgoing ? (
                  <span className="inline-flex items-center space-x-1.5 text-xs text-[#00a884] font-medium bg-[#00a884]/15 px-3.5 py-1 rounded-full border border-[#00a884]/30">
                    <PhoneCall className="h-3 w-3" />
                    <span>Calling Mum...</span>
                  </span>
                ) : isSpeaking ? (
                  <span className="inline-flex items-center space-x-1.5 text-xs text-[#00a884] font-medium bg-[#00a884]/15 px-3 py-1 rounded-full border border-[#00a884]/30">
                    <span className="flex space-x-0.5 items-end h-2.5">
                      <span className="w-0.5 bg-[#00a884] h-1.5" style={{ animationDelay: "0ms" }} />
                      <span className="w-0.5 bg-[#00a884] h-2.5" style={{ animationDelay: "150ms" }} />
                      <span className="w-0.5 bg-[#00a884] h-1.5" style={{ animationDelay: "300ms" }} />
                    </span>
                    <span>Mum is speaking...</span>
                  </span>
                ) : isLoading ? (
                  <span className="inline-flex items-center space-x-1.5 text-xs text-[#d8bd86] font-medium bg-white/[0.04] px-3 py-1 rounded-full border border-white/10">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#c9a35f]" />
                    <span>Mum is processing...</span>
                  </span>
                ) : isListening ? (
                  <span className="inline-flex items-center space-x-1.5 text-xs text-[#8cc7ad] font-medium bg-white/[0.04] px-3 py-1 rounded-full border border-white/10">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#00a884]" />
                    <span>Listening to your guidance...</span>
                  </span>
                ) : (
                  <span className="text-xs text-gray-400 font-medium">
                    {seconds === 0 ? "Calling..." : "In call • Encrypted"}
                  </span>
                )}
              </div>

              {/* Scripted scammer pressure: incoming SMS / email / call cards (max 2, collapse after 8s) */}
              {pressureCards.length > 0 && (
                <div data-testid="pressure-cards" className="mt-3.5 w-full max-w-sm space-y-2">
                  {pressureCards.map((card) => {
                    const Icon = card.kind === "sms" ? MessageSquare : card.kind === "email" ? Mail : PhoneIncoming;
                    const label = card.kind === "sms" ? "SMS" : card.kind === "email" ? "Email" : "Incoming call";
                    return (
                      <button
                        key={card.key}
                        type="button"
                        onClick={() => togglePressureCard(card.key)}
                        aria-expanded={!card.collapsed}
                        className="w-full text-left rounded-2xl border border-white/10 bg-white/[0.04] p-3 flex items-start gap-2.5 animate-in slide-in-from-top-2 fade-in duration-300 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                      >
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.04] text-gray-300 shrink-0 border border-white/10">
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] text-gray-400 flex items-center gap-1.5">
                            <span className="font-bold text-gray-100">{card.sender}</span>
                            <span>• {label}</span>
                          </div>
                          {card.subject && (
                            <div className="text-[11px] text-gray-300 font-semibold mt-0.5">{card.subject}</div>
                          )}
                          <div className={`text-[11px] text-gray-200 mt-1 leading-snug ${card.collapsed ? "truncate" : ""}`}>
                            {card.text}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Bank SMS Alert Card */}
              {bankSmsAlert && (
                <div
                  data-testid="bank-sms-alert"
                  className="mt-3.5 w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.04] p-3.5 flex items-start justify-between gap-2.5 animate-in slide-in-from-top-2 fade-in duration-300"
                >
                  <div className="flex-1 min-w-0 flex items-start space-x-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.04] text-[#d8bd86] shrink-0 border border-white/10">
                      <MessageSquare className="h-4.5 w-4.5" />
                    </div>
                    <div className="text-left min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#d8bd86] flex items-center space-x-1.5">
                        <span>Bank SMS Alert</span>
                        <span className="text-[9px] bg-white/[0.04] text-[#e2a0a0] px-1.5 py-0.5 rounded border border-white/10 font-semibold">
                          Transaction
                        </span>
                      </div>
                      <div className="text-[11px] text-gray-200 mt-1 leading-snug font-mono select-text break-words">
                        {bankSmsAlert}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setBankSmsAlert(null)}
                    className="text-gray-400 hover:text-white p-2 rounded-full hover:bg-white/10 cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
                    title="Dismiss SMS alert"
                    aria-label="Dismiss SMS alert"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Pre-incident: Forwarded File Banner - ONLY shown when Mum forwarded the file */}
              {hasForwardedFile && !isCrisisActive && callMode !== "callback_mum" && (
                <div className="mt-3.5 w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.04] p-3 flex items-center justify-between gap-2.5 animate-in slide-in-from-top-2 fade-in duration-300">
                  <div className="flex items-center space-x-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.04] text-[#00a884] shrink-0 border border-white/10">
                      <FileText className="h-4.5 w-4.5" />
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-bold text-white flex items-center space-x-1.5">
                        <span>Forwarded File in Chat</span>
                        <span className="text-[11px] bg-white/[0.04] text-[#8cc7ad] px-1.5 py-0.5 rounded border border-white/10">Just Received</span>
                      </div>
                      <div className="text-[10px] text-gray-300 mt-0.5 leading-snug">
                        Mum: "I forwarded it to you in chat!"
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (onInspectFile) {
                        onInspectFile();
                      } else {
                        onMinimize();
                      }
                    }}
                    className="shrink-0 rounded-xl bg-[#00a884] hover:bg-[#06cf9c] px-3 py-1.5 text-xs font-bold text-black shadow-lg transition active:scale-95 cursor-pointer flex items-center space-x-1"
                    title="Minimize call to view chat"
                  >
                    <span>View</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              )}
            </div>

            </div>

            {/* User Speaking Station: Google Gemini Butterfly Waveform Bar */}
            <div
              data-testid="user-voice-station"
              className="self-center flex flex-col items-center justify-center mb-1 shrink-0 z-20 w-full max-w-[420px] px-3"
            >
              <div className="relative flex items-center justify-center">
                <GeminiWaveformBar
                  className="w-full max-w-[360px]"
                  state={computedOrbState}
                  height={28}
                  analyser={micAnalyser}
                  muted={isMuted}
                  interrupted={isInterruptedAnim}
                  interimTranscript={interimTranscript}
                  onToggleMic={() => setIsMuted(!isMuted)}
                  onOrbClick={() => {
                    if (isSpeaking) {
                      bargeInHandlerRef.current();
                    } else {
                      toggleSpeechRecognition();
                    }
                  }}
                />
              </div>

              {/* Status Hint or Live Transcription Pill */}
              {isMuted ? (
                <button
                  type="button"
                  onClick={() => setIsMuted(false)}
                  className="mt-1 inline-flex items-center space-x-1.5 text-xs text-gray-400 hover:text-white bg-black/60 border border-white/10 hover:border-white/20 rounded-full px-3.5 py-1 transition cursor-pointer"
                  title="Unmute microphone"
                >
                  <MicOff className="h-3 w-3 text-red-400" />
                  <span>Microphone Muted • Tap to unmute</span>
                </button>
              ) : isListening ? (
                <div className="mt-1 flex items-center space-x-2.5 bg-black/85 border border-[#00a884] rounded-full px-4 py-1.5 backdrop-blur-md shadow-2xl z-20 text-xs text-[#8cc7ad] animate-in fade-in max-w-[90%]">
                  <span className="flex h-2.5 w-2.5 relative shrink-0">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-[#5fae8c] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#00a884]"></span>
                  </span>
                  <span className="font-bold shrink-0">Live:</span>
                  <span className="text-white italic truncate max-w-[280px]">
                    {interimTranscript || "Listening"}
                  </span>
                  <button
                    type="button"
                    onClick={toggleSpeechRecognition}
                    className="ml-2 text-xs text-gray-400 hover:text-white px-2.5 min-h-6 rounded bg-white/10 shrink-0 cursor-pointer"
                    aria-label="Mute microphone"
                  >
                    Mute
                  </button>
                </div>
              ) : isSpeaking ? (
                <button
                  type="button"
                  onClick={() => bargeInHandlerRef.current()}
                  className="mt-1 text-[11px] font-medium text-[#8cc7ad] hover:text-white bg-black/60 border border-[#00a884]/40 hover:border-[#00a884] rounded-full px-3 py-1 flex items-center space-x-1.5 transition cursor-pointer shadow-lg"
                  title="Click to interrupt Mum"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00a884] animate-ping" />
                  <span>Listening • Tap wave or Space to interrupt</span>
                </button>
              ) : isLoading ? (
                <div className="mt-1 text-[11px] font-medium text-[#8cc7ad] flex items-center space-x-1.5 bg-black/40 border border-[#00a884]/30 rounded-full px-3 py-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#00a884] animate-pulse" />
                  <span>Listening to you...</span>
                </div>
              ) : (
                <div className="mt-1 text-[10px] text-gray-400/80 font-medium">
                  Voice Station • Tap to speak
                </div>
              )}
            </div>
            {/* legacy live pill block
            {isListening && (
              <div className="self-center flex items-center space-x-2.5 bg-black/85 border border-[#00a884] rounded-full px-4 py-2 backdrop-blur-md shadow-2xl z-20 text-xs text-[#8cc7ad] animate-in fade-in max-w-[90%] mb-1 shrink-0">
                <span className="flex h-3 w-3 relative shrink-0">
                  <span className=" absolute inline-flex h-full w-full rounded-full bg-[#5fae8c] opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-[#00a884]"></span>
                </span>
                <span className="font-bold shrink-0">Live:</span>
                <span className="text-white italic truncate max-w-[280px]">
                  {interimTranscript || "Listening"}
                </span>
                <button
                  type="button"
                  onClick={toggleSpeechRecognition}
                  className="ml-2 text-xs text-gray-400 hover:text-white px-2.5 min-h-6 rounded bg-white/10 shrink-0 cursor-pointer"
                  aria-label="Mute microphone"
                >
                  Mute
                </button>
              </div>
            )}

            */}
            {/* Bottom Floating Control Dock (1:1 with Screenshot 2) */}
            <div
              data-testid="call-controls"
              className="shrink-0 p-4 pt-2 flex flex-wrap items-center justify-center gap-3 min-w-0 max-w-full z-10 pb-2"
            >
              {/* Mic Toggle Pill (Hands-Free Continuous Mic Toggle) */}
              <button
                type="button"
                onClick={toggleSpeechRecognition}
                className={`flex items-center rounded-full px-3.5 py-2 space-x-1.5 shadow-md transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111b21] ${
                  !isContinuousVoice
                    ? "bg-white/[0.04] text-[#e2a0a0] border border-white/10"
                    : isListening
                    ? "bg-[#00a884] text-black font-bold"
                    : "bg-[#202c33] text-gray-200 hover:bg-[#2a3942]"
                }`}
                title={
                  !isContinuousVoice
                    ? "Mic Muted • Click to un-mute"
                    : isListening
                    ? "Live Mic Active • Click to mute"
                    : "Hands-free standby"
                }
                aria-label="Microphone"
                aria-pressed={isContinuousVoice}
              >
                {!isContinuousVoice ? (
                  <MicOff className="h-4 w-4 text-[#e2a0a0]" />
                ) : (
                  <Mic className={`h-4 w-4 ${isListening ? "text-black fill-black" : "text-[#8cc7ad]"}`} />
                )}
                <ChevronDown className={`h-3 w-3 ${isListening ? "text-black" : "text-gray-400"}`} />
              </button>

              {/* Phone Dialer Button (Always-available dialer) */}
              <button
                type="button"
                onClick={onTriggerDialer997}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#202c33] text-gray-300 hover:text-white hover:bg-[#2a3942] transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111b21]"
                title="Keypad"
                aria-label="Keypad"
              >
                <Grid3x3 className="h-4 w-4" />
              </button>

              {/* Mock Browser Toggle Button (opens browser alongside call) */}
              <button
                type="button"
                onClick={() => {
                  const nextState = !isBrowserOpen;
                  setIsBrowserOpen(nextState);
                  if (nextState) {
                    setIsChatDrawerOpen(false); // Make space for browser alongside call
                  }
                }}
                className={`relative flex items-center space-x-1.5 px-3.5 h-10 rounded-full transition cursor-pointer text-xs font-semibold ${
                  isBrowserOpen
                    ? "bg-[#00a884] text-black"
                    : "bg-[#202c33] text-gray-300 hover:text-white hover:bg-[#2a3942]"
                }`}
                title={isBrowserOpen ? "Close Mock Browser" : "Open Mock Browser alongside call"}
                aria-label={isBrowserOpen ? "Close mock browser" : "Open mock browser"}
                aria-pressed={isBrowserOpen}
              >
                <Globe className={`h-4 w-4 ${isBrowserOpen ? "text-black" : "text-[#a8bccb]"}`} />
                <span className="hidden sm:inline">Browser</span>
              </button>

              {/* Chat Drawer Toggle Button */}
              <button
                type="button"
                onClick={() => {
                  setIsChatDrawerOpen(!isChatDrawerOpen);
                  setHasNewMessagePing(false);
                }}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full transition cursor-pointer ${
                  isChatDrawerOpen
                    ? "bg-white/[0.04] border border-white/10 text-white"
                    : "bg-[#202c33] text-gray-300 hover:text-white hover:bg-[#2a3942]"
                }`}
                title={isChatDrawerOpen ? "Close In-Call Chat" : "Open In-Call Chat"}
                aria-label={isChatDrawerOpen ? "Close in-call chat" : "Open in-call chat"}
                aria-pressed={isChatDrawerOpen}
              >
                <MessageSquare className="h-4 w-4" />
                {hasNewMessagePing && !isChatDrawerOpen && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className=" absolute inline-flex h-full w-full rounded-full bg-[#00a884] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-[#00a884]"></span>
                  </span>
                )}
              </button>
              <span className="sr-only" aria-live="polite">
                {hasNewMessagePing && !isChatDrawerOpen ? "New message" : ""}
              </span>

              {/* Large Red Pill End Call Button */}
              <button
                type="button"
                onClick={handleEndCall}
                className="flex items-center justify-center rounded-full bg-[#ea4335] text-white px-5 py-2.5 shadow-lg hover:bg-[#d93025] active:scale-95 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884] focus-visible:ring-offset-2 focus-visible:ring-offset-[#111b21]"
                title="End Call"
                aria-label="End call"
              >
                <PhoneOff className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Right In-Call Chat Drawer (Scheme A) */}
          {isChatDrawerOpen && (
            <div className="w-[360px] md:w-[380px] shrink-0 border-l border-white/10 bg-[#182229] flex flex-col justify-between overflow-hidden animate-in slide-in-from-right-4 duration-200">
              {/* Drawer Header */}
              <div className="flex items-center justify-between px-4 py-2.5 bg-[#202c33] border-b border-white/5">
                <div className="flex items-center space-x-2">
                  <span className="text-xs font-bold text-gray-100">
                    In-Call Transcript
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 text-[9px] font-semibold ${
                      ttsEngine === "elevenlabs" ? "text-[#a8bccb]" : "text-[#8cc7ad]"
                    }`}
                    title="TTS speech engine (switch in Settings)"
                  >
                    {ttsEngine === "elevenlabs" ? (
                      <Sparkles className="h-2.5 w-2.5" />
                    ) : (
                      <Volume2 className="h-2.5 w-2.5" />
                    )}
                    {ttsEngine === "elevenlabs" ? "ElevenLabs" : "Web Speech"}
                  </span>
                </div>

                <div className="flex items-center space-x-1.5">
                  {/* Voice synthesis toggle */}
                  <button
                    onClick={() => {
                      if (isSpeakerOn) {
                        speechQueueRef.current.clear();
                        audioManager.stopSpeaking();
                        isSpeakingRef.current = false;
                        setIsSpeaking(false);
                      }
                      setIsSpeakerOn(!isSpeakerOn);
                    }}
                    className={`flex h-8 w-8 items-center justify-center rounded-md border text-[10px] font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884] focus-visible:ring-offset-2 focus-visible:ring-offset-[#202c33] ${
                      isSpeakerOn
                        ? "border-white/10 bg-white/[0.04] text-[#00a884]"
                        : "border-white/10 bg-white/5 text-gray-400"
                    }`}
                    title="Toggle Voice (TTS)"
                    aria-pressed={isSpeakerOn}
                  >
                    {isSpeakerOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    onClick={() => setIsChatDrawerOpen(false)}
                    className="flex h-8 w-8 items-center justify-center rounded-md text-gray-400 hover:bg-white/10 hover:text-white transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884] focus-visible:ring-offset-2 focus-visible:ring-offset-[#202c33]"
                    title="Close drawer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Dialogue Stream */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
                {transcript.map((item, idx) => {
                  if ((item.sender as string) === "system") {
                    return (
                      <div key={idx} className="flex items-center gap-2 my-2 px-1">
                        <div className="flex-1 h-px bg-white/10" />
                        <span className="text-[10px] text-gray-500 whitespace-nowrap select-none">{item.text}</span>
                        <div className="flex-1 h-px bg-white/10" />
                      </div>
                    );
                  }
                  if (item.sender === "scam") {
                    return (
                      <div key={idx} className="flex justify-center w-full my-1">
                        <div className="max-w-[90%] rounded-lg bg-white/[0.04] border border-white/5 px-2.5 py-1.5 text-[11px] text-gray-400 leading-snug">
                          Mum's phone: {item.from} — {item.text}
                        </div>
                      </div>
                    );
                  }
                  if ((item.sender as string) === "bank") {
                    return (
                      <div key={idx} className="flex flex-col items-center w-full my-1.5 animate-in fade-in">
                        <div className="flex items-center space-x-1.5 text-[10px] text-[#d8bd86] mb-1">
                          <MessageSquare className="w-3 h-3" />
                          <span className="font-semibold">Bank SMS Alert</span>
                          <span>• {item.time}</span>
                        </div>
                        <div className="w-full max-w-[90%] rounded-xl p-2.5 text-xs bg-white/[0.04] border border-white/10 text-[#d8bd86] font-mono shadow-sm">
                          {item.text}
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div
                      key={idx}
                      className={`flex flex-col ${
                        item.sender === "user" ? "items-end text-right" : "items-start text-left"
                      }`}
                    >
                      <div className="flex items-center space-x-1 text-[10px] text-gray-400 mb-0.5">
                        <span className="font-semibold text-gray-300">
                          {item.sender === "user" ? "You" : "Mum"}
                        </span>
                        <span>• {item.time}</span>
                        {item.sender === "mum" && (
                          <button
                            onClick={() => handleReplayVoice(item.text)}
                            className="ml-1 inline-flex items-center space-x-1 rounded bg-black/30 border border-white/10 px-2 py-1.5 text-[11px] text-gray-300 hover:text-[#00a884] hover:border-[#00a884]/40 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
                            title="Replay speech"
                          >
                            <Volume2 className="h-3 w-3" />
                            <span>Replay</span>
                          </button>
                        )}
                      </div>
                      <div
                        className={`max-w-[85%] break-words rounded-2xl p-2.5 text-[13px] leading-relaxed shadow-sm ${
                          item.sender === "user"
                            ? "rounded-tr-xs bg-[#005c4b] text-white"
                            : "rounded-tl-xs bg-[#202c33] text-gray-100 border border-white/5"
                        }`}
                      >
                        {item.sender === "mum" ? stripAudioTags(item.text) : item.text}
                      </div>
                      {visiblePrivacyPreview && visiblePrivacyPreview.index === idx && (
                        <PrivacyPreviewLine
                          maskedText={visiblePrivacyPreview.masked_text}
                          maskedBy={visiblePrivacyPreview.masked_by}
                        />
                      )}
                    </div>
                  );
                })}
                <div className="flex min-h-6 items-center space-x-1.5 text-[11px] text-[#00a884]">
                  {isLoading && (
                    <>
                      <span className="h-1.5 w-1.5 rounded-full bg-[#00a884]" />
                      <span>Mum is responding...</span>
                    </>
                  )}
                </div>
                <div ref={transcriptEndRef} />
              </div>

              {/* Bottom Drawer Actions: Quick Chips & Input */}
              <div className="p-3 bg-[#202c33] border-t border-white/5 space-y-2 shrink-0">
                {/* Captured Evidence Card in Drawer */}
                {internalEvidence && (
                  <div className="bg-white/[0.04] border border-white/10 rounded-xl p-2.5 text-xs text-[#8cc7ad] flex flex-col gap-1 shadow-sm animate-fade-in">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-[#8cc7ad] flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5 text-[#8cc7ad]" />
                        Captured Incident Evidence
                      </span>
                      {internalEvidence.loss_amount && (
                        <span className="text-[10px] font-mono text-[#8cc7ad] bg-white/[0.04] px-1.5 py-0.5 rounded">
                          {internalEvidence.loss_amount}
                        </span>
                      )}
                    </div>
                    {(internalEvidence.mule_bank || internalEvidence.mule_account) && (
                      <div className="text-[11px] text-slate-300 font-mono">
                        <span>
                          Receiving account:{" "}
                          {[internalEvidence.mule_bank, internalEvidence.mule_account].filter(Boolean).join(" • ")}
                        </span>
                      </div>
                    )}
                    {callMode === "callback_mum" && (
                      <div className="mt-1 w-full py-1 px-2 bg-white/[0.04] text-[#8cc7ad] font-bold rounded-lg text-[11px] text-center border border-white/10">
                        <span className="inline-flex items-center gap-1">
                          <Check className="h-3.5 w-3.5 shrink-0" />
                          Inter-bank Freeze Active • Funds Secured
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Live Speech Recognition Banner in Drawer */}
                {isListening && (
                  <div className="flex items-center space-x-2 bg-white/[0.04] border border-white/10 rounded-lg p-2 text-xs text-[#8cc7ad]">
                    <Mic className="h-3.5 w-3.5 text-[#8cc7ad] shrink-0" />
                    <span className="font-semibold shrink-0">Live:</span>
                    <span className="text-white italic truncate flex-1">
                      {interimTranscript || "Speak now, auto-sends on pause..."}
                    </span>
                    <button
                      onClick={toggleSpeechRecognition}
                      className="text-[10px] text-gray-400 hover:text-white px-1.5 py-0.5 rounded bg-black/40 cursor-pointer"
                    >
                      Mute
                    </button>
                  </div>
                )}

                {/* Text and Voice Input */}
                {isSpeechUnsupported && (
                  <p className="text-[10px] text-[#e2a0a0]">Voice input is not available in this browser.</p>
                )}
                {sendError && (
                  <p role="alert" className="text-[11px] text-[#e2a0a0]">{sendError}</p>
                )}
                <div className="flex items-center space-x-2 pt-1">
                  <input
                    ref={inputRef}
                    type="text"
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        handleSendTurn();
                      }
                    }}
                    disabled={suggestHangup}
                    aria-label="Advice to Mum"
                    placeholder={
                      suggestHangup
                        ? "Call ending..."
                        : "Type advice to Mum..."
                    }
                    className="flex-1 rounded-xl border border-white/10 bg-[#111b21] px-3 py-2 text-base sm:text-xs text-white placeholder-[#8696a0] outline-none focus:border-[#00a884] disabled:opacity-50 disabled:cursor-not-allowed"
                  />
                  <button
                    onClick={toggleSpeechRecognition}
                    disabled={isLoading || suggestHangup}
                    aria-label="Hands-free mic"
                    aria-pressed={isContinuousVoice}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border transition cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
                      !isContinuousVoice
                        ? "border-white/10 bg-white/[0.04] text-[#e2a0a0]"
                        : isListening
                        ? "border-white/10 bg-white/[0.04] text-[#8cc7ad]"
                        : "border-white/10 bg-[#111b21] text-gray-300 hover:text-white"
                    }`}
                    title={
                      !isContinuousVoice
                        ? "Enable hands-free mic"
                        : "Mute mic"
                    }
                  >
                    {!isContinuousVoice ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => handleSendTurn()}
                    disabled={isLoading || !inputText.trim() || suggestHangup}
                    className={`flex h-11 w-11 items-center justify-center rounded-xl transition shrink-0 ${
                      isLoading
                        ? "bg-[#00a884] text-black cursor-wait"
                        : inputText.trim() && !suggestHangup
                        ? "bg-[#00a884] text-black hover:bg-[#06cf9c] cursor-pointer"
                        : "bg-white/[0.04] text-gray-500 cursor-not-allowed"
                    }`}
                    aria-label="Send advice"
                    title="Send Advice"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Right Mock Browser Panel (opens alongside the call) */}
          {isBrowserOpen && (
            <div className="flex-1 min-w-[360px] md:min-w-[560px] border-l border-white/10 bg-[#182229] flex flex-col overflow-hidden animate-in slide-in-from-right-4 duration-200">
              <MockBrowserView
                scenarioId={scenarioId}
                callId={callId}
                initialTool="semak_mule"
                onClose={() => setIsBrowserOpen(false)}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
