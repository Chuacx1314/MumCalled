import { ToastNotificationContainer } from "./components/web/ToastNotification";
import React from "react";
import { Sidebar, type Conversation } from "./components/web/Sidebar";
import { ChatArea, type ChatMessage } from "./components/web/ChatArea";
import { WhatsAppCallModal } from "./components/web/WhatsAppCallModal";
import { DebriefModal } from "./components/web/DebriefModal";
import { SettingsModal } from "./components/web/SettingsModal";
import { MissionHubModal } from "./components/web/MissionHubModal";
import { NavigationRail, type NavTabType } from "./components/web/NavigationRail";
import { JudgeTourModal } from "./components/web/JudgeTourModal";
import { PhoneDialerModal } from "./components/web/PhoneDialerModal";
import { NSRCHotlineCallModal } from "./components/web/NSRCHotlineCallModal";
import { BankHotlineCallModal } from "./components/web/BankHotlineCallModal";
import { MockBrowserModal, type BrowserToolType } from "./components/web/MockBrowserModal";
import { PastCallsModal } from "./components/web/PastCallsModal";
import type { PastCallRecord } from "./services/pastCallsService";
import { DebugModal } from "./components/web/DebugModal";
import { ExpertTakeoverLayer } from "./components/web/ExpertTakeoverLayer";
import { UserRound, PhoneCall, ShieldCheck } from "lucide-react";
import { audioManager } from "./utils/audioEffects";
import { fraudLineFor } from "./utils/bankFraudNumbers";
import { forwardTargets } from "./utils/forwardTarget";
import {
  fetchScenarios,
  fetchScenarioDetail,
  fetchRandomScenario,
  generateScamScenario,
  type ScenarioSummary,
  type ScenarioDetail,
  type ChatMessageItem,
  type DebriefEvaluationResponse,
  type ExpertStep,
  type NSRCTurnResponse,
  type HotlineTurnResponse,
  sendChatTurn,
  startCall,
  sendCallMessage,
} from "./services/api";
import { globalEventLogger } from "./services/eventLogger";
import type { CallEventItem } from "./services/api";

