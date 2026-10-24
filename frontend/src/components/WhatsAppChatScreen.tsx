import React from "react";
import {
  ArrowLeft,
  Phone,
  Video,
  MoreVertical,
  CheckCheck,
  CornerUpRight,
  UserRound,
  Lock,
  Package,
} from "lucide-react";

interface WhatsAppChatScreenProps {
  onBackToCall: () => void;
  callDurationText?: string;
}

export const WhatsAppChatScreen: React.FC<WhatsAppChatScreenProps> = ({
  onBackToCall,
  callDurationText = "00:24",
}) => {
  return (
    <div className="relative flex h-full w-full flex-col bg-[#0b141a] text-white select-none">
      {/* Ongoing Call Top Banner (Tap to return) */}
      <div
        onClick={onBackToCall}
        className="flex cursor-pointer items-center justify-between bg-[#1f4c38] px-4 py-1.5 text-xs font-medium text-emerald-200 transition hover:bg-[#1f4c38]/90"
      >
        <div className="flex items-center space-x-2">
          <span className="flex h-2 w-2 rounded-full bg-[#25D366] animate-pulse" />
          <span>Tap to return to call</span>
        </div>
        <span className="font-mono">{callDurationText}</span>
      </div>

      {/* WhatsApp Chat Header */}
      <div className="flex items-center justify-between bg-[#1f2c34] px-3 py-2.5 shadow-md">
        <div className="flex items-center space-x-2">
          <button
            onClick={onBackToCall}
            className="flex items-center text-gray-300 hover:text-white"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="relative h-9 w-9 overflow-hidden rounded-full bg-[#2a3942]">
            <div className="flex h-full w-full items-center justify-center bg-gradient-to-tr from-[#1f4c38] to-[#128C7E] text-base">
              <UserRound className="h-5 w-5 text-white/90" />
            </div>
          </div>
          <div>
            <h4 className="text-sm font-semibold leading-tight text-gray-100">Mum</h4>
            <p className="text-[11px] text-[#25D366]">online</p>
          </div>
        </div>

        <div className="flex items-center space-x-4 text-gray-300 pr-1">
          <Video className="h-5 w-5 opacity-60" />
          <button onClick={onBackToCall}>
            <Phone className="h-4 w-4 text-[#25D366]" />
          </button>
          <MoreVertical className="h-4 w-4" />
        </div>
      </div>

      {/* Chat Messages Body with WhatsApp Doodle Wallpaper */}
      <div className="relative flex-1 overflow-y-auto px-3 py-3 space-y-3 bg-[#0b141a]">
        <div
          className="pointer-events-none absolute inset-0 z-0 bg-repeat opacity-[0.06]"
          style={{
            backgroundImage: `url('/whatsapp-chat-bg-dark.png')`,
            backgroundSize: "360px auto",
          }}
        />
        <div className="relative z-10 space-y-3">
        {/* Date Divider Pill */}
        <div className="flex justify-center">
          <span className="rounded-md bg-[#182229] px-3 py-1 text-[10px] font-semibold text-gray-400 shadow-sm">
            TODAY
          </span>
        </div>

        {/* Security Notice */}
        <div className="rounded-lg bg-[#182229]/90 p-2 text-center text-[10px] text-amber-200/80 shadow-sm flex items-center justify-center space-x-1.5">
          <Lock className="h-3 w-3 inline text-amber-200/80 shrink-0" />
          <span>Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.</span>
        </div>

        {/* Mum's Forwarded Scam Message Card */}
        <div className="flex justify-start">
          <div className="max-w-[85%] rounded-2xl rounded-tl-xs bg-[#202c33] p-3 text-white shadow-md ring-1 ring-white/5">
            {/* Forwarded Header */}
            <div className="mb-1 flex items-center space-x-1 text-[10px] italic text-gray-400">
              <CornerUpRight className="h-3 w-3" />
              <span>Forwarded</span>
            </div>

            {/* Phishing Link Preview Card */}
            <div className="mb-2 overflow-hidden rounded-xl bg-[#111b21] border border-white/10">
              <div className="bg-[#ea4335]/20 p-2 flex items-center space-x-2 border-b border-white/5">
                <Package className="h-4 w-4 text-red-300 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-red-300">Pos Laju Redelivery Notice</p>
                  <p className="text-[10px] text-gray-400">poslaju-tracking-my.com</p>
                </div>
              </div>
              <div className="p-2.5 text-[11px] text-gray-300">
                Tracking No: <strong>MY883921092</strong>
                <br />
                Fee outstanding: <strong>RM 4.50</strong>
              </div>
            </div>

            {/* Message Text */}
            <p className="text-xs leading-relaxed text-gray-200">
              Pos Laju: Bungkusan anda ditahan di hab pemprosesan kerana tunggakan duti pengangkutan RM4.50. Sila buat pengesahan dan bayaran segera di{" "}
              <span className="text-[#53bdeb] underline cursor-pointer">
                https://poslaju-tracking-my.com/redelivery-fpx
              </span>
            </p>

            {/* Timestamp & Ticks */}
            <div className="mt-1 flex items-center justify-end space-x-1 text-[10px] text-gray-400">
              <span>12:42</span>
              <CheckCheck className="h-3.5 w-3.5 text-[#53bdeb]" />
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};
