import React, { useState, useEffect, useRef } from "react";
import {
  Landmark,
  PhoneOff,
  Send,
  PhoneCall,
  ShieldCheck,
  Copy,
  Check,
  X,
  Lock,
  Headphones,
} from "lucide-react";
import { audioManager } from "../../utils/audioEffects";
import { globalEventLogger } from "../../services/eventLogger";
import {
  sendHotlineTurn,
  fetchBankMenu,
  type HotlineTurnResponse,
  type HotlineMenuOption,
  type ChatMessageItem,
} from "../../services/api";

const HOTLINE_BUSY_LINE = "Line busy, please try again.";

interface BankHotlineCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompletedFreeze: (freezeInfo: HotlineTurnResponse) => void;
  onReturnToMum?: () => void;
  bankName?: string;
  bankNumber?: string;
  callId?: string;
  evidenceData?: {
    mule_bank?: string;
    mule_account?: string;
    loss_amount?: string;
    victim_bank?: string;
    account_number?: string;
    isKillSwitchActive?: boolean;
  };
  isChinese?: boolean;
}

export const BankHotlineCallModal: React.FC<BankHotlineCallModalProps> = ({
  isOpen,
  onClose,
  onCompletedFreeze,
  onReturnToMum,
  bankName,
  bankNumber,
  callId,
}) => {
  // Never invent a bank name: with no bankName the screens say "Bank" and the backend gets no victim_bank.
  const displayBank = bankName || "Bank";
  const [stage, setStage] = useState<"dialing" | "menu" | "connected" | "freeze_success">("dialing");
  const [menuOptions, setMenuOptions] = useState<HotlineMenuOption[]>([]);
  const [menuPrompt, setMenuPrompt] = useState<string>("");
  const [menuNotice, setMenuNotice] = useState<string>("");
  const [messages, setMessages] = useState<Array<{ role: "officer" | "user"; content: string; timestamp?: string }>>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [freezeResult, setFreezeResult] = useState<HotlineTurnResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [systemNotice, setSystemNotice] = useState("");
  const [_isSpeaking, setIsSpeaking] = useState(false);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);
  const dialTimeoutRef = useRef<any>(null);
  const speakTimeoutRef = useRef<any>(null);
  const copiedTimeoutRef = useRef<any>(null);
  const menuShownRef = useRef(false);
  const greetedRef = useRef(false);

  // Initialize on open: 2s dialing, then show IVR menu
  useEffect(() => {
    if (isOpen) {
      setStage("dialing");
      setMessages([]);
      setInputText("");
      setIsLoading(false);
      setCallSeconds(0);
      setFreezeResult(null);
      setMenuNotice("");
      setSystemNotice("");
      menuShownRef.current = false;
      greetedRef.current = false;

      // Fetch menu options from backend. With no bankName, skip the call: the backend defaults to Maybank.
      const menuRequest = bankName
        ? fetchBankMenu(bankName)
        : Promise.reject(new Error("No bank name given"));
      menuRequest
        .then((res) => {
          setMenuPrompt(res.menu_prompt);
          setMenuOptions(res.options);
        })
        .catch(() => {
          setMenuPrompt(`Welcome to ${displayBank} 24/7 Fraud Response Centre. Please select an option:`);
          setMenuOptions([
            {
              digit: "1",
              label: "Emergency Account Freeze / Report Scam",
              description: "Speak with a Fraud Specialist to freeze online banking and cards",
              transfer_to_person: true,
            },
            {
              digit: "2",
              label: "Lost or Stolen ATM / Credit Card",
              description: "Block physical cards immediately",
              transfer_to_person: false,
            },
            {
              digit: "3",
              label: "General Online Banking Support",
              description: "Assistance with MAE and online banking",
              transfer_to_person: false,
            },
          ]);
        });

      // Play ringing tone
      audioManager.startOutgoingRingtone();

      dialTimeoutRef.current = setTimeout(() => {
        audioManager.stopOutgoingRingtone();
        audioManager.playConnectTone();
        menuShownRef.current = true;
        setStage("menu");
      }, 2000);
    } else {
      if (dialTimeoutRef.current) clearTimeout(dialTimeoutRef.current);
      if (speakTimeoutRef.current) clearTimeout(speakTimeoutRef.current);
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
      audioManager.stopOutgoingRingtone();
      audioManager.stopSpeaking();
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (dialTimeoutRef.current) clearTimeout(dialTimeoutRef.current);
      if (speakTimeoutRef.current) clearTimeout(speakTimeoutRef.current);
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
      audioManager.stopOutgoingRingtone();
      audioManager.stopSpeaking();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, bankName]);

  // Speak the IVR menu once it is shown. It reads the same prompt and options as the screen, in menu order.
  useEffect(() => {
    if (!isOpen || !menuShownRef.current || stage !== "menu") return;
    if (menuOptions.length === 0 || greetedRef.current) return;
    greetedRef.current = true;

    const spoken = [
      menuPrompt || `Welcome to ${displayBank} 24/7 Fraud Response Centre.`,
      ...menuOptions.map((opt) => `For ${opt.label}, press ${opt.digit}.`),
    ].join(" ");
    speakTimeoutRef.current = setTimeout(() => {
      audioManager.speak(
        spoken,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }, 300);
  }, [isOpen, stage, menuOptions, menuPrompt, bankName]);

  // Call duration timer
  useEffect(() => {
    if (isOpen && (stage === "menu" || stage === "connected" || stage === "freeze_success")) {
      timerRef.current = window.setInterval(() => {
        setCallSeconds((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, stage]);

  // Auto-scroll chat
  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, isLoading]);

  // Focus the reply box once the officer connects, so the helper can type at once.
  useEffect(() => {
    if (isOpen && stage === "connected") inputRef.current?.focus();
  }, [isOpen, stage]);

  // Handle IVR Menu Selection
  const handleSelectMenuOption = (option: HotlineMenuOption) => {
    audioManager.playDTMFTone(option.digit);
    audioManager.stopSpeaking();
    if (speakTimeoutRef.current) clearTimeout(speakTimeoutRef.current);

    if (option.transfer_to_person || option.digit === "1") {
      setMenuNotice("");
      setStage("connected");

      const officerGreeting = `${displayBank} 24/7 Fraud Desk, Officer Sarah speaking. How can I help?`;
      setMessages([{ role: "officer", content: officerGreeting, timestamp: "Just now" }]);

      speakTimeoutRef.current = setTimeout(() => {
        audioManager.speak(
          officerGreeting,
          () => setIsSpeaking(true),
          () => setIsSpeaking(false)
        );
      }, 400);
    } else {
      const notice = `You selected option ${option.digit}, ${option.label}.`;
      setMenuNotice(notice);
      audioManager.speak(notice);
    }
  };

  // Keyboard navigation for menu (pressing 1, 2, 3)
  useEffect(() => {
    if (stage !== "menu" || !isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const match = menuOptions.find((opt) => opt.digit === e.key);
      if (match) {
        e.preventDefault();
        handleSelectMenuOption(match);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [stage, isOpen, menuOptions]);

  if (!isOpen) return null;

  const formatTimer = (s: number) => {
    const mins = Math.floor(s / 60).toString().padStart(2, "0");
    const secs = (s % 60).toString().padStart(2, "0");
    return `${mins}:${secs}`;
  };

  // Send turn to Bank Fraud Desk Specialist
  const handleSendMessage = async () => {
    const msg = inputText.trim();
    if (!msg || isLoading) return;

    audioManager.stopSpeaking();
    setInputText("");
    setSystemNotice("");
    const newHistory = [...messages, { role: "user" as const, content: msg, timestamp: "Just now" }];
    setMessages(newHistory);
    setIsLoading(true);

    try {
      const apiHistory: ChatMessageItem[] = newHistory.map((m) => ({
        role: m.role === "officer" ? "assistant" : "user",
        content: m.content,
      }));

      const res = await sendHotlineTurn({
        role: "bank",
        call_id: callId,
        user_message: msg,
        victim_name: "Mum",
        victim_bank: bankName,
        conversation_history: apiHistory,
        language: "english",
      });

      // Log the bank officer's reply so the debrief can see whether a freeze was ordered (spec S2).
      globalEventLogger.recordHotlineMessage("bank", res.reply, "bank", Boolean(res.freeze_confirmed));

      setMessages((prev) => [
        ...prev,
        { role: "officer", content: res.reply, timestamp: "Just now" },
      ]);

      audioManager.speak(
        res.reply,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );

      if (res.freeze_confirmed) {
        setFreezeResult(res);
        setStage("freeze_success");
      }
    } catch (err) {
      // Failed turn: no freeze is recorded. The unsent message goes back into the box, and the
      // neutral line sits outside the transcript so it is never read as the officer's words.
      console.error("Bank call turn error:", err);
      setMessages(messages);
      setInputText((current) => current || msg);
      setSystemNotice(HOTLINE_BUSY_LINE);
    } finally {
      setIsLoading(false);
    }
  };

  // Header pill, X and footer hang-up all leave the line for Mum's call.
  const handleReturnToMum = () => {
    audioManager.stopOutgoingRingtone();
    audioManager.stopSpeaking();
    if (onReturnToMum) {
      onReturnToMum();
    } else {
      onClose();
    }
  };

  const handleCopyRef = () => {
    if (freezeResult?.reference_id) {
      navigator.clipboard.writeText(freezeResult.reference_id);
      setCopied(true);
      if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
      copiedTimeoutRef.current = setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleFinishAndCallback = () => {
    if (dialTimeoutRef.current) clearTimeout(dialTimeoutRef.current);
    if (speakTimeoutRef.current) clearTimeout(speakTimeoutRef.current);
    if (copiedTimeoutRef.current) clearTimeout(copiedTimeoutRef.current);
    audioManager.stopSpeaking();
    audioManager.playDisconnectTone();
    if (freezeResult) {
      onCompletedFreeze(freezeResult);
    } else {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/85 backdrop-blur-md animate-fade-in select-none">
      <div className="relative w-full max-w-md h-[600px] bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border border-amber-500/40 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header Bar */}
        <div className="px-5 py-3.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-300">
              <Landmark size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-sm tracking-wide">
                  {displayBank} Fraud Hotline
                </span>
              </div>
              <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
                <span>{bankNumber ?? "Your bank's fraud line"}</span>
                <span className="text-[10px] text-slate-300 border border-slate-700 px-1.5 py-px rounded">Training copy</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleReturnToMum}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-slate-300 hover:text-white hover:bg-slate-800 border border-slate-700 text-xs font-medium transition cursor-pointer"
              title="Return to Mum's Call"
              aria-label="Return to Mum"
            >
              <PhoneCall size={12} className="text-slate-400" />
              <span>Return to Mum</span>
            </button>
            <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {stage === "dialing" ? "Calling..." : formatTimer(callSeconds)}
            </span>
            <button
              onClick={handleReturnToMum}
              className="flex items-center justify-center w-11 h-11 -mr-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800 transition cursor-pointer"
              title="Close and Return to Mum"
              aria-label="Close and Return to Mum"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Stage 1: Dialing / Ringing Screen */}
        {stage === "dialing" && (
          <div className="flex-1 flex flex-col items-center justify-between p-8 text-center animate-fade-in">
            <div className="pt-8 flex flex-col items-center">
              <div className="relative flex items-center justify-center mb-6">
                <div className="absolute w-36 h-36 rounded-full border border-slate-800" />
                <div className="absolute w-28 h-28 rounded-full border border-slate-700" />
                <div className="relative w-20 h-20 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center">
                  <Landmark className="w-10 h-10 text-slate-200" />
                </div>
              </div>

              <h3 className="text-2xl font-bold text-white tracking-wide">{bankNumber ?? "Your bank's fraud line"}</h3>
              <p className="text-sm font-medium text-amber-400 mt-1">
                {displayBank} 24/7 Fraud Response Centre
              </p>

              <div className="mt-6 flex items-center space-x-2 text-xs text-slate-300 font-semibold bg-slate-800/60 border border-slate-700 px-3.5 py-1 rounded-full">
                <span className="w-2 h-2 rounded-full bg-slate-400" />
                <span>Connecting to Bank Automated System...</span>
              </div>
            </div>

            <div className="pb-4">
              <button
                onClick={() => {
                  audioManager.stopOutgoingRingtone();
                  onClose();
                }}
                className="w-14 h-14 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 flex items-center justify-center transition active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                title="Cancel Call"
                aria-label="Cancel call"
              >
                <PhoneOff size={24} />
              </button>
              <span className="text-xs text-slate-400 font-medium block mt-1.5">Cancel</span>
            </div>
          </div>
        )}

        {/* Stage 2: IVR Interactive Menu Screen ("a menu first") */}
        {stage === "menu" && (
          <div className="flex-1 flex flex-col p-5 animate-fade-in overflow-y-auto">
            <div className="text-center mb-4">
              <div className="inline-flex p-2.5 rounded-2xl bg-slate-800 text-slate-300 mb-2 border border-slate-700">
                <Headphones size={24} />
              </div>
              <h3 className="text-base font-bold text-white">
                {displayBank} Automated Voice Menu (IVR)
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {menuPrompt || `Welcome to ${displayBank}. Please select an option below or press the key.`}
              </p>
            </div>

            {/* Fixed-height slot so the options do not move when the notice appears */}
            <div className="mb-3 min-h-[2.375rem]">
              {menuNotice && (
                <div className="p-2.5 rounded-xl bg-slate-800/80 border border-slate-700 text-slate-200 text-xs animate-fade-in">
                  {menuNotice}
                </div>
              )}
            </div>

            <div role="group" aria-label={`${displayBank} Automated Voice Menu`} className="space-y-2.5">
              {menuOptions.map((opt) => (
                <button
                  key={opt.digit}
                  onClick={() => handleSelectMenuOption(opt)}
                  className="w-full p-3.5 rounded-2xl border text-left transition-all active:scale-98 flex items-center gap-3.5 cursor-pointer shadow-md bg-slate-900/70 border-slate-800 hover:bg-slate-800/60 hover:border-slate-700 text-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
                >
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-base shrink-0 bg-slate-800 text-slate-300 border border-slate-700">
                    {opt.digit}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-xs sm:text-sm text-white block truncate">
                        {opt.label}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-400 block mt-0.5 line-clamp-1">
                      {opt.description}
                    </span>
                  </div>
                </button>
              ))}
            </div>

          </div>
        )}

        {/* Stage 3 & 4: Connected Dialogue with Person & Freeze Result */}
        {(stage === "connected" || stage === "freeze_success") && (
          <div className="flex-1 flex flex-col overflow-hidden px-4 pb-4">
            {/* Context Header Badge */}
            <div className="my-2.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-semibold text-white">Officer Sarah</span>
                <span className="text-[10px] text-slate-400">• {displayBank} Fraud Desk</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded flex items-center gap-1">
                <Lock size={10} />
                <span>Kill Switch Control</span>
              </span>
            </div>

            {/* Conversation Messages with Person */}
            <div
              ref={chatScrollRef}
              aria-live="polite"
              className="flex-1 overflow-y-auto space-y-2.5 p-2 bg-slate-900/60 rounded-2xl border border-slate-800/80 mb-2 select-text"
            >
              {messages.map((m, idx) => {
                const isOfficer = m.role === "officer";
                // Label the sender once per run of messages from the same side.
                const showLabel = idx === 0 || messages[idx - 1].role !== m.role;
                return (
                  <div
                    key={idx}
                    className={`flex flex-col ${isOfficer ? "items-start" : "items-end"}`}
                  >
                    {showLabel && (
                      <span className="text-[10px] text-slate-400 mb-0.5 px-1">
                        {isOfficer ? `Officer Sarah (${displayBank})` : "You"}
                      </span>
                    )}
                    <div
                      className={`max-w-[90%] rounded-2xl px-3.5 py-2 text-sm leading-relaxed shadow-sm ${
                        isOfficer
                          ? "bg-slate-800 text-slate-100 border border-slate-700/80 rounded-tl-xs"
                          : "bg-amber-600 text-white rounded-tr-xs"
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })}

              {isLoading && (
                <div role="status" className="flex items-center gap-2 text-xs text-slate-400 p-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                  <span>Officer Sarah is replying...</span>
                </div>
              )}

              {systemNotice && (
                <p className="text-center text-xs text-slate-400 px-2 py-1">{systemNotice}</p>
              )}
            </div>

            {/* Stage 4: Freeze Confirmed Order Card */}
            {stage === "freeze_success" && freezeResult ? (
              <div className="bg-slate-900 border border-slate-700 rounded-2xl p-3.5 flex flex-col gap-2.5 animate-fade-in shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#8cc7ad] shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-white block">
                        Emergency Kill Switch & Account Freeze Activated
                      </span>
                      {freezeResult.reference_id && (
                        <span className="text-[11px] font-mono text-[#8cc7ad] select-text">
                          {freezeResult.reference_id}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={handleCopyRef}
                    className="flex items-center gap-1.5 h-9 px-2.5 rounded-lg text-xs text-slate-300 hover:text-white bg-slate-800/80 transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
                    title="Copy Reference Number"
                    aria-label="Copy reference number"
                  >
                    {copied ? <Check size={14} className="text-[#8cc7ad]" /> : <Copy size={14} />}
                    {copied && <span>Copied</span>}
                  </button>
                </div>

                <button
                  onClick={handleFinishAndCallback}
                  className="w-full py-3 rounded-xl bg-[#00a884] hover:bg-[#019474] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
                >
                  <PhoneCall size={14} className="fill-current" />
                  <span>Hang up and return to Mum</span>
                </button>
              </div>
            ) : (
              /* Text Input & Mic bar */
              <div className="flex items-center gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  aria-label="Message to Bank Officer"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                  placeholder="Speak to Bank Officer..."
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition"
                />
                <button
                  onClick={() => handleSendMessage()}
                  disabled={!inputText.trim() || isLoading}
                  className="flex items-center justify-center h-11 w-11 rounded-xl bg-amber-600 enabled:hover:bg-amber-500 disabled:bg-slate-800 disabled:text-slate-400 text-white transition active:scale-95 cursor-pointer"
                  title="Send"
                  aria-label="Send message"
                >
                  <Send size={15} />
                </button>
                <button
                  onClick={() => {
                    audioManager.playDisconnectTone();
                    handleReturnToMum();
                  }}
                  className="flex items-center justify-center h-11 w-11 ml-2 rounded-xl bg-red-600 hover:bg-red-500 text-white transition active:scale-95 cursor-pointer"
                  title="Hang Up and Return to Mum"
                >
                  <PhoneOff size={15} />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
