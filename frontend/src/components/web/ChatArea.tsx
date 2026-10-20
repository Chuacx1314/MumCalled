import React from "react";
import {
  ArrowLeft,
  Send,
  CornerUpRight,
  ShieldAlert,
  Phone,
  PhoneCall,
  Package,
  Heart,
  Maximize2,
} from "lucide-react";
import {
  WdsPersonFilled,
  WdsVideoCam,
  WdsSearch,
  WdsMoreVert,
  WdsAttach,
  WdsStickerSmiley,
  WdsMic,
  WdsReadCheck,
  WdsLock,
} from "./WhatsAppIcons";

interface ChatMessage {
  id: string;
  sender: "mum" | "user";
  text: string;
  time: string;
}

interface ChatAreaProps {
  onStartCall: () => void;
  onOpenSandbox: () => void;
  isCallActive: boolean;
  isCallRinging: boolean;
  isTyping?: boolean;
  callDuration: string;
  onExpandCallModal: () => void;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  onBackToChats?: () => void;
  language?: string;
  hasForwardedFile?: boolean;
  scamCardData?: {
    title: string;
    subtitle: string;
    message: string;
    target: string;
    type: string;
    newsCitation?: string;
    socialAnomalyZh?: string;
    socialAnomalyEn?: string;
  };
}

