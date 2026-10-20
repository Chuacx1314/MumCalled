import React from "react";
import { Lock, Phone, PhoneOff, MessageSquare, Volume2, VolumeX, UserRound, Heart } from "lucide-react";
import { audioManager } from "../utils/audioEffects";

interface WhatsAppIncomingCallProps {
  onAccept: () => void;
  onDecline: () => void;
}

export const WhatsAppIncomingCall: React.FC<WhatsAppIncomingCallProps> = ({
  onAccept,
  onDecline,
}) => {
  const [isMuted, setIsMuted] = React.useState(false);

  React.useEffect(() => {
    // Start authentic WhatsApp ringtone loop
    audioManager.startRingtone();

    return () => {
      audioManager.stopRingtone();
    };
  }, []);

  const toggleSound = () => {
    if (isMuted) {
      audioManager.startRingtone();
      setIsMuted(false);
    } else {
      audioManager.stopRingtone();
      setIsMuted(true);
    }
  };

  const handleAccept = () => {
    audioManager.playConnectTone();
    onAccept();
  };

  const handleDecline = () => {
    audioManager.playDisconnectTone();
    onDecline();
  };

  return (
    <div className="relative flex h-full w-full flex-col justify-between bg-gradient-to-b from-[#101b20] via-[#111e24] to-[#0a1014] px-6 pt-4 pb-8 text-white select-none">
      {/* Top Header: Security & WhatsApp Branding */}
      <div className="flex flex-col items-center space-y-1.5 pt-2">
        <div className="flex items-center space-x-1.5 text-xs tracking-wide text-gray-400">
          <Lock className="h-3 w-3 text-[#25D366]" />
          <span>WhatsApp Audio</span>
        </div>
        <p className="text-[11px] text-gray-500">End-to-end encrypted</p>
      </div>

      {/* Center: Mum's Avatar with Ambient Radar Waves */}
      <div className="flex flex-col items-center my-auto">
        <div className="relative flex items-center justify-center">
          {/* Animated radar rings */}
          <div className="animate-pulse-ring-1 absolute h-36 w-36 rounded-full border border-[#25D366]/40 bg-[#25D366]/10" />
          <div className="animate-pulse-ring-2 absolute h-48 w-48 rounded-full border border-[#25D366]/30 bg-[#25D366]/5" />
          <div className="animate-pulse-ring-3 absolute h-60 w-60 rounded-full border border-[#25D366]/15" />

          {/* Avatar Container */}
          <div className="relative z-10 flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-tr from-[#1f4c38] to-[#25D366] p-1 shadow-2xl ring-4 ring-black/40">
            <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#1e293b]">
              <UserRound className="h-14 w-14 text-white/90" />
            </div>
            {/* Heart badge */}
            <div className="absolute right-0 bottom-0 flex h-7 w-7 items-center justify-center rounded-full bg-[#ea4335] text-white shadow-md ring-2 ring-[#121b22]">
              <Heart className="h-4 w-4 fill-white text-white" />
            </div>
          </div>
        </div>

        {/* Contact Info */}
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-gray-100">Mum</h2>
        <p className="mt-1 font-mono text-sm tracking-wider text-gray-400">+60 12-883 4912</p>
        <span className="mt-2 inline-flex items-center rounded-full bg-[#1f2c34] px-3 py-1 text-xs font-medium text-[#25D366] animate-pulse">
          Ringing...
        </span>

        {/* Ringtone Mute toggle button for convenience */}
        <button
          onClick={toggleSound}
          className="mt-4 flex items-center space-x-1.5 rounded-full bg-white/5 px-3 py-1 text-[11px] text-gray-400 backdrop-blur-sm transition hover:bg-white/10"
        >
          {isMuted ? <VolumeX className="h-3 w-3 text-red-400" /> : <Volume2 className="h-3 w-3 text-[#25D366]" />}
          <span>{isMuted ? "Ringtone Muted" : "Ringtone Playing"}</span>
        </button>
      </div>

      {/* Bottom Action Dock */}
      <div className="flex flex-col space-y-6">
        {/* Secondary options (Message / Remind) */}
        <div className="flex items-center justify-around px-8 text-xs text-gray-400">
          <button
            onClick={handleDecline}
            className="flex flex-col items-center space-y-1 transition hover:text-white"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5">
              <MessageSquare className="h-4 w-4" />
            </div>
            <span className="text-[11px]">Message</span>
          </button>

          <button
            onClick={toggleSound}
            className="flex flex-col items-center space-y-1 transition hover:text-white"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5">
              {isMuted ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </div>
            <span className="text-[11px]">Mute</span>
          </button>
        </div>

        {/* Primary Call Action Buttons: Decline & Accept */}
        <div className="flex items-center justify-around px-6">
          {/* Decline Button */}
          <div className="flex flex-col items-center space-y-1.5">
            <button
              onClick={handleDecline}
              aria-label="Decline call"
              className="group flex h-16 w-16 items-center justify-center rounded-full bg-[#ea4335] text-white shadow-lg transition duration-200 hover:scale-105 active:scale-95"
            >
              <PhoneOff className="h-7 w-7 transition-transform group-hover:rotate-12" />
            </button>
            <span className="text-xs font-medium text-gray-300">Decline</span>
          </div>

          {/* Accept Button */}
          <div className="flex flex-col items-center space-y-1.5">
            <button
              onClick={handleAccept}
              aria-label="Accept call"
              className="group relative flex h-16 w-16 items-center justify-center rounded-full bg-[#25D366] text-white shadow-[0_0_30px_rgba(37,211,102,0.4)] transition duration-200 hover:scale-105 active:scale-95"
            >
              {/* Outer glowing pulsing ring */}
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#25D366] opacity-35" />
              <Phone className="relative z-10 h-7 w-7 transition-transform group-hover:scale-110" />
            </button>
            <span className="text-xs font-semibold text-[#25D366]">Accept</span>
          </div>
        </div>
      </div>
    </div>
  );
};