export function App() {
  const [activeChatId, setActiveChatId] = React.useState("mum");
  const [mobileView, setMobileView] = React.useState<"chats" | "chat">("chat");
  const [callStatus, setCallStatus] = React.useState<"ringing" | "active" | "minimized" | "hidden">("hidden");
  const [callDuration, setCallDuration] = React.useState("00:00");
  const [isDebriefOpen, setIsDebriefOpen] = React.useState(false);
  // After a hang-up the helper may still look things up or call Mum back; the debrief waits until they ask for it.
  const [isAwaitingReview, setIsAwaitingReview] = React.useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = React.useState(false);
  const [isMissionHubOpen, setIsMissionHubOpen] = React.useState(true);
  const [isJudgeTourOpen, setIsJudgeTourOpen] = React.useState(false);
  const [isDebugOpen, setIsDebugOpen] = React.useState(false);
  const [activeNavTab, setActiveNavTab] = React.useState<NavTabType>("scenarios");
  const [debriefHistory, setDebriefHistory] = React.useState<ChatMessageItem[]>([]);
  const [language, setLanguage] = React.useState<string>("english");
  const [injectedAdvice, setInjectedAdvice] = React.useState<string>("");
  const [isMumTyping, setIsMumTyping] = React.useState<boolean>(false);

  // NSRC 997 Emergency Call & Bank Fraud Hotline states
  const [isPhoneDialerOpen, setIsPhoneDialerOpen] = React.useState(false);
  const [isNSRCHotlineOpen, setIsNSRCHotlineOpen] = React.useState(false);
  const [isBankHotlineOpen, setIsBankHotlineOpen] = React.useState(false);
  const [bankFreezeOrder, setBankFreezeOrder] = React.useState<HotlineTurnResponse | null>(null);
  const [isCallFrozen, setIsCallFrozen] = React.useState(false);
  const [dialedBankNumber, setDialedBankNumber] = React.useState("");
  const [isBrowserOpen, setIsBrowserOpen] = React.useState(false);
  const [browserInitialTool, setBrowserInitialTool] = React.useState<BrowserToolType>("semak_mule");
  const [browserDefaultQuery, setBrowserDefaultQuery] = React.useState<string | undefined>(undefined);
  const [browserDefaultCategory, setBrowserDefaultCategory] = React.useState<"phone_number" | "bank_account" | undefined>(undefined);
  const [isPastCallsOpen, setIsPastCallsOpen] = React.useState(false);
  const [viewingPastDebrief, setViewingPastDebrief] = React.useState<PastCallRecord | null>(null);
  const [nsrcFreezeOrder, setNsrcFreezeOrder] = React.useState<NSRCTurnResponse | HotlineTurnResponse | null>(null);
  const [collectedEvidence, setCollectedEvidence] = React.useState<{
    mule_bank: string;
    mule_account: string;
    loss_amount: string;
    victim_bank: string;
    isKillSwitchActive: boolean;
  } | null>(null);
  const [callMode, setCallMode] = React.useState<"normal" | "callback_mum">("normal");
  const [isOutgoingMumCall, setIsOutgoingMumCall] = React.useState(false);
  const [showCallbackMumBanner, setShowCallbackMumBanner] = React.useState(false);
  const [hasForwardedFile, setHasForwardedFile] = React.useState<boolean>(false);

  const handleForwardFile = () => {
    setHasForwardedFile(true);
    audioManager.playMessageReceived();
  };

  // Dynamic scam generator states
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [cooldownLeft, setCooldownLeft] = React.useState(0);
  // Blocks a second Random click while the first fetch is still pending
  const randomPendingRef = React.useRef(false);

  // Scenario management
  const [scenarios, setScenarios] = React.useState<ScenarioSummary[]>([
    {
      id: "pos_laju_fpx",
      title: "Pos Laju Parcel Tax & Fake Maybank2u FPX",
      subtitle: "Unpaid RM3.50 clearance tax drained RM4,850 via fake gateway",
      category: "Parcel Phishing & Credential Theft",
      difficulty: "Normal",
      initial_loss: "RM 4,850.00",
      victim_name: "Mum",
      preview_message: "Pos Laju: Your parcel (MY883921092) is held at the branch...",
      phase: "post_incident",
    },
    {
      id: "pdrm_saman_vbs_zip",
      title: "PDRM Traffic Summons ZIP with Hidden VBS Script",
      subtitle: "Email summons notice with password-protected ZIP containing disguised VBS executable.",
      category: "Malicious Script & Compressed Archive (ZIP/VBS)",
      difficulty: "Hard",
      initial_loss: "RM 0.00 (Pre-Incident - Pending Extraction)",
      victim_name: "Mum",
      preview_message: "PDRM Traffic: Outstanding summons notice for vehicle WXX 8839...",
      phase: "pre_incident",
    },
  ]);
  const [activeScenarioId, setActiveScenarioId] = React.useState<string>("pos_laju_fpx");
  const [currentCallId, setCurrentCallId] = React.useState<string>("");
  const [currentCallOpening, setCurrentCallOpening] = React.useState<string>("");
  const [activeScenario, setActiveScenario] = React.useState<ScenarioDetail | null>(null);
  const [lastCallEventLog, setLastCallEventLog] = React.useState<CallEventItem[]>([]);

  // Chat message stream with Mum
  const [messages, setMessages] = React.useState<ChatMessage[]>([]);

  // In-place expert takeover & cached debrief/script state
  const [isTakeoverActive, setIsTakeoverActive] = React.useState(false);
  const [takeoverHelperTimeline, setTakeoverHelperTimeline] = React.useState<CallEventItem[]>([]);
  const [takeoverMumMessages, setTakeoverMumMessages] = React.useState<ChatMessage[]>([]);
  const [cachedDebriefEval, setCachedDebriefEval] = React.useState<DebriefEvaluationResponse | null>(null);
  const [cachedExpertScript, setCachedExpertScript] = React.useState<{
    key: string;
    steps: ExpertStep[];
  } | null>(null);

  const handleExitTakeover = React.useCallback(() => {
    setIsTakeoverActive(false);
    setIsDebriefOpen(true);
  }, []);

  const handleDebriefLoaded = React.useCallback(
    (evalData: DebriefEvaluationResponse) => {
      if (!viewingPastDebrief) {
        setCachedDebriefEval(evalData);
      }
    },
    [viewingPastDebrief]
  );

  const initialTakeoverMessages = React.useMemo<ChatMessage[]>(() => {
    const mumIdx = messages.findIndex((m) => m.sender === "mum");
    if (mumIdx !== -1) {
      return messages.slice(0, mumIdx + 1);
    }
    const realOpener =
      language === "english" || language === "manglish"
        ? (activeScenario?.initial_call_opener_en || activeScenario?.initial_call_opener || currentCallOpening || "Hello? Ah boy ah!! Die already lah! What should I do now?!")
        : (activeScenario?.initial_call_opener || currentCallOpening || "喂？Ah boy啊！妈咪不知道怎么办，你快点救我啊！");
    return realOpener
      ? [{ id: "takeover_init_mum", sender: "mum" as const, text: realOpener, time: "12:40" }]
      : [];
  }, [messages, language, activeScenario, currentCallOpening]);

  const takeoverChatMessages = React.useMemo(() => {
    return [...initialTakeoverMessages, ...takeoverMumMessages];
  }, [initialTakeoverMessages, takeoverMumMessages]);

  const handleTakeoverMumMessage = React.useCallback((text: string) => {
    const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    setTakeoverMumMessages((prev) => [
      ...prev,
      {
        id: `takeover_mum_${Date.now()}_${prev.length}`,
        sender: "mum",
        text,
        time: timeStr,
      },
    ]);
  }, []);

  // Unread = Mum messages that arrived since the Mum chat was last on screen
  const [readMessageCount, setReadMessageCount] = React.useState(0);
  const isMumChatOnScreen = activeNavTab === "chats" && activeChatId === "mum" && mobileView === "chat";
  React.useEffect(() => {
    if (isMumChatOnScreen) setReadMessageCount(messages.length);
  }, [isMumChatOnScreen, messages.length]);
  const mumUnreadCount = isMumChatOnScreen
    ? 0
    : messages.slice(readMessageCount).filter((m) => m.sender === "mum").length;

  // 10s Cooldown timer effect
  React.useEffect(() => {
    if (cooldownLeft <= 0) return;
    const timer = setInterval(() => {
      setCooldownLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownLeft]);

  // Load scenarios from backend on mount
  const refreshScenarios = React.useCallback(async () => {
    try {
      const data = await fetchScenarios();
      if (data && data.length > 0) {
        setScenarios(data);
      }
    } catch (e) {
      console.warn("Failed to load scenario catalog:", e);
    }
  }, []);

  React.useEffect(() => {
    refreshScenarios();
  }, [refreshScenarios]);

  // Load active scenario details when activeScenarioId changes
  React.useEffect(() => {
    fetchScenarioDetail(activeScenarioId)
      .then((detail) => {
        setActiveScenario(detail);
      })
      .catch((e) => console.warn("Failed to load scenario detail:", e));
  }, [activeScenarioId]);

  const handleConfirmLaunch = async (id: string) => {
    setActiveScenarioId(id);
    setMessages([]);
    setReadMessageCount(0);
    setDebriefHistory([]);
    setCachedDebriefEval(null);
    setCachedExpertScript(null);
    setIsTakeoverActive(false);
    setHasForwardedFile(false);
    setLastCallEventLog([]);
    setIsMissionHubOpen(false);
    setActiveNavTab("chats");
    setIsSettingsOpen(false);
    setIsOutgoingMumCall(false);
    setCallMode("normal");
    setShowCallbackMumBanner(false);
    setCollectedEvidence(null);
    setNsrcFreezeOrder(null);
    setBankFreezeOrder(null);
    setIsCallFrozen(false);
    setIsBankHotlineOpen(false);
    setInjectedAdvice("");

    try {
      const callData = await startCall(id);
      setCurrentCallId(callData.call_id);
      setCurrentCallOpening(callData.opening_line);
      globalEventLogger.startSession(Date.now(), callData.call_id);
      globalEventLogger.recordMessage("mum", callData.opening_line, 0);
    } catch (e) {
      console.warn("Failed to start call session:", e);
      globalEventLogger.startSession(Date.now(), "fallback_call");
    }

    // Explicit confirmation triggers the incoming emergency phone call!
    setCallStatus("ringing");
  };


  const handleStartRandom = async (phase?: string) => {
    if (randomPendingRef.current) return;
    randomPendingRef.current = true;
    try {
      const randomScen = await fetchRandomScenario(phase);
      if (randomScen) {
        handleConfirmLaunch(randomScen.id);
      }
    } catch (err) {
      console.warn("Failed to fetch random scenario:", err);
    } finally {
      randomPendingRef.current = false;
    }
  };

  const handleGenerateScenario = async (phase: string) => {
    if (isGenerating || cooldownLeft > 0) return null;
    setIsGenerating(true);
    try {
      const newScen = await generateScamScenario(phase);
      await refreshScenarios();
      // Auto-focus on the new or deduplicated scenario, but STAY on the Mission Briefing Hub!
      setActiveScenarioId(newScen.id);
      setCooldownLeft(5);
      return newScen;
    } catch (err: any) {
      console.error("Scenario generation failed:", err);
      alert("Scenario could not be created.");
      setCooldownLeft(5);
      return null;
    } finally {
      setIsGenerating(false);
    }
  };

  // Typed helper message during a call: show it in main chat once, when sent
  const handleCallUserMessage = (text: string) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    setMessages((prev) => [
      ...prev,
      { id: Date.now().toString() + "_u", sender: "user", text, time: timeStr },
    ]);
  };

  // Sync Mum's turn reply into main chat thread (the helper's message was added on send)
  const handleTurnComplete = (_userText: string, mumReply: string) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    setMessages((prev) => [
      ...prev,
      { id: Date.now().toString() + "_m", sender: "mum", text: mumReply, time: timeStr },
    ]);
  };

  // Malaysian conversation list (Focus on Mum in crisis response)
  const lastMsg = messages.length > 0 ? messages[messages.length - 1] : null;
  const conversations: Conversation[] = [
    {
      id: "mum",
      name: "Mum",
      avatarIcon: (
        <div className="flex h-full w-full items-center justify-center bg-white/[0.03]">
          <UserRound className="h-6 w-6 text-[#8cc7ad]" />
        </div>
      ),
      phone: "+60 12-883 4912",
      lastMessage: lastMsg
        ? lastMsg.text
        : hasForwardedFile
          ? activeScenario?.preview_message || "Wedding Invitation: Please install the file..."
          : "Ah boy, are you free? Call me, urgent!",
      time: lastMsg ? lastMsg.time : "12:40",
      unreadCount: mumUnreadCount,
      lastSender: lastMsg ? lastMsg.sender : undefined,
    },
  ];

  const handleSendMessage = async (text: string) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
    const userMsg = { id: Date.now().toString(), sender: "user" as const, text, time: timeStr };
    setMessages((prev) => [...prev, userMsg]);
    setCachedDebriefEval(null);
    setCachedExpertScript(null);

    // If active call modal is not open, trigger realistic Mum text reply with 'typing…' state
    if (callStatus === "hidden" || callStatus === "minimized") {
      setIsMumTyping(true);
      try {
        if (currentCallId) {
          const res = await sendCallMessage(currentCallId, text);
          if (res && res.reply) {
            const mumTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
            setMessages((prev) => [
              ...prev,
              { id: (Date.now() + 1).toString(), sender: "mum" as const, text: res.reply, time: mumTime },
            ]);
            for (const ev of res.events || []) {
              if (ev.type === "evidence_sent" && !hasForwardedFile) {
                handleForwardFile();
              }
            }
          }
        } else {
          const historyForApi: ChatMessageItem[] = messages.concat(userMsg).map((m) => ({
            role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
            content: m.text,
            timestamp: m.time,
          }));
          const res = await sendChatTurn({
            scenario_id: activeScenarioId,
            user_message: text,
            conversation_history: historyForApi,
            disclosed_fact_ids: [],
            turn_count: messages.length + 1,
            call_mode: false,
            language: "english",
          });
          if (res && res.reply) {
            const mumTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
            setMessages((prev) => [
              ...prev,
              { id: (Date.now() + 1).toString(), sender: "mum" as const, text: res.reply, time: mumTime },
            ]);
            if ((res.file_forwarded || /forward|转发|发给你了/i.test(res.reply)) && !hasForwardedFile) {
              handleForwardFile();
            }
          }
        }
      } catch (err) {
        console.error("Text chat turn error:", err);
      } finally {
        setIsMumTyping(false);
      }
    }
  };

  const handleRestartScenario = () => {
    setIsAwaitingReview(false);
    setIsDebriefOpen(false);
    setIsTakeoverActive(false);
    setCachedDebriefEval(null);
    setCachedExpertScript(null);
    setCallStatus("hidden");
    setMessages([]);
    setReadMessageCount(0);
    setDebriefHistory([]);
    setHasForwardedFile(false);
    setMobileView("chat");
    setActiveNavTab("scenarios");
    setIsMissionHubOpen(true);
    setCallMode("normal");
    setIsOutgoingMumCall(false);
    setNsrcFreezeOrder(null);
    setBankFreezeOrder(null);
    setIsCallFrozen(false);
    setIsBankHotlineOpen(false);
    setCollectedEvidence(null);
    setInjectedAdvice("");
    setShowCallbackMumBanner(false);
  };

  // "Try this call again": reset like "Choose another scenario", then start the same scenario
  // the way the mission hub does. A past debrief record is cleared so the new call does not show it.
  const handleRetryScenario = () => {
    setIsAwaitingReview(false);
    const scenarioToRetry = viewingPastDebrief?.scenario_id || activeScenarioId;
    setViewingPastDebrief(null);
    handleRestartScenario();
    handleConfirmLaunch(scenarioToRetry);
  };

  const handleTriggerDialer997 = () => {
    setIsPhoneDialerOpen(true);
    if (callStatus === "active") {
      setCallStatus("minimized");
    }
  };

  const handleClosePhoneDialer = () => {
    setIsPhoneDialerOpen(false);
    if (callStatus === "minimized") {
      setCallStatus("active");
    }
  };

  const handleCallNSRC = () => {
    setIsPhoneDialerOpen(false);
    setIsNSRCHotlineOpen(true);
    if (callStatus === "active") {
      setCallStatus("minimized");
    }
  };

  const handleCallBank = (bankNum: string) => {
    setIsPhoneDialerOpen(false);
    setDialedBankNumber(bankNum);
    setIsBankHotlineOpen(true);
    if (callStatus === "active") {
      setCallStatus("minimized");
    }
  };

  const handleReturnToMumFromHotline = () => {
    setIsNSRCHotlineOpen(false);
    setCallStatus("active");
  };

  const handleReturnToMumFromBankHotline = () => {
    setIsBankHotlineOpen(false);
    setCallStatus("active");
  };

  const handleCompletedNSRCFreeze = (result: NSRCTurnResponse | HotlineTurnResponse) => {
    setNsrcFreezeOrder(result);
    setIsCallFrozen(true);
    setIsNSRCHotlineOpen(false);
    setCallMode("callback_mum");
    setCallStatus("active");
  };

  const handleCompletedBankFreeze = (result: HotlineTurnResponse) => {
    setBankFreezeOrder(result);
    setIsCallFrozen(true);
    setIsBankHotlineOpen(false);
    setCallMode("callback_mum");
    setCallStatus("active");
  };

  const handleInitiateCallbackMum = () => {
    setShowCallbackMumBanner(false);
    setCallMode("callback_mum");
    setIsOutgoingMumCall(true);
    setCallStatus("active");
  };

  const handleTriggerTourStep = (stepIndex: number) => {
    switch (stepIndex) {
      case 0:
        // Step 0: Inspect WhatsApp Chat & Voice Note
        setIsMissionHubOpen(false);
        setIsDebriefOpen(false);
        setCallStatus("hidden");
        setActiveNavTab("chats");
        break;
      case 1:
        // Step 1: Panicked Incoming Call
        setIsMissionHubOpen(false);
        setIsDebriefOpen(false);
        setActiveNavTab("chats");
        setCallStatus("ringing");
        break;
      case 2:
        // Step 2: Inspection
        setIsMissionHubOpen(false);
        setIsDebriefOpen(false);
        if (callStatus === "active") setCallStatus("minimized");
        setActiveNavTab("chats");
        break;
      case 3:
        // Step 3: Crisis Escalation Demo
        setIsMissionHubOpen(false);
        setIsDebriefOpen(false);
        setActiveNavTab("chats");
        setCallStatus("active");
        break;
      case 4:
        // Step 4: Debrief & Defense Certificate
        setIsMissionHubOpen(false);
        setCallStatus("hidden");
        if (debriefHistory.length === 0) {
          setDebriefHistory([
            { role: "assistant", content: "Wedding invitation: Please install the APK file...", timestamp: "12:42" },
            { role: "user", content: "Mum! Don't install or open that file! It's a trojan virus!", timestamp: "12:43" },
            { role: "assistant", content: "Okay! I'll call 997 on Dad's old phone right now and ask them to freeze it! Bye for now!", timestamp: "12:44" },
          ]);
        }
        setIsDebriefOpen(true);
        setActiveNavTab("debrief");
        break;
      default:
        break;
    }
  };

  return (
    <div className="flex h-dvh w-screen bg-[#0c1317] font-sans text-white overflow-hidden">
      {/* 1. Authentic WhatsApp Desktop/Web Left Navigation Rail (64px) */}
      <NavigationRail
        activeTab={activeNavTab}
        onSelectTab={(tab) => {
          if (isTakeoverActive) {
            setIsTakeoverActive(false);
          }
          setActiveNavTab(tab);
          if (tab === "scenarios") {
            setIsMissionHubOpen(true);
          } else if (tab === "browser") {
            setIsBrowserOpen(true);
          } else if (tab === "past_calls") {
            setIsPastCallsOpen(true);
          } else if (tab === "debrief") {
            if (messages.length > 0 && debriefHistory.length === 0) {
              setDebriefHistory(
                messages.map((m) => ({
                  role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
                  content: m.text,
                  timestamp: m.time,
                }))
              );
            }
            setIsDebriefOpen(true);
          }
        }}
        onOpenSettings={() => {
          if (isTakeoverActive) setIsTakeoverActive(false);
          setIsSettingsOpen(true);
        }}
        onOpenJudgeTour={() => {
          if (isTakeoverActive) setIsTakeoverActive(false);
          setIsJudgeTourOpen(true);
        }}
        onOpenDebug={() => {
          if (isTakeoverActive) setIsTakeoverActive(false);
          setIsDebugOpen(true);
        }}
        language={language}
        onToggleLanguage={() => setLanguage((prev) => (prev === "chinese" ? "english" : "chinese"))}
        unreadCount={mumUnreadCount}
        hasActiveCall={callStatus === "active" || callStatus === "ringing" || callStatus === "minimized"}
      />

      {/* 2. Main Responsive WhatsApp Viewport Container */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Freeze banners share one stacked slot so they never overlap */}
        {(showCallbackMumBanner || bankFreezeOrder) && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-2xl flex flex-col gap-3">
            {/* NSRC 997 Freeze Success Callback Mum Banner */}
            {showCallbackMumBanner && (
              <div className="w-full bg-[#1f2c33] border-2 border-white/10 rounded-2xl p-4 shadow-2xl flex items-center justify-between gap-4 animate-fade-in">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-[#8cc7ad] shrink-0 shadow-inner">
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        {language === "chinese" ? "997 跨行止付令已正式下达！" : "997 Inter-Bank Freeze Order Dispatched!"}
                      </span>
                      {nsrcFreezeOrder?.reference_id && (
                        <span className="text-xs select-text bg-white/[0.04] text-[#8cc7ad] border border-white/10 px-2.5 py-0.5 rounded-full font-mono font-bold whitespace-nowrap shrink-0">
                          {nsrcFreezeOrder.reference_id}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleInitiateCallbackMum}
                  className="px-4 py-2.5 rounded-xl bg-[#00a884] hover:bg-[#008f72] text-[#0b141a] font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg transition shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1f2c33]"
                >
                  <PhoneCall size={16} className="fill-current" />
                  <span>{language === "chinese" ? "立即打回给 Mum" : "Call Mum Back"}</span>
                </button>
              </div>
            )}

            {/* Bank Freeze Success Banner */}
            {bankFreezeOrder && (
              <div className="w-full bg-[#1f2c33] border-2 border-white/10 rounded-2xl p-4 shadow-2xl flex items-center justify-between gap-4 animate-fade-in">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-white/[0.04] border border-white/10 flex items-center justify-center text-[#d8bd86] shrink-0 shadow-inner">
                    <ShieldCheck className="w-7 h-7" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">
                        {language === "chinese" ? "银行 Kill Switch / 账户冻结令已生效！" : "Bank Kill Switch & Account Freeze Active!"}
                      </span>
                      {bankFreezeOrder.reference_id && (
                        <span className="text-xs select-text bg-white/[0.04] text-[#d8bd86] border border-white/10 px-2.5 py-0.5 rounded-full font-mono font-bold whitespace-nowrap shrink-0">
                          {bankFreezeOrder.reference_id}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleInitiateCallbackMum}
                  className="px-4 py-2.5 rounded-xl bg-[#00a884] hover:bg-[#008f72] text-[#0b141a] font-black text-xs sm:text-sm flex items-center gap-2 shadow-lg transition shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1f2c33]"
                >
                  <PhoneCall size={16} className="fill-current" />
                  <span>{language === "chinese" ? "立即打回给 Mum" : "Call Mum Back"}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Call ended: keep working or review */}
        {isAwaitingReview && callStatus === "hidden" && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-40 w-[92%] max-w-xl rounded-2xl border border-white/10 bg-[#1f2c33] px-4 py-3 shadow-lg flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-gray-200">
              Call ended.
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setIsAwaitingReview(false);
                  setIsOutgoingMumCall(true);
                  setCallStatus("active");
                  setMobileView("chat");
                }}
                className="rounded-xl border border-white/15 px-3.5 py-2 text-sm font-semibold text-gray-200 hover:bg-white/10 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
              >
                Call Mum back
              </button>
              <button
                onClick={() => {
                  setIsAwaitingReview(false);
                  setIsDebriefOpen(true);
                }}
                className="rounded-xl bg-[#00a884] px-3.5 py-2 text-sm font-semibold text-[#0b141a] hover:bg-[#008f72] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1f2c33]"
              >
                Finish and review call
              </button>
            </div>
          </div>
        )}

        {/* Left Sidebar */}
        <div className={`h-full ${mobileView === "chats" ? "w-full flex" : "hidden"} md:flex md:w-[380px] lg:w-[420px] shrink-0`}>
          <Sidebar
            conversations={conversations}
            activeId={activeChatId}
            onSelect={(id) => {
              setActiveChatId(id);
              setMobileView("chat");
            }}
            isCallRinging={callStatus === "ringing"}
            isCallActive={callStatus === "active" || callStatus === "minimized"}
            isTyping={isMumTyping}
            callDuration={callDuration}
            className="w-full"
            onOpenSettings={() => setIsSettingsOpen(true)}
            onStartCall={() => {
              setIsOutgoingMumCall(true);
              setCallStatus("active");
              setMobileView("chat");
              if (!showCallbackMumBanner) {
                setCallMode("normal");
              }
            }}
          />
        </div>

        {/* Right Chat Area */}
        <div className={`h-full flex-1 ${mobileView === "chat" ? "flex" : "hidden"} md:flex min-w-0`}>
          <ChatArea
            onStartCall={() => {
              setIsOutgoingMumCall(true);
              setCallStatus("active");
              setMobileView("chat");
              if (!showCallbackMumBanner) {
                setCallMode("normal");
              }
            }}
            onOpenSandbox={() => {}}
            isCallActive={callStatus === "active" || callStatus === "minimized"}
            isCallRinging={callStatus === "ringing"}
            isTyping={isMumTyping}
            callDuration={callDuration}
            onExpandCallModal={() => setCallStatus("active")}
            messages={isTakeoverActive ? takeoverChatMessages : messages}
            onSendMessage={handleSendMessage}
            onBackToChats={() => setMobileView("chats")}
            language={language}
            hasForwardedFile={isTakeoverActive ? true : hasForwardedFile}
            isTakeoverActive={isTakeoverActive}
            onCheckForward={(target) => {
              setBrowserInitialTool(target.tool);
              setBrowserDefaultQuery(target.query);
              setBrowserDefaultCategory(target.category);
              setIsBrowserOpen(true);
            }}
            scamCardData={
              activeScenario?.phishing_artifact
                ? {
                    title: language === "english" ? (activeScenario.title_en || activeScenario.phishing_artifact.display_title) : activeScenario.phishing_artifact.display_title,
                    subtitle: activeScenario.phishing_artifact.target,
                    message: (language === "english" && activeScenario.initial_chat_message_en)
                      ? activeScenario.initial_chat_message_en
                      : activeScenario.initial_chat_message,
                    target: activeScenario.phishing_artifact.target,
                    type: activeScenario.phishing_artifact.type,
                    newsCitation: activeScenario.news_source_citation,
                    socialAnomalyZh: activeScenario.forensic_blueprint?.surface_metadata?.social_anomaly_hint || "社交工程疑点: 未知发件人发送仿冒公文或支付链接，迫使受害者在慌乱中操作",
                    socialAnomalyEn: "Social Engineering Anomaly: Unverified contact urging emergency action with suspicious payload",
                  }
                : undefined
            }
          />
        </div>
      </div>

      {/* Floating WhatsApp Call Modal */}
      <WhatsAppCallModal
        status={callStatus}
        isOutgoingCall={isOutgoingMumCall}
        hasForwardedFile={hasForwardedFile}
        onForwardFile={handleForwardFile}
        onPressureItem={(item) => {
          const forwardTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
          const targets = forwardTargets(item);
          setMessages((prev) => [
            ...prev,
            {
              id: `${Date.now()}_fwd_${item.id}`,
              sender: "mum" as const,
              text: `Forwarded: ${item.sender}: ${item.text}`,
              time: forwardTime,
              ...(targets.length > 0 ? { forward: targets } : {}),
            },
          ]);
        }}
        onAccept={() => setCallStatus("active")}
        onDecline={() => setCallStatus("hidden")}
        onEndCall={(duration, fullTranscript, eventLog) => {
          setCallDuration(duration);
          let historyForDebrief: ChatMessageItem[] = [];
          if (fullTranscript && fullTranscript.length > 0) {
            setMessages(
              fullTranscript.map((t, idx) => ({
                id: `${Date.now()}_${idx}`,
                sender: t.sender === "user" ? ("user" as const) : ("mum" as const),
                text: t.text,
                time: t.time,
              }))
            );
            historyForDebrief = fullTranscript.map((t) => ({
              role: t.sender === "user" ? ("user" as const) : ("assistant" as const),
              content: t.text,
              timestamp: t.time,
            }));
          } else if (messages.length > 0) {
            historyForDebrief = messages.map((m) => ({
              role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
              content: m.text,
              timestamp: m.time,
            }));
          }
          if (historyForDebrief.length > 0) {
            setDebriefHistory(historyForDebrief);
          }
          const finalLog = eventLog || globalEventLogger.getLatestFinishedLog() || [];
          setLastCallEventLog(finalLog);
          setCachedDebriefEval(null);
          setCachedExpertScript(null);
          setCallStatus("hidden");
          setIsOutgoingMumCall(false);
          setCallMode("normal");
          setShowCallbackMumBanner(false);
          setIsAwaitingReview(true);
        }}
        onMinimize={() => setCallStatus("minimized")}
        onExpand={() => setCallStatus("active")}
        onAdviceSent={handleCallUserMessage}
        callDuration={callDuration}
        onDurationChange={(d) => setCallDuration(d)}
        scenarioId={activeScenarioId}
        callId={currentCallId}
        initialLoss={activeScenario?.initial_loss}
        isFrozen={isCallFrozen}
        initialOpener={currentCallOpening || activeScenario?.initial_call_opener}
        initialOpenerEn={activeScenario?.initial_call_opener_en}
        onTurnComplete={handleTurnComplete}
        phase={activeScenario?.phase}
        currentLanguage={language}
        onLanguageChange={setLanguage}
        injectedAdvice={injectedAdvice}
        callMode={callMode}
        evidenceData={collectedEvidence || undefined}
        onEvidenceCollected={(ev) => setCollectedEvidence(ev)}
        onTriggerDialer997={handleTriggerDialer997}
        onInspectFile={() => {
          setCallStatus("minimized");
          setActiveNavTab("chats");
          setMobileView("chat");
        }}
      />

      {/* 997 Emergency Phone Dialer Modal */}
      <PhoneDialerModal
        isOpen={isPhoneDialerOpen}
        onClose={handleClosePhoneDialer}
        onCallNSRC={handleCallNSRC}
        onCallBank={handleCallBank}
        bankNumber={fraudLineFor(activeScenario?.victim_bank)}
        isChinese={language === "chinese"}
      />

      {/* NSRC 997 Rapid Stop-Payment Hotline Modal */}
      <NSRCHotlineCallModal
        isOpen={isNSRCHotlineOpen}
        onClose={handleReturnToMumFromHotline}
        onReturnToMum={handleReturnToMumFromHotline}
        onCompletedFreeze={handleCompletedNSRCFreeze}
        evidenceData={collectedEvidence || undefined}
        isChinese={language === "chinese"}
      />

      {/* Bank 24/7 Fraud Hotline Modal (Menu first, then person) */}
      <BankHotlineCallModal
        isOpen={isBankHotlineOpen}
        onClose={handleReturnToMumFromBankHotline}
        onReturnToMum={handleReturnToMumFromBankHotline}
        onCompletedFreeze={handleCompletedBankFreeze}
        bankName={activeScenario?.victim_bank || undefined}
        bankNumber={dialedBankNumber || undefined}
        callId={currentCallId}
        evidenceData={collectedEvidence || undefined}
        isChinese={language === "chinese"}
      />

      {/* Mission Briefing Hub Modal (Phase Selector, Random & Dynamic Generator) */}
      <MissionHubModal
        isOpen={isMissionHubOpen}
        onClose={() => {
          setIsMissionHubOpen(false);
          setActiveNavTab("chats");
        }}
        scenarios={scenarios}
        activeScenarioId={activeScenarioId}
        onConfirmLaunch={handleConfirmLaunch}
        onStartRandom={handleStartRandom}
        onGenerateScenario={handleGenerateScenario}
        isGenerating={isGenerating}
        cooldownLeft={cooldownLeft}
        currentLanguage={language}
        onLanguageChange={setLanguage}
      />

      {/* Simulator Settings & AI Brain Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => {
          setIsSettingsOpen(false);
          setActiveNavTab("chats");
        }}
      />

      {/* Security Threat Sandbox Modal */}
      {/* Removed for ticket 05 - replaced by mock browser training tools in ticket 08-09 */}
      <MockBrowserModal
        isOpen={isBrowserOpen}
        onClose={() => {
          setIsBrowserOpen(false);
          setBrowserDefaultCategory(undefined);
          setActiveNavTab("chats");
        }}
        scenarioId={activeScenarioId}
        callId={currentCallId}
        initialTool={browserInitialTool}
        defaultQuery={browserDefaultQuery}
        defaultCategory={browserDefaultCategory}
      />

      {/* Past Calls & Skill Mastery Modal */}
      <PastCallsModal
        isOpen={isPastCallsOpen}
        onClose={() => {
          setIsPastCallsOpen(false);
          setActiveNavTab("chats");
        }}
        onOpenDebrief={(record) => {
          setViewingPastDebrief(record);
          setIsPastCallsOpen(false);
          setIsDebriefOpen(true);
        }}
        onStartNewCall={() => {
          setIsPastCallsOpen(false);
          setIsMissionHubOpen(true);
        }}
      />

      {/* Post-Call Debrief Scorecard Modal */}
      {(() => {
        const activeDebriefScenarioId = viewingPastDebrief?.scenario_id || activeScenarioId;
        const activeDebriefScenario = scenarios.find((s) => s.id === activeDebriefScenarioId);
        const activeDebriefPhase =
          activeDebriefScenario?.phase ?? (viewingPastDebrief ? undefined : activeScenario?.phase);
        const activeDebriefInitialLoss =
          activeDebriefScenario?.initial_loss ?? (viewingPastDebrief ? undefined : activeScenario?.initial_loss);
        const activeDebriefCallId = viewingPastDebrief?.call_id || currentCallId;
        const expertScriptKey = `${activeDebriefScenarioId}:${activeDebriefCallId}:${takeoverHelperTimeline.length}`;

        return (
          <>
            <DebriefModal
              isOpen={isDebriefOpen}
              onClose={() => {
                setIsDebriefOpen(false);
                setViewingPastDebrief(null);
                setActiveNavTab("chats");
                setCallMode("normal");
                setShowCallbackMumBanner(false);
              }}
              onRestart={handleRestartScenario}
              onRetry={handleRetryScenario}
              onWatchExpert={(eventLog) => {
                if (isTakeoverActive) return;
                setIsDebriefOpen(false);
                setTakeoverHelperTimeline(eventLog ?? []);
                setTakeoverMumMessages([]);
                setHasForwardedFile(true);
                setIsTakeoverActive(true);
                setActiveNavTab("chats");
                setMobileView("chat");
              }}
              onDebriefLoaded={handleDebriefLoaded}
              callDuration={viewingPastDebrief?.call_duration || callDuration}
              scenarioId={activeDebriefScenarioId}
              conversationHistory={debriefHistory}
              language={language}
              eventLog={viewingPastDebrief?.event_log || lastCallEventLog}
              callId={activeDebriefCallId}
              preloadedDebrief={viewingPastDebrief?.debrief || cachedDebriefEval || null}
              phase={activeDebriefPhase}
              initialLoss={activeDebriefInitialLoss}
              scenarioTitle={viewingPastDebrief ? viewingPastDebrief.scenario_title : activeScenario?.title}
            />

            {/* In-place Expert Takeover Layer */}
            {isTakeoverActive && (
              <ExpertTakeoverLayer
                scenarioId={activeDebriefScenarioId}
                helperTimeline={takeoverHelperTimeline}
                preloadedSteps={
                  cachedExpertScript?.key === expertScriptKey ? cachedExpertScript.steps : undefined
                }
                onScriptLoaded={(steps) => {
                  setCachedExpertScript({ key: expertScriptKey, steps });
                }}
                onMumMessage={handleTakeoverMumMessage}
                onExit={handleExitTakeover}
              />
            )}
          </>
        );
      })()}

      {/* UTAR HackAi Judge 1-Minute Quick Tour Modal */}
      <JudgeTourModal
        isOpen={isJudgeTourOpen}
        onClose={() => setIsJudgeTourOpen(false)}
        onTriggerStep={handleTriggerTourStep}
        language={language}
      />

      {/* Developer Easter Egg Debug & Inspection Modal */}
      <DebugModal
        isOpen={isDebugOpen}
        onClose={() => setIsDebugOpen(false)}
        onTriggerRinging={() => {
          setIsMissionHubOpen(false);
          setActiveNavTab("chats");
          setCallStatus("ringing");
          setMobileView("chat");
        }}
        onTriggerActiveCall={() => {
          setIsMissionHubOpen(false);
          setActiveNavTab("chats");
          setCallStatus("active");
          setMobileView("chat");
        }}
        onTriggerMinimizedCall={() => {
          setCallStatus("minimized");
          setMobileView("chat");
        }}
        onTriggerPhoneDialer={() => {
          setIsMissionHubOpen(false);
          setActiveNavTab("chats");
          setIsPhoneDialerOpen(true);
        }}
        onTriggerNSRCHotline={() => {
          setIsMissionHubOpen(false);
          setActiveNavTab("chats");
          setIsNSRCHotlineOpen(true);
        }}
        onTriggerCallbackBanner={() => {
          setShowCallbackMumBanner(true);
        }}
        onOpenMissionHub={() => {
          setIsMissionHubOpen(true);
        }}
        onOpenSandbox={() => {}}
        onOpenDebrief={() => {
          if (messages.length > 0 && debriefHistory.length === 0) {
            setDebriefHistory(
              messages.map((m) => ({
                role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
                content: m.text,
                timestamp: m.time,
              }))
            );
          }
          setIsDebriefOpen(true);
        }}
        onOpenSettings={() => {
          setIsSettingsOpen(true);
        }}
        onOpenJudgeTour={() => {
          setIsJudgeTourOpen(true);
        }}
        onToggleTyping={() => {
          setIsMumTyping((prev) => !prev);
        }}
        isTyping={isMumTyping}
        hasForwardedFile={hasForwardedFile}
        onToggleForwardedFile={() => {
          setHasForwardedFile((prev) => !prev);
          audioManager.playMessageReceived();
        }}
        onInjectMumMessage={() => {
          const now = new Date();
          const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
          setMessages((prev) => [
            ...prev,
            {
              id: Date.now().toString(),
              sender: "mum",
              text: "Ah boy, mummy dah check... so what should I do next?",
              time: timeStr,
            },
          ]);
        }}
        onResetAll={() => {
          setCallStatus("hidden");
          setCallMode("normal");
          setIsPhoneDialerOpen(false);
          setIsNSRCHotlineOpen(false);
          setIsBrowserOpen(false);
          setShowCallbackMumBanner(false);
          setIsMissionHubOpen(false);
          setIsDebriefOpen(false);
          setIsTakeoverActive(false);
          setCachedDebriefEval(null);
          setCachedExpertScript(null);
          setIsSettingsOpen(false);
          setIsJudgeTourOpen(false);
          setIsMumTyping(false);
          setHasForwardedFile(false);
          setIsAwaitingReview(false);
          setIsOutgoingMumCall(false);
          setIsBankHotlineOpen(false);
          setIsCallFrozen(false);
          setBankFreezeOrder(null);
          setNsrcFreezeOrder(null);
        }}
      />
      <ToastNotificationContainer />
    </div>
  );
}

export default App;

