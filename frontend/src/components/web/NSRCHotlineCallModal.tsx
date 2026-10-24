import React, { useState, useEffect, useRef } from "react";
import {
  ShieldAlert,
  PhoneOff,
  Send,
  PhoneCall,
  Sparkles,
  ShieldCheck,
  Copy,
  Check,
  X,
} from "lucide-react";
import { audioManager } from "../../utils/audioEffects";
import { sendHotlineTurn, type NSRCTurnResponse, type HotlineTurnResponse, type ChatMessageItem } from "../../services/api";
import { globalEventLogger } from "../../services/eventLogger";

interface NSRCHotlineCallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCompletedFreeze: (freezeInfo: NSRCTurnResponse | HotlineTurnResponse) => void;
  onReturnToMum?: () => void;
  evidenceData?: {
    mule_bank?: string;
    mule_account?: string;
    loss_amount?: string;
    victim_bank?: string;
    isKillSwitchActive?: boolean;
  };
  isChinese?: boolean;
}

export const NSRCHotlineCallModal: React.FC<NSRCHotlineCallModalProps> = ({
  isOpen,
  onClose,
  onCompletedFreeze,
  onReturnToMum,
  evidenceData,
}) => {
  const [stage, setStage] = useState<"dialing" | "connected" | "freeze_success">("dialing");
  const [messages, setMessages] = useState<Array<{ role: "officer" | "user"; content: string; timestamp?: string }>>([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [callSeconds, setCallSeconds] = useState(0);
  const [freezeResult, setFreezeResult] = useState<NSRCTurnResponse | HotlineTurnResponse | null>(null);
  const [copied, setCopied] = useState(false);
  const [_isSpeaking, setIsSpeaking] = useState(false);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const dialTimeoutRef = useRef<any>(null);
  const speakTimeoutRef = useRef<any>(null);
  const copiedTimeoutRef = useRef<any>(null);

  // Initialize on open: 2.5s dialing with ringback tone, then connect
  useEffect(() => {
    if (isOpen) {
      setStage("dialing");
      setMessages([]);
      setInputText("");
      setIsLoading(false);
      setCallSeconds(0);
      setFreezeResult(null);

      // Play phone ringing tone
      audioManager.startOutgoingRingtone();

      dialTimeoutRef.current = setTimeout(() => {
        audioManager.stopOutgoingRingtone();
        audioManager.playConnectTone();
        setStage("connected");

        const openingText =
          "National Scam Response Centre 997, Insp. Rozlan speaking. What is your emergency?";

        globalEventLogger.recordHotlineMessage("nsrc", openingText, "nsrc");
        setMessages([{ role: "officer", content: openingText, timestamp: "Just now" }]);

        speakTimeoutRef.current = setTimeout(() => {
          audioManager.speak(
            openingText,
            () => setIsSpeaking(true),
            () => setIsSpeaking(false)
          );
        }, 400);
      }, 2500);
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
  }, [isOpen]);

  // Call duration timer (once connected)
  useEffect(() => {
    if (isOpen && (stage === "connected" || stage === "freeze_success")) {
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

  if (!isOpen) return null;

  const formatTimer = (s: number) => {
    const mins = Math.floor(s / 60).toString().padStart(2, "0");
    const secs = (s % 60).toString().padStart(2, "0");
    return `${mins}:${secs}`;
  };

  // Send turn to Officer Agent
  const handleSendMessage = async (textToSend?: string) => {
    const msg = (textToSend || inputText).trim();
    if (!msg || isLoading) return;

    audioManager.stopSpeaking();
    setInputText("");
    globalEventLogger.recordHotlineMessage("helper", msg, "nsrc");
    const newHistory = [...messages, { role: "user" as const, content: msg, timestamp: "Just now" }];
    setMessages(newHistory);
    setIsLoading(true);

    try {
      const apiHistory: ChatMessageItem[] = newHistory.map((m) => ({
        role: m.role === "officer" ? "assistant" : "user",
        content: m.content,
      }));

      const res = await sendHotlineTurn({
        role: "nsrc",
        user_message: msg,
        victim_name: "Mum",
        loss_amount: evidenceData?.loss_amount,
        mule_bank: evidenceData?.mule_bank,
        mule_account: evidenceData?.mule_account,
        victim_bank: evidenceData?.victim_bank || "Maybank",
        conversation_history: apiHistory,
        language: "english",
      });

      globalEventLogger.recordHotlineMessage("nsrc", res.reply, "nsrc", Boolean(res.freeze_confirmed));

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
      console.error("NSRC call turn error:", err);
      const isEvidence = msg.toLowerCase().includes("cimb") || msg.toLowerCase().includes("7029") || msg.toLowerCase().includes("rm");
      
      let fallbackReply = "";
      if (isEvidence) {
        fallbackReply = `Insp. Rozlan received: Beneficiary ${evidenceData?.mule_bank || "CIMB Bank"} account ${evidenceData?.mule_account || "7012984123"}, amount ${evidenceData?.loss_amount || "RM 4,850.00"}. Inter-bank stop-payment issued via PayNet! Official Ref: NSRC-2026-997812. Hang up now and call your mother back immediately to verify her Maybank Kill Switch!`;
        setFreezeResult({
          reply: fallbackReply,
          freeze_confirmed: true,
          reference_id: "NSRC-2026-997812",
          officer_name: "Insp. Rozlan (NSRC / CCID)",
          mule_bank: evidenceData?.mule_bank || "CIMB Bank",
          mule_account: evidenceData?.mule_account || "7012984123",
          loss_amount: evidenceData?.loss_amount || "RM 4,850.00",
          next_action_advice: "Call your mother back immediately to confirm Maybank Kill Switch is active, then proceed to the nearest police station.",
        });
        setStage("freeze_success");
      } else {
        fallbackReply = "Understood. If this unauthorized transfer occurred recently, we have inter-bank emergency powers via PayNet to freeze the funds. Please state the recipient bank name, the mule account number, and the exact amount transferred immediately.";
      }

      setMessages((prev) => [
        ...prev,
        { role: "officer", content: fallbackReply, timestamp: "Just now" },
      ]);

      audioManager.speak(fallbackReply);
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
      <div className="relative w-full max-w-md h-[580px] bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border border-blue-500/40 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header Bar */}
        <div className="px-5 py-3.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-blue-500/20 border border-blue-400/40 flex items-center justify-center text-blue-400">
              <ShieldAlert size={16} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-white text-sm tracking-wide">
                  NSRC 997 Hotline
                </span>
                <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  Gov Joint Ops
                </span>
              </div>
              <span className="text-[11px] text-slate-400 flex items-center gap-1">
                <span>PDRM CCID • BNM • MCMC</span>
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
                <div className="absolute w-36 h-36 rounded-full bg-blue-500/10 animate-ping" />
                <div className="absolute w-28 h-28 rounded-full bg-blue-500/20 animate-pulse" />
                <div className="relative w-20 h-20 rounded-full bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center shadow-xl ring-4 ring-blue-500/30">
                  <ShieldAlert className="w-10 h-10 text-white" />
                </div>
              </div>

              <h3 className="text-2xl font-bold text-white tracking-wide">997</h3>
              <p className="text-sm font-medium text-blue-400 mt-1">
                National Scam Response Centre
              </p>
              <p className="text-xs text-slate-400 mt-0.5 font-mono">
                Pusat Respons Scam Kebangsaan
              </p>

              <div className="mt-6 flex items-center space-x-2 text-xs text-emerald-400 font-semibold bg-emerald-500/10 border border-emerald-500/20 px-3.5 py-1 rounded-full animate-pulse">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                <span>Connecting to NSRC Hotline...</span>
              </div>
            </div>

            {/* Cancel Call Button */}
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

        {/* Stage 2 & 3: Connected Dialogue & Freeze */}
        {(stage === "connected" || stage === "freeze_success") && (
          <div className="flex-1 flex flex-col overflow-hidden px-4 pb-4">
            {/* Context Header Badge */}
            <div className="my-2.5 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5 text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-semibold text-white">Insp. Rozlan</span>
                <span className="text-[10px] text-slate-400">• CCID Anti-Scam Unit</span>
              </div>
              <span className="text-[10px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded">
                Golden Window Active
              </span>
            </div>

            {/* Quick Action Chips (Step-by-Step Guidance) */}
            {stage === "connected" && (
              <div className="mb-2 space-y-1.5">
                {/* Step 1 Quick Chip: Report emergency to Officer */}
                {messages.length <= 1 && (
                  <button
                    onClick={() =>
                      handleSendMessage(
                        "Officer! My mother was scammed into transferring money to a fraudster account just now!"
                      )
                    }
                    disabled={isLoading}
                    className="w-full py-2 px-3 rounded-xl bg-blue-600/20 border border-blue-500/40 text-blue-200 text-xs flex items-center justify-between hover:bg-blue-600/30 transition active:scale-95 cursor-pointer"
                  >
                    <span className="flex items-center gap-1.5 font-medium truncate">
                      <Sparkles size={13} className="text-blue-400 shrink-0" />
                      <span>Report: "My mother was scammed into transferring money!"</span>
                    </span>
                    <span className="text-[10px] font-bold bg-blue-500 text-white px-2 py-0.5 rounded-full shrink-0">
                      Send
                    </span>
                  </button>
                )}

                {/* Step 2 Quick Chip: Submit Transfer Evidence */}
                {messages.length > 1 && evidenceData && (
                  <button
                    onClick={() =>
                      handleSendMessage(
                        `Officer! Here are the transfer details: Recipient ${evidenceData.mule_bank || "CIMB Bank"} account ${evidenceData.mule_account || "7012984123"}, amount transferred ${evidenceData.loss_amount || "RM 4,850.00"}. Please issue the PayNet stop-payment freeze immediately!`
                      )
                    }
                    disabled={isLoading}
                    className="w-full py-2 px-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-200 text-xs flex items-center justify-between gap-2 hover:bg-amber-500/25 transition active:scale-95 cursor-pointer overflow-hidden"
                  >
                    <span className="flex items-center gap-1.5 font-medium min-w-0 flex-1 text-left truncate">
                      <Sparkles size={13} className="text-amber-400 shrink-0" />
                      <span className="truncate">Submit Evidence: {evidenceData.mule_bank} • {evidenceData.mule_account} • {evidenceData.loss_amount}</span>
                    </span>
                    <span className="text-[10px] font-bold bg-amber-500 text-slate-950 px-2.5 py-0.5 rounded-full shrink-0">
                      Submit
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Conversation Messages */}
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
                      {isOfficer ? "Insp. Rozlan (NSRC)" : "You"}
                    </span>
                    <div
                      className={`max-w-[90%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed shadow-sm ${
                        isOfficer
                          ? "bg-slate-800 text-slate-100 border border-slate-700/80 rounded-tl-xs"
                          : "bg-blue-600 text-white rounded-tr-xs"
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                );
              })}

              {isLoading && (
                <div className="flex items-center gap-2 text-xs text-blue-300 italic p-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-blue-400 animate-ping" />
                  <span>Dispatching PayNet inter-bank stop-payment order...</span>
                </div>
              )}
            </div>

            {/* Stage 3: Freeze Confirmed Order Card */}
            {stage === "freeze_success" && freezeResult ? (
              <div className="bg-emerald-950/70 border border-emerald-500/50 rounded-2xl p-3.5 flex flex-col gap-2.5 animate-fade-in shadow-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <span className="text-xs font-bold text-white block">
                        PayNet Inter-Bank Stop-Payment Dispatched
                      </span>
                      <span className="text-[11px] font-mono text-emerald-300">
                        {freezeResult.reference_id || "NSRC-2026-997812"}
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
                    Officer's Directives:
                  </p>
                  <p>{freezeResult.next_action_advice}</p>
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
                  placeholder="Speak to Insp. Rozlan..."
                  className="flex-1 bg-slate-800 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-blue-500 transition"
                />
                <button
                  onClick={() => handleSendMessage()}
                  disabled={!inputText.trim() || isLoading}
                  className="p-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 text-white transition active:scale-95 cursor-pointer"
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
