import React from "react";
import { stripAudioTags } from "../../utils/audioTags";
import type { ForwardTarget } from "../../utils/forwardTarget";
import {
  ArrowLeft,
  Send,
  CornerUpRight,
  Phone,
  PhoneCall,
  Package,
  Link2,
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

export interface ChatMessage {
  id: string;
  sender: "mum" | "user";
  text: string;
  time: string;
  forward?: ForwardTarget[];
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
  onCheckForward?: (target: ForwardTarget) => void;
  onBackToChats?: () => void;
  language?: string;
  hasForwardedFile?: boolean;
  isTakeoverActive?: boolean;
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

function getForwardedArtifactMeta(scamCardData?: ChatAreaProps["scamCardData"]): {
  isUrl: boolean;
  subtitle: string;
  uppercase: boolean;
} {
  const rawType = (scamCardData?.type || "").trim().toLowerCase();
  const target = (scamCardData?.target || "").trim();
  const looksLikeUrl = /^https?:\/\//i.test(target);
  const isUrl = rawType === "url" || rawType === "link" || (rawType !== "apk" && looksLikeUrl);

  if (isUrl) {
    let host = "";
    if (target) {
      try {
        const withScheme = /^https?:\/\//i.test(target) ? target : `https://${target}`;
        host = new URL(withScheme).hostname;
      } catch {
        host = "";
      }
    }
    return {
      isUrl: true,
      subtitle: host ? `${host} • Web link` : "Web link",
      uppercase: false,
    };
  }

  if (rawType === "email") {
    const domain = target.includes("@") ? target.split("@")[1] : "";
    return {
      isUrl: false,
      subtitle: domain ? `${domain} • Email` : "Email",
      uppercase: false,
    };
  }

  if (rawType === "sms") {
    return {
      isUrl: false,
      subtitle: "SMS message",
      uppercase: false,
    };
  }

  if (rawType === "zip_vbs" || rawType === "zip") {
    return {
      isUrl: false,
      subtitle: "ZIP archive",
      uppercase: false,
    };
  }

  if (rawType === "pdf") {
    return {
      isUrl: false,
      subtitle: "PDF document",
      uppercase: false,
    };
  }

  return {
    isUrl: false,
    subtitle: `4.2 MB • ${scamCardData?.type || "APK"}`,
    uppercase: true,
  };
}

export const ChatArea: React.FC<ChatAreaProps> = ({
  onStartCall,
  onOpenSandbox,
  isCallActive,
  isCallRinging,
  isTyping = false,
  onExpandCallModal,
  messages,
  onSendMessage,
  onCheckForward,
  onBackToChats,
  language: _language = "english",
  hasForwardedFile = false,
  isTakeoverActive = false,
  scamCardData,
}) => {
  const [inputText, setInputText] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleSend = () => {
    if (!inputText.trim()) return;
    onSendMessage(inputText);
    setInputText("");
    setTimeout(() => {
      inputRef.current?.focus();
    }, 50);
  };

  return (
    <div className="relative flex flex-1 flex-col h-full bg-[#0b141a] text-[#e9edef] min-w-0 overflow-hidden">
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
        <button
          type="button"
          onClick={onExpandCallModal}
          title="Expand call window"
          className="relative z-10 flex w-full cursor-pointer items-center justify-between bg-[#1a4433] px-4 py-2.5 text-left text-xs font-semibold text-emerald-100 shadow-md hover:bg-[#1f4c38] transition border-b border-[#25D366]/30 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#25D366]"
        >
          <span className="flex items-center space-x-2.5">
            <span className="flex h-3 w-3 items-center justify-center rounded-full bg-[#25D366] text-black shadow">
              <PhoneCall className="h-2 w-2" />
            </span>
            <span className="flex items-center space-x-1.5">
              <span>
                {isCallRinging
                  ? "Incoming WhatsApp Audio Call from Mum..."
                  : "Ongoing WhatsApp Audio Call"}
              </span>
              {!isCallActive && (
                <span className="font-mono text-emerald-300 font-medium opacity-90">• Ringing...</span>
              )}
            </span>
          </span>
          <Maximize2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        </button>
      )}

      {/* Official WhatsApp Main Chat Header (64px, #161717) */}
      <div className="relative z-10 flex h-16 items-center justify-between bg-[#161717] px-3 sm:px-4 py-2 border-b border-[#222d34]/60">
        <div className="flex items-center space-x-2 sm:space-x-3 min-w-0">
          {onBackToChats && (
            <button
              onClick={onBackToChats}
              className="md:hidden flex h-11 w-11 items-center justify-center rounded-full text-[#aebac1] hover:bg-white/5 hover:text-white transition"
              title="Back to chats"
              aria-label="Back to chats"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          {/* Avatar (40px) */}
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1e293b] text-gray-300 ring-1 ring-white/10 shadow-sm overflow-hidden shrink-0">
            <WdsPersonFilled size={24} className="text-gray-300" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center space-x-1.5">
              <h3 className="font-semibold text-[15px] text-[#e9edef] truncate flex items-center space-x-1">
                <span>Mum</span>
                <Heart className="h-3.5 w-3.5 fill-[#8696a0] text-[#8696a0] shrink-0 inline ml-1" />
              </h3>
              <span className="text-[11px] text-[#8696a0] font-mono hidden sm:inline">+60 12-883 4912</span>
            </div>
            <p className="text-[12px] leading-tight">
              {isTyping ? (
                <span className="text-[#8cc7ad] font-medium">typing…</span>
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
            aria-label="Voice call"
          >
            <Phone size={20} />
          </button>
          {/* Video Call */}
          <button
            disabled
            title="Not available"
            aria-label="Video call"
            className="p-2 rounded-full text-[#8696a0]/50 cursor-default"
          >
            <WdsVideoCam size={20} />
          </button>
          {/* Search */}
          <button
            disabled
            title="Not available"
            aria-label="Search in chat"
            className="p-2 rounded-full text-[#8696a0]/50 cursor-default"
          >
            <WdsSearch size={20} />
          </button>
          {/* Menu */}
          <button
            disabled
            title="Not available"
            aria-label="Menu"
            className="p-2 rounded-full text-[#8696a0]/50 cursor-default"
          >
            <WdsMoreVert size={20} />
          </button>
        </div>
      </div>

      {/* Chat Messages Body with WhatsApp Doodle Pattern */}
      <div className={`relative z-10 flex-1 overflow-y-auto px-4 md:px-8 py-3 space-y-3 bg-transparent ${isTakeoverActive ? "pb-28" : ""}`}>
        {/* Date Divider (Official 7.5px radius) */}
        <div className="flex justify-center">
          <span className="rounded-[7.5px] bg-[#1d1f1f] px-3 py-1 text-[11px] font-medium text-[#8696a0] shadow-sm">
            Today
          </span>
        </div>

        {/* End-to-End Encryption Notice Banner (Exact WDS tokens: #1d1f1f bg, #ffd279 amber lock) */}
        <div className="mx-auto max-w-[480px] rounded-[7.5px] bg-[#1d1f1f] px-3.5 py-1.5 text-center text-[11.5px] text-[#ffd279] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] border border-[#ffd279]/20 flex items-center justify-center space-x-2">
          <WdsLock size={12} className="text-[#ffd279] shrink-0" />
          <span className="leading-snug">
            Messages and calls are end-to-end encrypted. Only people in this chat can read, listen to, or share them.{" "}
            <span>Learn more</span>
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
            <div className="max-w-[90%] sm:max-w-[480px] rounded-[0px_7.5px_7.5px_7.5px] bg-[#242626] p-2.5 text-[#fafafa] shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] ring-1 ring-white/5">
              {/* Forwarded Header */}
              <div className="mb-2 flex items-center space-x-1 text-[11px] italic text-[#8696a0]">
                <CornerUpRight className="h-3 w-3" />
                <span>Forwarded</span>
              </div>

              {/* Phishing Preview Card - 100% WhatsApp Native Attachment Card Style */}
              {(() => {
                const artifactMeta = getForwardedArtifactMeta(scamCardData);
                return (
                  <button
                    type="button"
                    onClick={onOpenSandbox}
                    className="mb-2.5 flex w-full items-center space-x-3 overflow-hidden rounded-xl bg-[#161717] border border-white/10 hover:border-[#25D366]/40 transition cursor-pointer p-3 text-left group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#25D366]"
                  >
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#ea4335]/15 border border-red-500/30 shrink-0 group-hover:scale-105 transition">
                      {artifactMeta.isUrl ? (
                        <Link2 className="h-6 w-6 text-red-400" />
                      ) : (
                        <Package className="h-6 w-6 text-red-400" />
                      )}
                    </span>
                    <span className="block min-w-0 flex-1">
                      <span className="block text-xs font-semibold text-gray-100 truncate group-hover:text-emerald-300 transition">
                        {scamCardData?.target || "Wedding_Invitation_MeiLing.apk"}
                      </span>
                      <span
                        className={`block text-[10px] text-gray-400 font-mono tracking-wide mt-0.5 ${
                          artifactMeta.uppercase ? "uppercase" : ""
                        }`}
                      >
                        {artifactMeta.subtitle}
                      </span>
                    </span>
                  </button>
                );
              })()}

              {/* Message Body */}
              <p className="text-[14px] leading-relaxed text-[#fafafa]">
                {scamCardData?.message || (
                  <>
                    Pos Laju: Your parcel (MY883921092) is held at the processing hub due to outstanding custom fee RM3.50. Please verify details and pay immediately:{" "}
                    <span className="break-all">
                      https://poslaju-tracking-my.com/pay
                    </span>
                  </>
                )}
              </p>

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
              <p className="whitespace-pre-wrap">{m.sender === "mum" ? stripAudioTags(m.text) : m.text}</p>
              {m.forward && m.forward.length > 0 && (
                <div className="mt-2.5 pt-2 border-t border-white/10 flex flex-wrap gap-2">
                  {m.forward.map((target, idx) => (
                    <button
                      key={`${target.tool}-${target.query}-${idx}`}
                      type="button"
                      onClick={() => onCheckForward?.(target)}
                      className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 py-1.5 px-3 rounded bg-[#1f2c34] hover:bg-[#2a3942] active:bg-[#182229] text-[#00a884] hover:text-[#25d366] text-xs font-semibold tracking-wide transition border border-[#00a884]/30 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#25d366]"
                    >
                      {target.tool === "semak_mule"
                        ? "Check number"
                        : target.tool === "domain_lookup"
                        ? "Check link"
                        : "Check file"}
                    </button>
                  ))}
                </div>
              )}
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
            <div className="rounded-[0px_7.5px_7.5px_7.5px] bg-[#242626] px-4 py-3 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] flex items-center">
              <span className="flex space-x-1 items-center">
                <span className="w-1.5 h-1.5 rounded-full bg-[#8cc7ad]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#8cc7ad]" />
                <span className="w-1.5 h-1.5 rounded-full bg-[#8cc7ad]" />
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Official WhatsApp Chat Compose Footer (64px, #161717) */}
      <div className="relative z-10 flex h-16 items-center space-x-2 bg-[#161717] px-3 sm:px-4 border-t border-[#222d34]/60">
        {/* Emoji and attach have no handler yet: disabled, same as the header */}
        <button
          disabled
          title="Not available"
          aria-label="Emojis"
          className="flex h-11 w-11 items-center justify-center rounded-full text-[#8696a0]/50 cursor-default"
        >
          <WdsStickerSmiley size={24} />
        </button>
        <button
          disabled
          title="Not available"
          aria-label="Attach"
          className="flex h-11 w-11 items-center justify-center rounded-full text-[#8696a0]/50 cursor-default"
        >
          <WdsAttach size={24} />
        </button>
        <div className="flex-1">
          <input
            ref={inputRef}
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Message Mum"
            aria-label="Message Mum"
            className="w-full rounded-full bg-[#2a3942] px-4 py-2 text-[14px] text-[#e9edef] placeholder-[#8696a0] focus:outline-none focus:ring-1 focus:ring-[#00a884]"
          />
        </div>
        {inputText.trim() ? (
          <button
            onClick={handleSend}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-[#00a884] text-black hover:bg-[#008f72] transition shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#00a884]"
            title="Send"
          >
            <Send className="h-4.5 w-4.5 ml-0.5" />
          </button>
        ) : (
          <button
            disabled
            title="Not available"
            aria-label="Voice message"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#8696a0]/50 cursor-default"
          >
            <WdsMic size={24} />
          </button>
        )}
      </div>
    </div>
  );
};
