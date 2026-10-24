import React, { useState, useEffect, useRef } from "react";
import {
  Landmark,
  PhoneOff,
  Send,
  PhoneCall,
  Sparkles,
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
  bankName = "Maybank",
  bankNumber = "03-5891 4744",
  callId,
  evidenceData,
}) => {
  const [stage, setStage] = useState<"dialing" | "menu" | "connected" | "freeze_success">("dialing");
  const [menuOptions, setMenuOptions] = useState<HotlineMenuOption[]>([]);
  const [menuPrompt, setMenuPrompt] = useState<string>("");
  const [menuWarning, setMenuWarning] = useState<string>("");
  const [messages, setMessages] = useState<Array<{ role: "officer" | "user"; content: string; timestamp?: string }>>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [freezeResult, setFreezeResult] = useState<HotlineTurnResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [_isSpeaking, setIsSpeaking] = useState(false);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const dialTimeoutRef = useRef<any>(null);
  const speakTimeoutRef = useRef<any>(null);
  const copiedTimeoutRef = useRef<any>(null);

  // Initialize on open: 2s dialing, then show IVR menu
  useEffect(() => {
    if (isOpen) {
      setStage("dialing");
      setMessages([]);
      setInputText("");
      setIsLoading(false);
      setCallSeconds(0);
      setFreezeResult(null);
      setMenuWarning("");

      // Fetch menu options from backend
      fetchBankMenu(bankName)
        .then((res) => {
          setMenuPrompt(res.menu_prompt);
          setMenuOptions(res.options);
        })
        .catch(() => {
          setMenuPrompt(`Welcome to ${bankName} 24/7 Fraud Response Centre. Please select an option:`);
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
        setStage("menu");

        const greeting = `Welcome to ${bankName} 24/7 Fraud Response Centre. For emergency account freeze and scam reports, press 1.`;
        speakTimeoutRef.current = setTimeout(() => {
          audioManager.speak(
            greeting,
            () => setIsSpeaking(true),
            () => setIsSpeaking(false)
          );
        }, 300);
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

  // Handle IVR Menu Selection
  const handleSelectMenuOption = (option: HotlineMenuOption) => {
    audioManager.playDTMFTone(option.digit);
    audioManager.stopSpeaking();

    if (option.transfer_to_person || option.digit === "1") {
      setMenuWarning("");
      setStage("connected");

      const officerGreeting = `${bankName} 24/7 Fraud Desk, Officer Sarah on duty. I understand you are reporting an emergency scam on your account. To activate the Kill Switch and freeze the account, please state your account number and the transaction amount.`;
      setMessages([{ role: "officer", content: officerGreeting, timestamp: "Just now" }]);

      speakTimeoutRef.current = setTimeout(() => {
        audioManager.speak(
          officerGreeting,
          () => setIsSpeaking(true),
          () => setIsSpeaking(false)
        );
      }, 400);
    } else {
      setMenuWarning(
        `Option ${option.digit} selected. For emergency account freezing and unauthorized scam transfers, please press 1 to reach a Fraud Specialist.`
      );
      audioManager.speak("For emergency fraud response, please press 1.");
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
  const handleSendMessage = async (textToSend?: string) => {
    const msg = (textToSend || inputText).trim();
    if (!msg || isLoading) return;

    audioManager.stopSpeaking();
    setInputText("");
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
        loss_amount: evidenceData?.loss_amount,
        mule_bank: evidenceData?.mule_bank,
        mule_account: evidenceData?.mule_account || evidenceData?.account_number,
        account_number: evidenceData?.account_number || evidenceData?.mule_account,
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
      console.error("Bank call turn error:", err);
      const isAccountProvided = msg.match(/\b\d{7,16}\b/);
      const isAmountProvided = msg.toLowerCase().includes("rm") || msg.match(/\b\d{3,}\b/);

      if (isAccountProvided && isAmountProvided) {
        const fallbackReply = `${bankName} Fraud Desk confirmed! Emergency Kill Switch activated on account. All outgoing online banking and cards have been frozen immediately. Official Reference: MBB-FRD-992811. Return to Mum's call now and advise her to lodge a police report.`;
        setFreezeResult({
          reply: fallbackReply,
          role: "bank",
          freeze_confirmed: true,
          reference_id: "MBB-FRD-992811",
          officer_name: `${bankName} Fraud Desk`,
          next_action_advice: "Account frozen. Advise Mum to lodge a police report at the nearest balai and call 997.",
        });
        setStage("freeze_success");
        setMessages((prev) => [
          ...prev,
          { role: "officer", content: fallbackReply, timestamp: "Just now" },
        ]);
        audioManager.speak(fallbackReply);
      } else {
        const fallbackReply = `${bankName} 24/7 Fraud Desk. To initiate an emergency account freeze, we require your account number and the unauthorized transaction amount.`;
        setMessages((prev) => [
          ...prev,
          { role: "officer", content: fallbackReply, timestamp: "Just now" },
        ]);
        audioManager.speak(fallbackReply);
      }
    } finally {
      setIsLoading(false);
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
            <div className="w-8 h-8 rounded-full bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400">
              <Landmark size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-sm tracking-wide">
                  {bankName} Fraud Hotline
                </span>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  24/7 Response
                </span>
              </div>
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <span>{bankNumber}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                audioManager.stopOutgoingRingtone();
                audioManager.stopSpeaking();
                if (onReturnToMum) {
                  onReturnToMum();
                } else {
                  onClose();
                }
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-medium transition cursor-pointer"
              title="Return to Mum's Call"
              aria-label="Return to Mum's Call"
            >
              <PhoneCall size={12} className="text-emerald-400" />
              <span>Return to Mum</span>
            </button>
            <span className="font-mono text-xs px-2.5 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700">
              {stage === "dialing" ? "Calling..." : formatTimer(callSeconds)}
            </span>
            <button
              onClick={() => {
                audioManager.stopOutgoingRingtone();
                audioManager.stopSpeaking();
                if (onReturnToMum) {
                  onReturnToMum();
                } else {
                  onClose();
                }
              }}
              className="p-1.5 text-slate-400 hover:text-white rounded-full hover:bg-slate-800 transition cursor-pointer"
              title="Close and Return to Mum"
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
                <div className="absolute w-36 h-36 rounded-full bg-amber-500/10 animate-ping" />
                <div className="absolute w-28 h-28 rounded-full bg-amber-500/20 animate-pulse" />
                <div className="relative w-20 h-20 rounded-full bg-gradient-to-tr from-amber-600 to-yellow-500 flex items-center justify-center shadow-xl ring-4 ring-amber-500/30">
                  <Landmark className="w-10 h-10 text-white" />
                </div>
              </div>

              <h3 className="text-2xl font-bold text-white tracking-wide">{bankNumber}</h3>
              <p className="text-sm font-medium text-amber-400 mt-1">
                {bankName} 24/7 Fraud Response Centre
              </p>
              <p className="text-xs text-slate-400 mt-0.5 font-mono">
                Pusat Respons Penipuan Bank 24 Jam
              </p>

              <div className="mt-6 flex items-center space-x-2 text-xs text-amber-400 font-semibold bg-amber-500/10 border border-amber-500/20 px-3.5 py-1 rounded-full animate-pulse">
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
                <span>Connecting to Bank Automated System...</span>
              </div>
            </div>

            <div className="pb-4">
              <button
                onClick={() => {
                  audioManager.stopOutgoingRingtone();
                  onClose();
                }}
                className="w-14 h-14 rounded-full bg-red-600 hover:bg-red-500 text-white flex items-center justify-center shadow-lg transition active:scale-95 cursor-pointer"
                title="Cancel Call"
              >
                <PhoneOff size={24} />
              </button>
              <span className="text-[11px] text-slate-400 font-medium block mt-1.5">Cancel</span>
            </div>
          </div>
        )}

        {/* Stage 2: IVR Interactive Menu Screen ("a menu first") */}
        {stage === "menu" && (
          <div className="flex-1 flex flex-col p-5 animate-fade-in overflow-y-auto">
            <div className="text-center mb-4">
              <div className="inline-flex p-2.5 rounded-2xl bg-amber-500/20 text-amber-400 mb-2 border border-amber-500/30">
                <Headphones size={24} />
              </div>
              <h3 className="text-base font-bold text-white">
                {bankName} Automated Voice Menu (IVR)
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                {menuPrompt || `Welcome to ${bankName}. Please select an option below or press the key.`}
              </p>
            </div>

            {menuWarning && (
              <div className="mb-3 p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs animate-fade-in">
                {menuWarning}
              </div>
            )}

            <div className="space-y-2.5 flex-1 flex flex-col justify-center">
              {menuOptions.map((opt) => {
                const isEmergency = opt.transfer_to_person || opt.digit === "1";
                return (
                  <button
                    key={opt.digit}
                    onClick={() => handleSelectMenuOption(opt)}
                    className={`w-full p-3.5 rounded-2xl border text-left transition-all active:scale-98 flex items-center gap-3.5 cursor-pointer shadow-md ${
                      isEmergency
                        ? "bg-gradient-to-r from-red-950/60 via-amber-950/50 to-slate-900 border-red-500/50 hover:border-red-400 ring-1 ring-red-500/30 text-white"
                        : "bg-slate-900/70 border-slate-800 hover:border-slate-700 text-slate-300"
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center font-mono font-bold text-base shrink-0 ${
                        isEmergency
                          ? "bg-red-500 text-white shadow-lg shadow-red-500/30"
                          : "bg-slate-800 text-slate-300 border border-slate-700"
                      }`}
                    >
                      {opt.digit}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs sm:text-sm text-white block truncate">
                          {opt.label}
                        </span>
                        {isEmergency && (
                          <span className="text-[10px] font-bold bg-red-500/30 text-red-300 border border-red-500/40 px-2 py-0.2 rounded-full shrink-0">
                            Transfer to Person
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400 block mt-0.5 line-clamp-1">
                        {opt.description}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800 text-center">
              <span className="text-[11px] text-slate-500">
                Tip: Press 1 on your keyboard or tap above to speak directly to the Fraud Desk
              </span>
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
                <span className="text-[10px] text-slate-400">• {bankName} Fraud Desk</span>
              </div>
              <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded flex items-center gap-1">
                <Lock size={10} />
                <span>Kill Switch Control</span>
              </span>
            </div>

            {/* Quick Action Chips */}
            {stage === "connected" && (
              <div className="mb-2 space-y-1.5">
                {messages.length <= 1 && (
                  <button
                    onClick={() =>
                      handleSendMessage(
                        `Emergency! My mother's account was compromised in a scam just now! Please freeze her account immediately!`
                      )
                    }
                    disabled={isLoading}
                    className="w-full py-2 px-3 rounded-xl bg-amber-600/20 border border-amber-500/40 text-amber-200 text-xs flex items-center justify-between hover:bg-amber-600/30 transition active:scale-95 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 font-medium truncate">
                      <Sparkles size={13} className="text-amber-400 shrink-0" />
                      <span>Report: "My mother's account was compromised, please freeze it!"</span>
                    </span>
                    <span className="text-[10px] font-bold bg-amber-500 text-slate-950 px-2 py-0.5 rounded-full shrink-0">
                      Send
                    </span>
                  </button>
                )}

                {messages.length > 1 && evidenceData && (
                  <button
                    onClick={() =>
                      handleSendMessage(
                        `Officer, please freeze account ${evidenceData.mule_account || evidenceData.account_number || "7012984123"} immediately! An unauthorized transfer of ${evidenceData.loss_amount || "RM 4,850.00"} occurred!`
                      )
                    }
                    disabled={isLoading}
                    className="w-full py-2 px-3 rounded-xl bg-emerald-600/20 border border-emerald-500/40 text-emerald-200 text-xs flex items-center justify-between gap-2 hover:bg-emerald-600/30 transition active:scale-95 cursor-pointer overflow-hidden"
                  >
                    <span className="flex items-center gap-1.5 font-medium min-w-0 flex-1 text-left truncate">
                      <Sparkles size={13} className="text-emerald-400 shrink-0" />
                      <span className="truncate">
                        Submit: Account {evidenceData.mule_account || evidenceData.account_number} • Amount {evidenceData.loss_amount}
                      </span>
                    </span>
                    <span className="text-[10px] font-bold bg-emerald-500 text-slate-950 px-2.5 py-0.5 rounded-full shrink-0">
                      Submit Details
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Conversation Messages with Person */}
            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto space-y-2.5 p-2 bg-slate-900/60 rounded-2xl border border-slate-800/80 mb-2"
            >
              {messages.map((m, idx) => {
                const isOfficer = m.role === "officer";
                return (
                  <div
                    key={idx}
                    className={`flex flex-col ${isOfficer ? "items-start" : "items-end"}`}
                  >
                    <span className="text-[10px] text-slate-400 mb-0.5 px-1">
                      {isOfficer ? `Officer Sarah (${bankName})` : "You"}
                    </span>
                    <div
                      className={`max-w-[90%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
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
                <div className="flex items-center gap-2 text-xs text-amber-300 italic p-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
                  <span>Verifying details and executing emergency account freeze...</span>
                </div>
              )}
            </div>

            {/* Stage 4: Freeze Confirmed Order Card */}
            {stage === "freeze_success" && freezeResult ? (
              <div className="bg-emerald-950/70 border border-emerald-500/50 rounded-2xl p-3.5 flex flex-col gap-2.5 animate-fade-in shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-white block">
                        Emergency Kill Switch & Account Freeze Activated
                      </span>
                      <span className="text-[11px] font-mono text-emerald-300">
                        {freezeResult.reference_id || "MBB-FRD-992811"}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={handleCopyRef}
                    className="p-1.5 text-slate-400 hover:text-white rounded bg-slate-800/80 transition cursor-pointer"
                    title="Copy Reference Number"
                  >
                    {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                  </button>
                </div>

                <div className="text-[11px] text-slate-300 bg-slate-900/60 p-2.5 rounded-xl border border-slate-800 leading-relaxed">
                  <p className="font-semibold text-emerald-300 mb-1">
                    Bank Officer Instructions:
                  </p>
                  <p>{freezeResult.next_action_advice || "Account and card transactions have been frozen. Advise Mum to lodge a police report."}</p>
                </div>

                <button
                  onClick={handleFinishAndCallback}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-[#25D366] hover:from-emerald-400 hover:to-[#22bf5b] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition active:scale-95 cursor-pointer"
                >
                  <PhoneCall size={14} className="fill-current" />
                  <span>Hang Up & Return to Mum's Call</span>
                </button>
              </div>
            ) : (
              /* Text Input & Mic bar */
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                  placeholder="Speak to Bank Officer..."
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-500 transition"
                />
                <button
                  onClick={() => handleSendMessage()}
                  disabled={!inputText.trim() || isLoading}
                  className="p-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white transition active:scale-95 cursor-pointer"
                  title="Send"
                >
                  <Send size={15} />
                </button>
                <button
                  onClick={() => {
                    audioManager.stopSpeaking();
                    audioManager.playDisconnectTone();
                    if (onReturnToMum) {
                      onReturnToMum();
                    } else {
                      onClose();
                    }
                  }}
                  className="p-2 rounded-xl bg-red-600 hover:bg-red-500 text-white transition active:scale-95 cursor-pointer"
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