export const ChatArea: React.FC<ChatAreaProps> = ({
  onStartCall,
  onOpenSandbox,
  isCallActive,
  isCallRinging,
  isTyping = false,
  callDuration,
  onExpandCallModal,
  messages,
  onSendMessage,
  onBackToChats,
  language: _language = "english",
  hasForwardedFile = false,
  scamCardData,
}) => {
  const [inputText, setInputText] = React.useState("");

  const handleSend = () => {
    if (!inputText.trim()) return;
    onSendMessage(inputText);
    setInputText("");
  };

  return (
    <div className="relative flex flex-1 flex-col h-full bg-[#0b141a] text-[#e9edef] select-none min-w-0 overflow-hidden">
      {/* WhatsApp Chat Doodle Wallpaper Layer (Pinned behind content) */}
      <div
        className="pointer-events-none absolute inset-0 z-0 bg-repeat opacity-[0.06]"
        style={{
          backgroundImage: `url('/whatsapp-chat-bg-dark.png')`,
          backgroundSize: "412.5px 749.25px",
        }}
      />

      {/* Ongoing / Incoming Call Top Banner */}
      {(isCallActive || isCallRinging) && (
        <div
          onClick={onExpandCallModal}
          className="relative z-10 flex cursor-pointer items-center justify-between bg-[#1a4433] px-4 py-2.5 text-xs font-semibold text-emerald-100 shadow-md hover:bg-[#1f4c38] transition border-b border-[#25D366]/30"
        >
          <div className="flex items-center space-x-2.5">
            <span className="flex h-3 w-3 items-center justify-center rounded-full bg-[#25D366] text-black shadow">
              <PhoneCall className="h-2 w-2 animate-pulse" />
            </span>
            <div className="flex items-center space-x-1.5">
              <span>
                {isCallRinging
                  ? "Incoming WhatsApp Audio Call from Mum..."
                  : "Ongoing WhatsApp Audio Call in Progress"}
              </span>
              <span className="font-mono text-emerald-300 font-medium opacity-90">
                • {isCallActive ? callDuration : "Ringing..."}
              </span>
            </div>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              onExpandCallModal();
            }}
            className="flex items-center space-x-1.5 rounded-lg bg-[#25D366] px-2.5 py-1 text-[11px] font-bold text-black shadow hover:bg-[#128C7E] transition cursor-pointer"
          >
            <Maximize2 className="h-3 w-3" />
            <span>Expand Call Window</span>
          </button>
        </div>
      )}

      {/* Official WhatsApp Main Chat Header (64px, #161717) */}
      <div className="relative z-10 flex h-16 items-center justify-between bg-[#161717] px-3 sm:px-4 py-2 border-b border-[#222d34]/60">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          {onBackToChats && (
            <button
              onClick={onBackToChats}
              className="md:hidden text-[#aebac1] hover:text-white p-1"
              title="Back to chats"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          {/* Avatar (40px) */}
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1e293b] text-gray-300 ring-1 ring-white/10 shadow-sm overflow-hidden shrink-0 cursor-pointer">
            <WdsPersonFilled size={24} className="text-gray-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5">
              <h3 className="font-semibold text-[15px] text-[#e9edef] truncate flex items-center space-x-1 cursor-pointer">
                <span>Mum</span>
                <Heart className="h-3.5 w-3.5 fill-[#ea4335] text-[#ea4335] shrink-0 inline ml-1" />
              </h3>
              <span className="text-[11px] text-[#8696a0] font-mono hidden sm:inline">+60 12-883 4912</span>
            </div>
            <p className="text-[12px] leading-tight">
              {isTyping ? (
                <span className="text-[#21c063] font-medium animate-pulse">typing…</span>
              ) : (
                <span className="text-[#25D366]">online</span>
              )}
            </p>
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center space-x-2 text-[#aebac1]">
          {/* WhatsApp Audio Call Button */}
          <button
            onClick={onStartCall}
            className="p-2 rounded-full hover:bg-white/5 hover:text-white transition cursor-pointer"
            title="Voice call"
          >
            <Phone size={20} />
          </button>
          {/* Video Call */}
          <button title="Video call" className="p-2 rounded-full hover:bg-white/5 hover:text-white transition cursor-pointer">
            <WdsVideoCam size={20} />
          </button>
          {/* Search */}
          <button title="Search" className="p-2 rounded-full hover:bg-white/5 hover:text-white transition cursor-pointer">
            <WdsSearch size={20} />
          </button>
          {/* Menu */}
          <button title="Menu" className="p-2 rounded-full hover:bg-white/5 hover:text-white transition cursor-pointer">
            <WdsMoreVert size={20} />
          </button>
        </div>
      </div>

      {/* Chat Messages Body with WhatsApp Doodle Pattern */}
      <div className="relative z-10 flex-1 overflow-y-auto px-4 md:px-8 py-3 space-y-3 bg-transparent">
        {/* Date Divider (Official 7.5px radius) */}
        <div className="flex justify-center">
          <span className="rounded-[7.5px] bg-[#1d1f1f] px-3 py-1 text-[11px] font-medium text-[#8696a0] shadow-sm">
            TODAY
          </span>
        </div>

        {/* End-to-End Encryption Notice Banner (Exact WDS tokens: #1d1f1f bg, #ffd279 amber lock) */}
        <div className="mx-auto max-w-[480px] rounded-[7.5px] bg-[#1d1f1f] px-3.5 py-1.5 text-center text-[11.5px] text-[#ffd279] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] border border-[#ffd279]/20 flex items-center justify-center space-x-2">
          <WdsLock size={12} className="text-[#ffd279] shrink-0" />
          <span className="leading-snug">
            Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them.{" "}
            <span className="underline cursor-pointer">Learn more</span>
          </span>
        </div>

        {/* Pre-Call State: Mum's urgent text prompt before file is forwarded */}
        {!hasForwardedFile && messages.length === 0 && (
          <div className="flex justify-start animate-in fade-in duration-300">
            <div className="max-w-[85%] sm:max-w-[440px] rounded-[0px_7.5px_7.5px_7.5px] bg-[#242626] p-2.5 text-[#fafafa] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)]">
              <p className="text-[14.2px] leading-[19px]">
                Ah boy, are you free? Call me when you see this, urgent!
              </p>
              <div className="mt-1 flex items-center justify-end space-x-1 text-[11px] text-[rgba(255,255,255,0.6)]">
                <span>12:40</span>
              </div>
            </div>
          </div>
        )}

        {/* Forwarded Scam Message Bubble: ONLY shown when Mum forwards the file during call */}
        {hasForwardedFile && scamCardData && (
          <div className="flex justify-start animate-in slide-in-from-bottom-2 fade-in duration-300">
            <div className="max-w-[90%] sm:max-w-[480px] rounded-[0px_7.5px_7.5px_7.5px] bg-[#242626] p-3 text-[#fafafa] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] ring-1 ring-white/5">
              {/* Forwarded Header */}
              <div className="mb-2 flex items-center space-x-1 text-[11px] italic text-[#8696a0]">
                <CornerUpRight className="h-3 w-3" />
                <span>Forwarded</span>
              </div>

              {/* Phishing Preview Card - 100% WhatsApp Native Attachment Card Style */}
              <div
                onClick={onOpenSandbox}
                className="mb-2.5 overflow-hidden rounded-xl bg-[#161717] border border-white/10 hover:border-[#25D366]/40 transition cursor-pointer p-3 flex items-center space-x-3 group"
              >
                <div className="h-11 w-11 rounded-xl bg-[#ea4335]/15 border border-red-500/30 flex items-center justify-center shrink-0 group-hover:scale-105 transition">
                  <Package className="h-6 w-6 text-red-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-gray-100 truncate group-hover:text-emerald-300 transition">
                    {scamCardData?.target || "Undangan_Perkahwinan_MeiLing.apk"}
                  </p>
                  <p className="text-[10px] text-gray-400 font-mono uppercase tracking-wide mt-0.5">
                    4.2 MB • {scamCardData?.type || "APK"}
                  </p>
                </div>
              </div>

              {/* Message Body */}
              <p className="text-[14px] leading-relaxed text-[#fafafa]">
                {scamCardData?.message || (
                  <>
                    Pos Laju: Bungkusan anda (MY883921092) ditahan di hab pemprosesan kerana tunggakan yuran RM3.50. Sila sahkan maklumat peribadi dan bayar segera:{" "}
                    <span className="text-[#53bdeb] underline cursor-pointer break-all">
                      https://poslaju-tracking-my.com/pay
                    </span>
                  </>
                )}
              </p>

              {/* Interactive Sandbox Inspection CTA */}
              <button
                onClick={onOpenSandbox}
                className="mt-3 flex w-full items-center justify-center space-x-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 px-3 py-2 text-xs font-medium text-gray-200 transition active:scale-[0.98] cursor-pointer"
              >
                <ShieldAlert className="h-4 w-4 text-emerald-400" />
                <span>Inspect Attachment in Sandbox</span>
              </button>

              {/* Timestamp */}
              <div className="mt-1.5 flex items-center justify-end space-x-1 text-[11px] text-[rgba(255,255,255,0.6)]">
                <span>12:42</span>
              </div>
            </div>
          </div>
        )}

        {/* Dynamic Conversation Bubbles (Incoming #242626 vs Outgoing #144d37 + Official Read Check) */}
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] sm:max-w-[440px] p-2.5 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] text-[14.2px] leading-[19px] ${
                m.sender === "user"
                  ? "rounded-[7.5px_0px_7.5px_7.5px] bg-[#144d37] text-[#fafafa]"
                  : "rounded-[0px_7.5px_7.5px_7.5px] bg-[#242626] text-[#fafafa]"
              }`}
            >
              <p className="whitespace-pre-wrap">{m.text}</p>
              <div className="mt-1 flex items-center justify-end space-x-1 text-[11px] text-[rgba(255,255,255,0.6)]">
                <span>{m.time}</span>
                {m.sender === "user" && (
                  <span className="text-[#53bdeb] inline-flex items-center">
                    <WdsReadCheck size={16} />
                  </span>
                )}
              </div>
            </div>
          </div>
        ))}

        {/* Real-Time Live In-Chat Typing Bubble when Mum is responding */}
        {isTyping && (
          <div className="flex justify-start animate-fade-in">
            <div className="rounded-[0px_7.5px_7.5px_7.5px] bg-[#242626] px-4 py-2.5 text-[#21c063] font-medium text-[13px] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] flex items-center space-x-2">
              <span className="flex space-x-1 items-center">
                <span className="w-1.5 h-1.5 rounded-full bg-[#21c063] animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[#21c063] animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-1.5 h-1.5 rounded-full bg-[#21c063] animate-bounce" style={{ animationDelay: "300ms" }} />
              </span>
              <span>Mum is typing…</span>
            </div>
          </div>
        )}
      </div>

      {/* Official WhatsApp Chat Compose Footer (64px, #161717) */}
      <div className="relative z-10 flex h-16 items-center space-x-2 bg-[#161717] px-3 sm:px-4 border-t border-[#222d34]/60">
        <button
          className="text-[#8696a0] hover:text-[#e9edef] p-2 rounded-full hover:bg-white/5 transition cursor-pointer"
          title="Emojis, GIFs, Stickers"
        >
          <WdsStickerSmiley size={24} />
        </button>
        <button
          className="text-[#8696a0] hover:text-[#e9edef] p-2 rounded-full hover:bg-white/5 transition cursor-pointer"
          title="Attach"
        >
          <WdsAttach size={24} />
        </button>
        <div className="flex-1">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder="Type a message to advise Mum..."
            className="w-full rounded-full bg-[#2a3942] px-4 py-2 text-[14px] text-[#e9edef] placeholder-[#8696a0] focus:outline-none focus:ring-1 focus:ring-[#25D366]"
          />
        </div>
        {inputText.trim() ? (
          <button
            onClick={handleSend}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-[#25D366] text-black shadow-md hover:bg-[#128C7E] transition shrink-0 cursor-pointer"
            title="Send"
          >
            <Send className="h-4.5 w-4.5 ml-0.5" />
          </button>
        ) : (
          <button
            className="text-[#8696a0] hover:text-[#e9edef] p-2 rounded-full hover:bg-white/5 transition cursor-pointer"
            title="Voice message"
          >
            <WdsMic size={24} />
          </button>
        )}
      </div>
    </div>
  );
};
