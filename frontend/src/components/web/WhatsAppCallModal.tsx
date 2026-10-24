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
  Video,
  VideoOff,
  Send,
  Minus,
  Maximize2,
  X,
  Heart,
  User,
  Smile,
  UserPlus,
  MessageSquare,
  ChevronDown,
  Monitor,
  AlertTriangle,
  ShieldAlert,
  FileText,
  ExternalLink,
  MoreHorizontal,
  Globe,
} from "lucide-react";
import { MockBrowserView } from "./MockBrowserModal";
import { WhatsAppLogo, WdsPersonFilled } from "./WhatsAppIcons";
import { audioManager } from "../../utils/audioEffects";
import { sendChatTurn, sendCallMessage, type ChatMessageItem } from "../../services/api";
import { globalEventLogger } from "../../services/eventLogger";
import type { CallEventItem } from "../../services/api";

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
}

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
}) => {
  const [seconds, setSeconds] = React.useState(0);
  const [isMuted, setIsMuted] = React.useState(false);
  const [isVideoOn, setIsVideoOn] = React.useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = React.useState(true);
  const [isSpeaking, setIsSpeaking] = React.useState(false);
  const [inputText, setInputText] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [isListening, setIsListening] = React.useState(false);
  const [interimTranscript, setInterimTranscript] = React.useState("");
  const [isContinuousVoice, setIsContinuousVoice] = React.useState(false);
  const recognitionRef = React.useRef<any>(null);
  const isListeningRef = React.useRef(false);
  const silenceTimerRef = React.useRef<any>(null);
  const reconnectTimerRef = React.useRef<any>(null);
  const callTimersRef = React.useRef<any[]>([]);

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
  const [isCrisisEscalated, setIsCrisisEscalated] = React.useState(false);
  const [escalatedLoss, setEscalatedLoss] = React.useState<string | null>(null);
  const [bankSmsAlert, setBankSmsAlert] = React.useState<string | null>(null);
  const [nsrcCountdown, setNsrcCountdown] = React.useState(3600); // 1-Hour Golden Window (3600s)
  const [currentPhase, setCurrentPhase] = React.useState(phase);
  const isCrisisActive = isCrisisEscalated || currentPhase === "post_incident";
  const [isConnectingOutgoing, setIsConnectingOutgoing] = React.useState<boolean>(Boolean(isOutgoingCall));
  const [internalEvidence, setInternalEvidence] = React.useState<{
    mule_bank: string;
    mule_account: string;
    loss_amount: string;
    victim_bank: string;
    isKillSwitchActive: boolean;
  } | null>(evidenceData ? (evidenceData as any) : null);

  React.useEffect(() => {
    setIsConnectingOutgoing(Boolean(isOutgoingCall));
  }, [isOutgoingCall]);

  React.useEffect(() => {
    setInternalEvidence(evidenceData ? (evidenceData as any) : null);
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

  const formatCountdown = (totalSecs: number) => {
    const mins = Math.floor(totalSecs / 60);
    const secs = totalSecs % 60;
    return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };
  const [isChatDrawerOpen, setIsChatDrawerOpen] = React.useState(true);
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
  const isZh = language === "chinese" || language === "zh";
  const [emotionalState, setEmotionalState] = React.useState<string>("PANIC_MAX");
  const [emotionalLabel, setEmotionalLabel] = React.useState<string>(isZh ? "极度恐慌" : "Critical Panic");
  const [panicIndex, setPanicIndex] = React.useState<number>(currentPhase === "pre_incident" ? 90 : 100);
  const [statusCapsule, setStatusCapsule] = React.useState<string>(
    currentPhase === "pre_incident"
      ? isZh
        ? "未知威胁 • 犹豫是否安装"
        : "Unknown Threat • Hesitating"
      : isZh
      ? "遭遇盗刷 • 紧急求助中"
      : "Account Drained • Seeking Help"
  );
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

  // Dialogue transcript inside the call window
  const [transcript, setTranscript] = React.useState<
    { sender: "mum" | "user" | "bank" | "system"; text: string; time: string }[]
  >([
    {
      sender: "mum",
      text: currentOpener,
      time: "00:01",
    },
  ]);

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const transcriptRef = React.useRef(transcript);
  const transcriptEndRef = React.useRef<HTMLDivElement>(null);
  const isEndingCallRef = React.useRef(false);
  const hangupTimerRef = React.useRef<any>(null);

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

  // Clean unmount safety
  React.useEffect(() => {
    return () => {
      clearAllCallTimers();
      stopListening();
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
      setSuggestHangup(false);
      suggestHangupRef.current = false;
      clearAllCallTimers();
      stopListening();
      if (hangupTimerRef.current) {
        clearTimeout(hangupTimerRef.current);
        hangupTimerRef.current = null;
      }
      audioManager.stopOutgoingRingtone();
      audioManager.stopRingtone();
      audioManager.stopSpeaking();
      return;
    }

    if (isCallInitiated || status === "ringing" || isCallIdChanged || isModeChangedToCallback || isScenarioChanged || (transcript.length <= 1 && transcript[0]?.sender === "mum")) {
      setInternalEvidence(null);
      isEndingCallRef.current = false;
      clearAllCallTimers();
      if (hangupTimerRef.current) {
        clearTimeout(hangupTimerRef.current);
        hangupTimerRef.current = null;
      }
      stopListening();
      setSeconds(0);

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
      setBankSmsAlert(null);
      setSuggestHangup(false);
      suggestHangupRef.current = false;

      if (callMode === "callback_mum") {
        setEmotionalState("ANXIOUS");
        setEmotionalLabel(language === "chinese" ? "焦急等待" : "Anxious Waiting");
        setPanicIndex(50);
        setStatusCapsule(language === "chinese" ? "焦急等待 • 止付结果" : "Awaiting • 997 Result");
      } else {
        setEmotionalState("PANIC_MAX");
        setEmotionalLabel(language === "chinese" ? "极度恐慌" : "Critical Panic");
        setPanicIndex(currentPhase === "pre_incident" ? 90 : 100);
        setStatusCapsule(
          currentPhase === "pre_incident"
            ? language === "chinese"
              ? "未知威胁 • 犹豫是否安装"
              : "Unknown Threat • Hesitating"
            : language === "chinese"
            ? "遭遇盗刷 • 紧急求助中"
            : "Account Drained • Seeking Help"
        );
      }
    }
  }, [scenarioId, language, currentOpener, status, currentPhase, callMode, stopListening]);

  const handleSendTurnRef = React.useRef<(text?: string) => Promise<void>>(async () => {});

  // Hands-free continuous live listening
  const startContinuousListening = React.useCallback(() => {
    if (!continuousVoiceRef.current) return;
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

      recognition.onresult = (event: any) => {
        if (isSpeakingRef.current || isLoadingRef.current || statusRef.current !== "active") return;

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
      audioManager.stopSpeaking();
      stopListening();
      setSeconds(0);
      setIsConnectingOutgoing(false);
    }
  }, [status, isOutgoingCall, stopListening, startContinuousListening, currentOpener, callMode, currentPhase, isSpeakerOn, isMuted]);


  const handleAcceptCall = () => {
    globalEventLogger.startSession(Date.now(), callId);
    globalEventLogger.recordMessage("mum", currentOpener, 0);
    onAccept();
  };

  const handleDeclineCall = () => {
    stopListening();
    audioManager.stopOutgoingRingtone();
    audioManager.playDisconnectTone();
    globalEventLogger.endSession("declined", "helper");
    onDecline();
  };

  const handleEndCall = () => {
    if (isEndingCallRef.current) return;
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
    audioManager.stopOutgoingRingtone();
    audioManager.playDisconnectTone();
    audioManager.stopSpeaking();
    globalEventLogger.endSession("hangup", "helper");
    const eventLog = globalEventLogger.getEvents();
    onEndCall(formatTimer(seconds), transcriptRef.current, eventLog);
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
      alert(language === "chinese" ? "您的浏览器暂不支持语音识别，请直接在输入框打字或点击战术指令。" : "Speech recognition is not supported in this browser. Please type or click tactical chips.");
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

  // Send player's spoken advice turn to Mum (Victim Agent)
  const handleSendTurn = async (overrideText?: string) => {
    const text = overrideText || inputText;
    if (!text.trim() || isSendingRef.current || isLoading) return;

    isSendingRef.current = true;
    stopListening();
    setInputText("");
    const currentDuration = formatTimer(seconds);

    globalEventLogger.recordMessage("helper", text, seconds * 1000);

    const userEntry = {
      sender: "user" as const,
      text: text,
      time: currentDuration,
    };
    const updatedTranscript = [...transcript, userEntry];
    transcriptRef.current = updatedTranscript;
    setTranscript(updatedTranscript);

    if (onAdviceSent) {
      onAdviceSent(text);
    }

    setIsLoading(true);

    try {
      let replyContent = "";
      let emotionalStateVal = "DISTRESSED";
      let emotionalLabelVal = language === "chinese" ? "焦急" : "Distressed";
      let panicIndexVal: number | null = 75;
      let statusCapsuleVal = language === "chinese" ? "慌乱待援" : "Awaiting Guidance";
      let suggestHangupVal = false;

      if (callMode === "callback_mum") {
        replyContent = language === "chinese"
          ? "真的吗？！谢天谢地！好彩有你啊 Ah boy！那笔钱截住了我就彻底安心了！我以后绝对不会乱按陌生链接了！我先准备下等你去警局做正式笔录，你路上小心啊，bye bye！"
          : "Really?! Oh thank God! Thank goodness you acted so fast Ah boy! The money is saved! I will never click suspicious links again! I'll get ready for the police report, take care on the road, bye bye!";
        suggestHangupVal = true;
      } else if (callId) {
        const res = await sendCallMessage(callId, text, seconds * 1000);
        replyContent = res.reply;
        suggestHangupVal = res.state.ended;

        if (res.events && res.events.length > 0) {
          for (const ev of res.events) {
            globalEventLogger.record("mum", ev.type as any, ev.payload, seconds * 1000);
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
                setInternalEvidence(internalEv);
                if (onEvidenceCollected) onEvidenceCollected(internalEv);
              }
            } else if (ev.type === "call_ended") {
              suggestHangupVal = true;
            } else if (ev.type === "action_taken") {
              const actPayload = ev.payload;
              const smsAlert = actPayload?.sms_alert || actPayload?.action?.sms_alert;
              const newLoss = typeof actPayload?.money_lost === "number"
                ? actPayload.money_lost
                : (typeof res.state?.money_lost === "number" ? res.state.money_lost : null);

              let formattedLoss = "";
              if (newLoss !== null && newLoss !== undefined) {
                formattedLoss = `RM ${newLoss.toLocaleString("en-US", {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}`;
                setEscalatedLoss(formattedLoss);
                setIsCrisisEscalated(true);

                setInternalEvidence((prev) => {
                  const updated = {
                    mule_bank: prev?.mule_bank || "",
                    mule_account: prev?.mule_account || "",
                    loss_amount: formattedLoss,
                    victim_bank: prev?.victim_bank || "",
                    isKillSwitchActive: prev?.isKillSwitchActive || false,
                  };
                  if (onEvidenceCollected) onEvidenceCollected(updated);
                  return updated;
                });
              }

              if (smsAlert) {
                setBankSmsAlert(smsAlert);
                const smsTime = formatTimer(seconds + 1);
                setTranscript((prev) => [
                  ...prev,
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
        if (res.state && typeof res.state.money_lost === "number" && res.state.actions_taken && res.state.actions_taken.length > 0) {
          const totalLoss = `RM ${res.state.money_lost.toLocaleString("en-US", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })}`;
          setEscalatedLoss(totalLoss);
          setIsCrisisEscalated(true);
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
        });

        replyContent = res.reply;
        emotionalStateVal = res.emotional_state;
        if (res.emotional_label) emotionalLabelVal = res.emotional_label;
        if (typeof res.panic_index === "number") panicIndexVal = res.panic_index;
        if (res.status_capsule) statusCapsuleVal = res.status_capsule;
        suggestHangupVal = res.suggest_hangup;

        if (res.crisis_escalated) {
          setIsCrisisEscalated(true);
          if (res.loss_amount) {
            setEscalatedLoss(res.loss_amount);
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
          setInternalEvidence(ev);
          if (onEvidenceCollected) onEvidenceCollected(ev);
        }

        if ((res.file_forwarded || /forward|转发|发给你了/i.test(replyContent)) && onForwardFile) {
          onForwardFile();
        }
      }

      const replyTime = formatTimer(seconds + 1);
      globalEventLogger.recordMessage("mum", replyContent, (seconds + 1) * 1000);
      const withMumReply = [
        ...updatedTranscript,
        { sender: "mum" as const, text: replyContent, time: replyTime },
      ];
      transcriptRef.current = withMumReply;
      setTranscript(withMumReply);

      setEmotionalState(emotionalStateVal);
      if (emotionalLabelVal) setEmotionalLabel(emotionalLabelVal);
      if (typeof panicIndexVal === "number") setPanicIndex(panicIndexVal);
      if (statusCapsuleVal) setStatusCapsule(statusCapsuleVal);
      setTurnCount((prev) => prev + 1);

      if (onTurnComplete) {
        onTurnComplete(text, replyContent, emotionalStateVal);
      }

      if (!isChatDrawerOpen) {
        setHasNewMessagePing(true);
      }

      // Check if Mum achieved resolution or said goodbye
      const replyLower = (replyContent || "").toLowerCase();
      const userTextLower = text.toLowerCase();
      const isGoodbye =
        suggestHangupVal ||
        callMode === "callback_mum" ||
        ["bye", "byebye", "拜拜", "再见", "挂了", "盖电话", "挂电话", "快点来", "等下见", "先这样", "路上小心"].some(
          (k) => replyLower.includes(k)
        ) ||
        ["bye", "byebye", "拜拜", "再见", "挂了", "先挂", "挂电话", "去弄吧", "快去弄", "你先挂", "等下见"].some(
          (k) => userTextLower.includes(k)
        );

      if (isGoodbye) {
        setSuggestHangup(true);
        // Play reply completely. NEVER auto-hangup the user without their action!
        audioManager.speak(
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
          audioManager.speak(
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
      const fallbackReply = "Sorry, line bad, say again?";
      setTranscript((prev) => [
        ...prev,
        { sender: "mum", text: fallbackReply, time: currentDuration },
      ]);
      audioManager.speak(fallbackReply);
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

  const sanitizeBadgeText = (text: string | null | undefined, fallback: string) => {
    if (!text) return fallback;
    if (!isZh && /[\u4e00-\u9fa5]/.test(text)) {
      if (text.includes("恐慌") || text.includes("危")) return "Critical Panic";
      if (text.includes("焦") || text.includes("犹")) return "Anxious";
      if (text.includes("平") || text.includes("稳")) return "Calming Down";
      if (text.includes("险") || text.includes("脱") || text.includes("定") || text.includes("止")) return "Secured";
      if (text.includes("安装") || text.includes("威胁")) return "Unknown Threat • Hesitating";
      if (text.includes("删除") || text.includes("劝阻")) return "Deterred • Deleting payload";
      if (text.includes("止付") || text.includes("安全")) return "Freeze Order Active • Secured";
      return fallback;
    }
    return text;
  };

  const getEmotionalBadge = () => {
    switch (emotionalState) {
      case "PANIC_MAX":
      case "PANIC_HIGH":
      case "DISTRESSED":
        return {
          label: sanitizeBadgeText(emotionalLabel, isZh ? "极度恐慌" : "Critical Panic"),
          color: "bg-red-500/20 text-red-400 border-red-500/30",
        };
      case "PANIC_ANXIOUS":
      case "ANXIOUS":
      case "SUSPICIOUS":
        return {
          label: sanitizeBadgeText(emotionalLabel, isZh ? "焦急犹豫" : "Anxious"),
          color: "bg-amber-500/20 text-amber-400 border-amber-500/30",
        };
      case "CALMED":
        return {
          label: sanitizeBadgeText(emotionalLabel, isZh ? "逐渐平静" : "Calming Down"),
          color: "bg-blue-500/20 text-blue-400 border-blue-500/30",
        };
      case "RESOLVED":
        return {
          label: sanitizeBadgeText(emotionalLabel, isZh ? "脱离险境" : "Secured"),
          color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
        };
      default:
        return {
          label: sanitizeBadgeText(emotionalLabel, isZh ? "通话中" : "In Call"),
          color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
        };
    }
  };

  if (status === "hidden") return null;

  // 1. WhatsApp Web Ringing Notification Card (1:1 Native Desktop/Web Design matching official WhatsApp)
  if (status === "ringing") {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in select-none">
        <div className="relative w-full max-w-[380px] rounded-2xl border border-white/10 bg-[#111b21] text-white shadow-2xl overflow-hidden flex flex-col">
          {/* Top Header Bar */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-transparent">
            <div className="flex items-center space-x-2">
              <WhatsAppLogo size={20} className="text-[#25D366]" />
              <span className="text-sm font-normal text-white">WhatsApp</span>
            </div>
            <button
              onClick={handleDeclineCall}
              className="text-[#8696a0] hover:text-white transition p-1 rounded-md hover:bg-white/5 cursor-pointer"
              title="Close"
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
              +60 12-883 4912
            </h2>

            {/* Contact Name & Tag */}
            <p className="text-[13px] text-[#8696a0] mt-0.5 text-center flex items-center justify-center">
              <span>~Mum</span>
              <Heart className="h-3 w-3 ml-1 fill-[#ea4335] text-[#ea4335] inline" />
            </p>

            {/* Subtitle Call Type */}
            <p className="text-[13px] text-[#8696a0] mt-1 text-center font-normal">
              Voice call
            </p>

            {/* Mid Control: Mute Toggle Button */}
            <div className="my-6 flex items-center justify-center">
              <button
                onClick={() => setIsMuted((prev) => !prev)}
                className={`w-11 h-11 rounded-full flex items-center justify-center transition cursor-pointer ${
                  isMuted
                    ? "bg-red-500/20 text-red-400 ring-1 ring-red-500/40"
                    : "bg-[#202c33] text-white hover:bg-[#2a3942]"
                }`}
                title={isMuted ? "Unmute microphone" : "Mute microphone"}
              >
                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="flex items-center justify-between px-5 pb-5 pt-1 space-x-3 w-full">
            {/* Options Button (...) */}
            <button
              type="button"
              className="w-12 h-12 rounded-full bg-[#202c33] hover:bg-[#2a3942] text-white flex items-center justify-center cursor-pointer transition shrink-0"
              title="More options"
            >
              <MoreHorizontal className="w-5 h-5 text-[#8696a0]" />
            </button>

            {/* Accept Call Wide Pill Button */}
            <button
              type="button"
              onClick={handleAcceptCall}
              className="flex-1 h-12 rounded-full bg-[#25D366] hover:bg-[#20ba5c] active:scale-[0.98] text-black font-semibold text-[15px] flex items-center justify-center space-x-2 transition cursor-pointer shadow-md"
              title="Accept call"
            >
              <Phone className="w-5 h-5 fill-black" />
              <span>Accept</span>
            </button>

            {/* Decline Call Round Button */}
            <button
              type="button"
              onClick={handleDeclineCall}
              className="w-12 h-12 rounded-full bg-[#ea4335] hover:bg-red-600 active:scale-95 text-white flex items-center justify-center cursor-pointer transition shadow-md shrink-0"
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
        className="fixed bottom-6 right-6 z-50 flex cursor-pointer items-center space-x-3.5 rounded-2xl border border-[#25D366]/50 bg-[#182229] px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-md transition hover:scale-[1.02] hover:border-[#25D366] group select-none animate-in slide-in-from-bottom-4"
        title="Ongoing call - Click to expand window"
      >
        <div className="relative">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#128C7E] text-white shadow">
            <User className="h-5 w-5" />
          </div>
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#25D366] shadow">
            <PhoneCall className="h-2.5 w-2.5 text-black animate-pulse" />
          </span>
        </div>

        <div>
          <div className="flex items-center space-x-1.5">
            <span className="text-xs font-bold text-gray-100">Mum</span>
            <Heart className="h-3 w-3 fill-[#ea4335] text-[#ea4335]" />
            <span className="text-[10px] text-[#25D366] font-medium">• In Call</span>
            {isFrozen && (
              <span className="text-[9px] bg-cyan-500/20 text-cyan-300 border border-cyan-400/40 px-1.5 py-0.2 rounded-full font-mono font-semibold">
                Frozen
              </span>
            )}
          </div>
          <div className="flex items-center space-x-1.5 text-xs font-mono font-bold text-[#25D366]">
            <span>{formatTimer(seconds)}</span>
            {isSpeaking && (
              <span className="text-[10px] text-amber-400 font-normal">
                (Speaking...)
              </span>
            )}
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center space-x-2 pl-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsMuted(!isMuted);
            }}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition ${
              isMuted ? "bg-red-500 text-white" : "bg-white/10 text-white hover:bg-white/20"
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
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[#ea4335] text-white shadow transition hover:scale-105 active:scale-95"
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
  const badge = getEmotionalBadge();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 select-none animate-in fade-in">
      {/* Main Calling Window Frame */}
      <div className={`relative flex flex-col rounded-3xl border border-white/10 bg-[#111b21] shadow-2xl overflow-hidden transition-all duration-300 w-full ${isBrowserOpen ? "max-w-[1240px] h-[94vh] max-h-[720px]" : isChatDrawerOpen ? "max-w-[880px] h-[92vh] max-h-[640px]" : "max-w-[620px] h-[540px]"}`}>
        
        {/* Top Window Titlebar (Screenshot 2 Match: WhatsApp, Lock, Window controls) */}
        <div className="flex h-10 items-center justify-between px-4 bg-[#182229] border-b border-white/5 select-none shrink-0">
          {/* Left: WhatsApp Brand Icon & Text */}
          <div className="flex items-center space-x-2">
            <div className="flex h-4 w-4 items-center justify-center rounded-full bg-[#25D366] text-black">
              <Phone className="h-2.5 w-2.5 fill-black" />
            </div>
            <span className="text-xs font-semibold text-gray-200">WhatsApp</span>
          </div>

          {/* Center: End-to-end encrypted */}
          <div className="flex items-center space-x-1.5 text-xs text-gray-400 font-medium">
            <Lock className="h-3 w-3 text-gray-400" />
            <span>End-to-end encrypted</span>
          </div>

          {/* Right: Window Controls */}
          <div className="flex items-center space-x-3 text-gray-400">
            <button
              onClick={onMinimize}
              className="hover:text-white p-1 transition cursor-pointer"
              title="Minimize window"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setIsChatDrawerOpen(!isChatDrawerOpen)}
              className="hover:text-white p-1 transition cursor-pointer"
              title="Toggle full stage / drawer"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => {
                isEndingCallRef.current = false;
                handleEndCall();
              }}
              className="hover:text-red-400 p-1 transition cursor-pointer"
              title="Close window / End call"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Dynamic Crisis Escalation Alert Banner */}
        {isCrisisActive && callMode !== "callback_mum" && (
          <div className="bg-gradient-to-r from-red-950/95 via-red-900/90 to-red-950/95 border-b border-red-500/60 px-4 py-2 flex flex-wrap items-center justify-between text-xs text-red-200 shrink-0 gap-2">
            <div className="flex items-center space-x-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
              </span>
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
              <span className="font-bold">
                {language === "chinese"
                  ? `⚠️ 紧急险情: 遭遇盗刷转账!${(escalatedLoss || initialLoss) ? ` 涉案损失: ${escalatedLoss || initialLoss}` : ""}`
                  : `⚠️ Emergency Alert: Fraudulent transfer detected!${(escalatedLoss || initialLoss) ? ` Loss: ${escalatedLoss || initialLoss}` : ""}`}
              </span>
            </div>

            <div className="flex items-center space-x-2">
              <div className="flex items-center space-x-1.5 font-mono text-[11px] bg-black/60 px-2.5 py-0.5 rounded-full border border-red-500/40 text-red-300">
                <span className="text-gray-400 font-sans">Golden Window:</span>
                <span className="font-bold text-amber-300 tracking-wider">{formatCountdown(nsrcCountdown)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Callback Mum Success Banner during Outgoing Call */}
        {callMode === "callback_mum" && (
          <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-emerald-950 border-b border-emerald-500/60 px-4 py-2 flex items-center justify-between text-xs text-emerald-200 shrink-0">
            <div className="flex items-center space-x-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400"></span>
              </span>
              <ShieldAlert className="h-4 w-4 text-emerald-400 shrink-0" />
              <span className="font-bold">
                {language === "chinese"
                  ? "🎉 997 跨行止付令已生效！正在向 Mum 通报拦截结果..."
                  : "🎉 997 Freeze Order Active! Reporting stop-payment result to Mum..."}
              </span>
            </div>
            <span className="font-mono text-[11px] bg-emerald-500/20 px-2.5 py-0.5 rounded-full border border-emerald-400/40 text-emerald-300">
              NSRC-2026-997812
            </span>
          </div>
        )}

        {/* Content Body: Left Call Stage + Optional Right Chat Drawer */}
        <div className="flex flex-1 min-h-0 overflow-hidden relative">
          
          {/* Left / Center Call Stage (Screenshot 2 Match) */}
          <div className="flex-1 flex flex-col items-center justify-between p-6 relative bg-gradient-to-b from-[#182229] via-[#111b21] to-[#0c1317]">
            {/* Top status indicator badge with real-time AI capsule */}
            <div className="flex items-center space-x-2 z-10 flex-wrap justify-center gap-y-1">
              <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition-all duration-300 shadow-xs ${badge.color}`}>
                {badge.label} {panicIndex !== null && panicIndex !== undefined ? `• ${panicIndex}%` : ""}
              </span>
              {statusCapsule && (
                <span className="rounded-full bg-white/5 border border-white/10 px-2.5 py-0.5 text-[10px] text-emerald-300/90 transition-all duration-300 hidden sm:inline-flex items-center space-x-1.5 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span>{sanitizeBadgeText(statusCapsule, isZh ? "进行中" : "Active")}</span>
                </span>
              )}
              <span className="text-[10px] font-mono text-[#25D366] font-semibold bg-[#25D366]/10 px-2 py-0.5 rounded-full border border-[#25D366]/20">
                {formatTimer(seconds)}
              </span>
              {isFrozen && (
                <span className="rounded-full bg-cyan-500/20 border border-cyan-400/50 text-cyan-200 px-2.5 py-0.5 text-[10px] font-semibold inline-flex items-center space-x-1 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                  <span>Account Frozen</span>
                </span>
              )}
            </div>

            {/* Center Stage: Large Avatar & Contact Info */}
            <div className="flex flex-col items-center justify-center my-auto z-10">
              <div className="relative flex items-center justify-center">
                {/* Speaking Wave Ripple */}
                {isSpeaking && (
                  <>
                    <div className="animate-ping absolute h-36 w-36 rounded-full border border-[#25D366]/40 bg-[#25D366]/10" />
                    <div className="animate-pulse absolute h-44 w-44 rounded-full border border-[#25D366]/20" />
                  </>
                )}

                {/* Big Avatar Circle */}
                <div className="h-28 w-28 rounded-full bg-[#374151] flex items-center justify-center text-gray-300 shadow-2xl ring-2 ring-white/10 overflow-hidden">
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
              <div className="mt-2.5 flex items-center space-x-2">
                {isConnectingOutgoing ? (
                  <span className="inline-flex items-center space-x-1.5 text-xs text-[#25D366] font-medium bg-[#25D366]/15 px-3.5 py-1 rounded-full border border-[#25D366]/30 animate-pulse">
                    <PhoneCall className="h-3 w-3 animate-bounce" />
                    <span>Calling Mum...</span>
                  </span>
                ) : isSpeaking ? (
                  <span className="inline-flex items-center space-x-1.5 text-xs text-[#25D366] font-medium bg-[#25D366]/15 px-3 py-1 rounded-full border border-[#25D366]/30 animate-pulse">
                    <span className="flex space-x-0.5 items-end h-2.5">
                      <span className="w-0.5 bg-[#25D366] h-1.5 animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-0.5 bg-[#25D366] h-2.5 animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-0.5 bg-[#25D366] h-1.5 animate-bounce" style={{ animationDelay: "300ms" }} />
                    </span>
                    <span>Mum is speaking...</span>
                  </span>
                ) : isLoading ? (
                  <span className="inline-flex items-center space-x-1.5 text-xs text-amber-300 font-medium bg-amber-500/15 px-3 py-1 rounded-full border border-amber-500/30 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                    <span>Mum is processing...</span>
                  </span>
                ) : isListening ? (
                  <span className="inline-flex items-center space-x-1.5 text-xs text-emerald-300 font-medium bg-emerald-500/15 px-3 py-1 rounded-full border border-emerald-500/30 animate-pulse">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#25D366] animate-pulse" />
                    <span>Listening to your guidance...</span>
                  </span>
                ) : !isContinuousVoice ? (
                  <span className="inline-flex items-center space-x-1.5 text-xs text-red-300 font-medium bg-red-500/15 px-3 py-1 rounded-full border border-red-500/30">
                    <MicOff className="h-3 w-3 text-red-400" />
                    <span>Microphone Muted</span>
                  </span>
                ) : (
                  <span className="text-xs text-gray-400 font-medium">
                    {seconds === 0 ? "Calling..." : "In call • Encrypted"}
                  </span>
                )}
              </div>

              {/* Bank SMS Alert Card */}
              {bankSmsAlert && (
                <div
                  data-testid="bank-sms-alert"
                  className="mt-3.5 w-full max-w-sm rounded-2xl border border-amber-500/60 bg-amber-950/95 p-3.5 shadow-2xl backdrop-blur-md flex items-start justify-between gap-2.5 animate-in slide-in-from-top-2 fade-in duration-300 ring-1 ring-amber-500/40"
                >
                  <div className="flex items-start space-x-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 shrink-0 border border-amber-500/30">
                      <MessageSquare className="h-4.5 w-4.5" />
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-bold text-amber-300 flex items-center space-x-1.5">
                        <span>Bank SMS Alert</span>
                        <span className="text-[9px] bg-red-500/20 text-red-300 px-1.5 py-0.2 rounded border border-red-500/30 font-semibold">
                          Transaction
                        </span>
                      </div>
                      <div className="text-[11px] text-amber-100 mt-1 leading-snug font-mono select-text">
                        {bankSmsAlert}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => setBankSmsAlert(null)}
                    className="text-gray-400 hover:text-white p-1 rounded-full hover:bg-white/10 cursor-pointer shrink-0"
                    title="Dismiss SMS alert"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {/* Pre-incident: Forwarded File Banner - ONLY shown when Mum forwarded the file */}
              {hasForwardedFile && !isCrisisActive && callMode !== "callback_mum" && (
                <div className="mt-3.5 w-full max-w-sm rounded-2xl border border-emerald-500/40 bg-[#111b21]/95 p-3 shadow-xl backdrop-blur-md flex items-center justify-between gap-2.5 animate-in slide-in-from-bottom-2 fade-in duration-300 ring-1 ring-emerald-500/30">
                  <div className="flex items-center space-x-2.5">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-[#25D366] shrink-0 border border-emerald-500/30 animate-pulse">
                      <FileText className="h-4.5 w-4.5" />
                    </div>
                    <div className="text-left">
                      <div className="text-xs font-bold text-white flex items-center space-x-1.5">
                        <span>Forwarded File in Chat</span>
                        <span className="text-[9px] bg-emerald-500/20 text-emerald-300 px-1.5 py-0.2 rounded border border-emerald-500/30">Just Received</span>
                      </div>
                      <div className="text-[10px] text-gray-300 mt-0.5 leading-snug">
                        Mum: "I forwarded it to you in chat!"
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      if (onInspectFile) {
                        onInspectFile();
                      } else {
                        onMinimize();
                      }
                    }}
                    className="shrink-0 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] px-3 py-1.5 text-xs font-bold text-black shadow-lg transition active:scale-95 cursor-pointer flex items-center space-x-1"
                    title="Minimize call to view chat"
                  >
                    <span>View</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                </div>
              )}

              {/* Ready to Hang Up / Guidance Complete Banner */}
              {suggestHangup && (
                <div className="mt-3 inline-flex items-center space-x-2 text-xs font-semibold px-4 py-1.5 rounded-full shadow-lg animate-pulse bg-emerald-950/90 border border-emerald-500/50 text-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>
                    {callMode === "callback_mum"
                      ? (language === "chinese" ? "Mum 已彻底安心，请点击下方红色挂断按钮完成战术复盘" : "Mum is fully relieved. Tap red button to finish debrief.")
                      : (language === "chinese" ? "Mum 已准备就绪，请点击下方挂断按钮结束通话" : "Mum is ready. Tap red button to end call.")
                    }
                  </span>
                </div>
              )}
            </div>

            {/* Live Voice Recording Pill (Hands-Free Live Voice Conversation) */}
            {isListening && (
              <div className="flex items-center space-x-2.5 bg-black/85 border border-[#25D366] rounded-full px-4 py-2 backdrop-blur-md shadow-2xl z-20 text-xs text-emerald-300 animate-in fade-in max-w-[90%] mb-1">
                <span className="flex h-3 w-3 relative shrink-0">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-[#25D366]"></span>
                </span>
                <span className="font-bold shrink-0">{language === "chinese" ? "实时识别:" : "Live:"}</span>
                <span className="text-white italic truncate max-w-[280px]">
                  {interimTranscript || (language === "chinese" ? "请直接说话，停顿后自动发给 Mum..." : "Speak now, auto-sends on pause...")}
                </span>
                <button
                  onClick={toggleSpeechRecognition}
                  className="ml-2 text-[10px] text-gray-400 hover:text-white px-2 py-0.5 rounded bg-white/10 shrink-0 cursor-pointer"
                >
                  {language === "chinese" ? "静音" : "Mute"}
                </button>
              </div>
            )}

            {/* Bottom Floating Control Dock (1:1 with Screenshot 2) */}
            <div className="flex items-center justify-center space-x-3 z-10 pb-2">
              {/* Video Toggle Pill with Down Arrow */}
              <button
                onClick={() => setIsVideoOn(!isVideoOn)}
                className={`flex items-center rounded-full px-3 py-2 space-x-1.5 shadow-md transition cursor-pointer ${
                  isVideoOn ? "bg-white text-black hover:bg-gray-100" : "bg-[#202c33] text-white hover:bg-[#2a3942]"
                }`}
                title={isVideoOn ? "Turn off camera" : "Turn on camera"}
              >
                {isVideoOn ? <Video className="h-4 w-4" /> : <VideoOff className="h-4 w-4" />}
                <ChevronDown className="h-3 w-3 text-gray-400" />
              </button>

              {/* Mic Toggle Pill (Hands-Free Continuous Mic Toggle) */}
              <button
                onClick={toggleSpeechRecognition}
                className={`flex items-center rounded-full px-3.5 py-2 space-x-1.5 shadow-md transition cursor-pointer ${
                  !isContinuousVoice
                    ? "bg-red-500/20 text-red-400 border border-red-500/40 hover:bg-red-500/30"
                    : isListening
                    ? "bg-[#25D366] text-black font-bold ring-4 ring-[#25D366]/30 animate-pulse"
                    : "bg-[#202c33] text-gray-200 hover:bg-[#2a3942]"
                }`}
                title={
                  !isContinuousVoice
                    ? language === "chinese"
                      ? "麦克风已静音 • 点击开启实时免提通话"
                      : "Mic Muted • Click to un-mute"
                    : isListening
                    ? language === "chinese"
                      ? "免提麦克风在线聆听中 • 点击静音"
                      : "Live Mic Active • Click to mute"
                    : language === "chinese"
                    ? "免提通话待命"
                    : "Hands-free standby"
                }
              >
                {!isContinuousVoice ? (
                  <MicOff className="h-4 w-4 text-red-400" />
                ) : (
                  <Mic className={`h-4 w-4 ${isListening ? "text-black fill-black" : "text-emerald-400"}`} />
                )}
                <ChevronDown className={`h-3 w-3 ${isListening ? "text-black" : "text-gray-400"}`} />
              </button>

              {/* Reactions Emoji Button */}
              <button
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#202c33] text-gray-300 hover:text-white hover:bg-[#2a3942] transition cursor-pointer"
                title="Reactions"
              >
                <Smile className="h-4 w-4" />
              </button>

              {/* Screen Share Button */}
              <button
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#202c33] text-gray-300 hover:text-white hover:bg-[#2a3942] transition cursor-pointer"
                title="Share Screen"
              >
                <Monitor className="h-4 w-4" />
              </button>

              {/* Add Participant Button */}
              <button
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#202c33] text-gray-300 hover:text-white hover:bg-[#2a3942] transition cursor-pointer"
                title="Add People"
              >
                <UserPlus className="h-4 w-4" />
              </button>

              {/* Phone Dialer Button (Always-available dialer) */}
              <button
                type="button"
                onClick={onTriggerDialer997}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#202c33] text-emerald-400 hover:text-white hover:bg-[#2a3942] transition cursor-pointer"
                title="Open Phone Dialer"
                aria-label="Open Phone Dialer"
              >
                <PhoneCall className="h-4 w-4" />
              </button>

              {/* Mock Browser Toggle Button (opens browser alongside call) */}
              <button
                onClick={() => {
                  const nextState = !isBrowserOpen;
                  setIsBrowserOpen(nextState);
                  if (nextState) {
                    setIsChatDrawerOpen(false); // Make space for browser alongside call
                  }
                }}
                className={`relative flex items-center space-x-1.5 px-3.5 h-10 rounded-full transition cursor-pointer text-xs font-semibold ${
                  isBrowserOpen
                    ? "bg-blue-600 text-white shadow-lg ring-2 ring-blue-400"
                    : "bg-[#202c33] text-gray-300 hover:text-white hover:bg-[#2a3942]"
                }`}
                title={isBrowserOpen ? "Close Mock Browser" : "Open Mock Browser alongside call"}
              >
                <Globe className={`h-4 w-4 ${isBrowserOpen ? "text-white" : "text-blue-400"}`} />
                <span className="hidden sm:inline">Browser</span>
              </button>

              {/* Chat Drawer Toggle Button */}
              <button
                onClick={() => {
                  setIsChatDrawerOpen(!isChatDrawerOpen);
                  setHasNewMessagePing(false);
                }}
                className={`relative flex h-10 w-10 items-center justify-center rounded-full transition cursor-pointer ${
                  isChatDrawerOpen
                    ? "bg-[#25D366] text-black shadow-lg"
                    : "bg-[#202c33] text-gray-300 hover:text-white hover:bg-[#2a3942]"
                }`}
                title={isChatDrawerOpen ? "Close In-Call Chat" : "Open In-Call Chat"}
              >
                <MessageSquare className="h-4 w-4" />
                {hasNewMessagePing && !isChatDrawerOpen && (
                  <span className="absolute -top-1 -right-1 flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25D366] opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-[#25D366]"></span>
                  </span>
                )}
              </button>

              {/* Large Red Pill End Call Button */}
              <button
                onClick={handleEndCall}
                className="flex items-center justify-center rounded-full bg-[#ea4335] text-white px-5 py-2.5 shadow-lg hover:bg-red-600 active:scale-95 transition cursor-pointer"
                title="End Call"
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
                    {language === "chinese" ? "实时通话记录" : "In-Call Transcript"}
                  </span>
                  <span
                    className={`text-[9px] font-semibold px-2 py-0.5 rounded-full border ${
                      ttsEngine === "elevenlabs"
                        ? "border-purple-500/40 bg-purple-500/20 text-purple-300"
                        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                    }`}
                    title="TTS speech engine (switch in Settings)"
                  >
                    {ttsEngine === "elevenlabs" ? "✨ ElevenLabs" : "🔊 Web Speech"}
                  </span>
                </div>

                <div className="flex items-center space-x-1.5">
                  {/* Voice synthesis toggle */}
                  <button
                    onClick={() => {
                      if (isSpeakerOn) audioManager.stopSpeaking();
                      setIsSpeakerOn(!isSpeakerOn);
                    }}
                    className={`p-1.5 rounded-md border text-[10px] font-semibold transition cursor-pointer ${
                      isSpeakerOn
                        ? "border-emerald-500/40 bg-emerald-500/15 text-[#25D366]"
                        : "border-white/10 bg-white/5 text-gray-400"
                    }`}
                    title="Toggle Voice (TTS)"
                  >
                    {isSpeakerOn ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    onClick={() => setIsChatDrawerOpen(false)}
                    className="p-1 text-gray-400 hover:text-white transition cursor-pointer"
                    title="Close drawer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Scrollable Dialogue Stream */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 text-xs">
                {transcript.map((item, idx) => {
                  if ((item.sender as string) === "bank" || (item.sender as string) === "system") {
                    return (
                      <div key={idx} className="flex flex-col items-center w-full my-1.5 animate-in fade-in">
                        <div className="flex items-center space-x-1.5 text-[10px] text-amber-400 mb-1">
                          <MessageSquare className="w-3 h-3" />
                          <span className="font-semibold uppercase tracking-wider">Bank SMS Alert</span>
                          <span>• {item.time}</span>
                        </div>
                        <div className="w-full max-w-[90%] rounded-xl p-2.5 text-xs bg-amber-950/60 border border-amber-500/40 text-amber-100 font-mono shadow-sm">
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
                          {item.sender === "user" ? (language === "chinese" ? "你" : "You") : "Mum"}
                        </span>
                        <span>• {item.time}</span>
                        {item.sender === "mum" && (
                          <button
                            onClick={() => handleReplayVoice(item.text)}
                            className="ml-1 inline-flex items-center space-x-1 rounded bg-black/30 border border-white/10 px-1.5 py-0.5 text-[9px] text-gray-300 hover:text-[#25D366] hover:border-[#25D366]/40 transition cursor-pointer"
                            title="Replay speech"
                          >
                            <Volume2 className="h-2.5 w-2.5" />
                            <span>{language === "chinese" ? "重播" : "Replay"}</span>
                          </button>
                        )}
                      </div>
                      <div
                        className={`max-w-[85%] rounded-2xl p-2.5 text-xs leading-relaxed shadow-sm ${
                          item.sender === "user"
                            ? "rounded-tr-xs bg-[#005c4b] text-white"
                            : "rounded-tl-xs bg-[#202c33] text-gray-100 border border-white/5"
                        }`}
                      >
                        {item.text}
                      </div>
                    </div>
                  );
                })}
                {isLoading && (
                  <div className="flex items-center space-x-1.5 text-[11px] text-[#25D366] italic py-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#25D366] animate-pulse" />
                    <span>{language === "chinese" ? "Mum 正在回应..." : "Mum is responding..."}</span>
                  </div>
                )}
                <div ref={transcriptEndRef} />
              </div>

              {/* Bottom Drawer Actions: Quick Chips & Input */}
              <div className="p-3 bg-[#202c33] border-t border-white/5 space-y-2 shrink-0">
                {/* Captured Evidence Card in Drawer */}
                {internalEvidence && (
                  <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-xl p-2.5 text-xs text-emerald-200 flex flex-col gap-1 shadow-sm animate-fade-in">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-300 flex items-center gap-1">
                        <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
                        {language === "chinese" ? "已采集应急案情凭证" : "Captured Incident Evidence"}
                      </span>
                      {internalEvidence.loss_amount && (
                        <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/20 px-1.5 py-0.5 rounded">
                          {internalEvidence.loss_amount}
                        </span>
                      )}
                    </div>
                    {(internalEvidence.mule_bank || internalEvidence.mule_account) && (
                      <div className="text-[11px] text-slate-300 font-mono">
                        <span>
                          {language === "chinese" ? "收款账户: " : "Receiving account: "}
                          {[internalEvidence.mule_bank, internalEvidence.mule_account].filter(Boolean).join(" • ")}
                        </span>
                      </div>
                    )}
                    {callMode === "callback_mum" && (
                      <div className="mt-1 w-full py-1 px-2 bg-emerald-500/20 text-emerald-300 font-bold rounded-lg text-[11px] text-center border border-emerald-500/30">
                        <span>{language === "chinese" ? "✓ 跨行止付令生效中 • 资金已成功截流" : "✓ Inter-bank Freeze Active • Funds Secured"}</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Live Speech Recognition Banner in Drawer */}
                {isListening && (
                  <div className="flex items-center space-x-2 bg-emerald-500/15 border border-emerald-500/30 rounded-lg p-2 text-xs text-emerald-300 animate-pulse">
                    <Mic className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span className="font-semibold shrink-0">{language === "chinese" ? "实时识别:" : "Live:"}</span>
                    <span className="text-white italic truncate flex-1">
                      {interimTranscript || (language === "chinese" ? "请直接说话，停顿后自动发送..." : "Speak now, auto-sends on pause...")}
                    </span>
                    <button
                      onClick={toggleSpeechRecognition}
                      className="text-[10px] text-gray-400 hover:text-white px-1.5 py-0.5 rounded bg-black/40 cursor-pointer"
                    >
                      {language === "chinese" ? "静音" : "Mute"}
                    </button>
                  </div>
                )}

                {/* Text and Voice Input */}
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
                    placeholder={
                      suggestHangup
                        ? language === "chinese"
                          ? "处置完成，正在挂断..."
                          : "Call ending..."
                        : language === "chinese"
                        ? "输入指导 Mum 的文字..."
                        : "Type advice to Mum..."
                    }
                    className="flex-1 rounded-xl border border-white/10 bg-[#111b21] px-3 py-2 text-xs text-white placeholder-gray-500 outline-none focus:border-[#25D366]"
                  />
                  <button
                    onClick={toggleSpeechRecognition}
                    disabled={isLoading || suggestHangup}
                    className={`p-2 rounded-xl border transition cursor-pointer shrink-0 ${
                      !isContinuousVoice
                        ? "border-red-500/30 bg-red-500/10 text-red-400"
                        : isListening
                        ? "border-emerald-500 bg-emerald-500/20 text-emerald-400 animate-pulse"
                        : "border-white/10 bg-[#111b21] text-gray-300 hover:text-white"
                    }`}
                    title={
                      !isContinuousVoice
                        ? language === "chinese"
                          ? "点击开启免提麦克风"
                          : "Enable hands-free mic"
                        : language === "chinese"
                        ? "点击静音麦克风"
                        : "Mute mic"
                    }
                  >
                    {!isContinuousVoice ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => handleSendTurn()}
                    disabled={isLoading || !inputText.trim() || suggestHangup}
                    className="p-2 rounded-xl bg-[#25D366] text-black hover:bg-[#20bd5a] transition cursor-pointer disabled:opacity-40 shrink-0"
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
