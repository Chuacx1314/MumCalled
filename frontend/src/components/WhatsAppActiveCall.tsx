import React from "react";
import {
  Lock,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  VideoOff,
  Send,
  MessageSquare,
  ChevronDown,
  RotateCcw,
  UserRound,
} from "lucide-react";
import { audioManager } from "../utils/audioEffects";

interface WhatsAppActiveCallProps {
  onEndCall: (duration: string) => void;
  onOpenChat?: () => void;
}

export const WhatsAppActiveCall: React.FC<WhatsAppActiveCallProps> = ({
  onEndCall,
  onOpenChat,
}) => {
  // Call timer
  const [seconds, setSeconds] = React.useState(0);
  const [isMuted, setIsMuted] = React.useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = React.useState(true);
  const [isSpeaking, setIsSpeaking] = React.useState(false);
  const [inputText, setInputText] = React.useState("");

  // Dialogue transcript history
  const [transcript, setTranscript] = React.useState<
    { sender: "mum" | "user"; text: string; time: string }[]
  >([
    {
      sender: "mum",
      text: "Aiyo child ah! My Maybank account just got transfer RM4,850 out! I just clicked one Pos Laju message, key in my bank, then the money all gone lah! What should I do now?!",
      time: "00:02",
    },
  ]);

  // Start call timer and play Mum's first panicked voice
  React.useEffect(() => {
    const timer = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);

    // Speak Mum's initial line with Web Speech API
    const initialText =
      "Aiyo child ah! My Maybank account just got transfer RM4,850 out! I just clicked one Pos Laju message, key in my bank, then the money all gone lah! What should I do now?!";
    
    // Slight delay so the connection tone finishes
    const speakTimer = setTimeout(() => {
      audioManager.speak(
        initialText,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }, 800);

    return () => {
      clearInterval(timer);
      clearTimeout(speakTimer);
      audioManager.stopSpeaking();
    };
  }, []);

  const formatTimer = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${mins.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const handleEndCall = () => {
    audioManager.playDisconnectTone();
    audioManager.stopSpeaking();
    onEndCall(formatTimer(seconds));
  };

  // Replay Mum's audio
  const handleReplayVoice = (text: string) => {
    audioManager.speak(
      text,
      () => setIsSpeaking(true),
      () => setIsSpeaking(false)
    );
  };

  // Send helper's advice
  const handleSendMessage = (messageToSend?: string) => {
    const content = messageToSend || inputText;
    if (!content.trim()) return;

    const userMessageTime = formatTimer(seconds);
    const updatedHistory = [
      ...transcript,
      { sender: "user" as const, text: content, time: userMessageTime },
    ];
    setTranscript(updatedHistory);
    setInputText("");

    // Simulate Mum's contextual response based on the advice
    setTimeout(() => {
      let reply = "";
      const lower = content.toLowerCase();

      if (lower.includes("tac") || lower.includes("otp") || lower.includes("code")) {
        reply =
          "Yes yes! The website asked for the 6-digit TAC code from my SMS to confirm the RM4.50 fee, so I entered it! Aiyo, is my whole bank compromised?!";
      } else if (lower.includes("kill switch") || lower.includes("freeze") || lower.includes("block")) {
        reply =
          "Kill Switch?! Okay okay, I will open my Maybank MAE app now to activate the Kill Switch and freeze all my cards!";
      } else if (lower.includes("997") || lower.includes("nsrc")) {
        reply =
          "Call 997 right now? Okay, I will call the National Scam Response Centre immediately! They say need to call within 24 hours right?";
      } else {
        reply =
          "I am so scared lah! Wait, someone just messaged me on WhatsApp claiming they are Inspector Wong from Bukit Aman and can recover my money if I pay RM500 fee, should I transfer to him?!";
      }

      setTranscript((prev) => [
        ...prev,
        { sender: "mum" as const, text: reply, time: formatTimer(seconds + 2) },
      ]);

      audioManager.speak(
        reply,
        () => setIsSpeaking(true),
        () => setIsSpeaking(false)
      );
    }, 1200);
  };

  // Preset quick response chips for fast demonstration
  const quickResponses = [
    "Mum, did you enter any TAC or OTP code?!",
    "Open bank app immediately and activate Kill Switch!",
    "Call NSRC 997 now! Do not pay any recovery agent!",
  ];

  return (
    <div className="relative flex h-full w-full flex-col justify-between bg-gradient-to-b from-[#121b22] via-[#101b20] to-[#0a1014] px-4 pt-3 pb-6 text-white select-none">
      {/* Top Navigation & Status */}
      <div className="flex items-center justify-between border-b border-white/5 pb-2">
        <button
          onClick={onOpenChat}
          className="flex items-center space-x-1 text-xs text-gray-400 hover:text-white"
        >
          <ChevronDown className="h-4 w-4" />
          <span className="text-[11px]">Chat</span>
        </button>

        <div className="flex flex-col items-center">
          <div className="flex items-center space-x-1 text-xs font-medium text-gray-300">
            <Lock className="h-2.5 w-2.5 text-[#25D366]" />
            <span>WhatsApp Audio</span>
          </div>
          <span className="font-mono text-xs font-semibold text-[#25D366]">
            {formatTimer(seconds)}
          </span>
        </div>

        <button
          onClick={onOpenChat}
          className="relative flex items-center rounded-full bg-[#25D366]/15 p-1.5 text-[#25D366] hover:bg-[#25D366]/25"
          title="View forwarded scam message"
        >
          <MessageSquare className="h-4 w-4" />
          <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#ea4335] text-[9px] font-bold text-white">
            1
          </span>
        </button>
      </div>

      {/* Center Area: Caller Avatar & Acoustic Sound Waves */}
      <div className="flex flex-col items-center my-auto py-2">
        <div className="relative flex items-center justify-center">
          {/* Animated acoustic soundwave ripples when Mum is speaking */}
          {isSpeaking && (
            <>
              <div className="animate-pulse-ring-1 absolute h-32 w-32 rounded-full border border-[#25D366]/50 bg-[#25D366]/15" />
              <div className="animate-pulse-ring-2 absolute h-44 w-44 rounded-full border border-[#25D366]/30" />
            </>
          )}

          {/* Avatar */}
          <div className="relative z-10 flex h-24 w-24 items-center justify-center rounded-full bg-[#1e293b] p-1 shadow-2xl ring-4 ring-black/40">
            <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-gradient-to-tr from-[#1f4c38] to-[#128C7E]">
              <UserRound className="h-12 w-12 text-white/90" />
            </div>
            {isSpeaking && (
              <div className="absolute -bottom-1 flex items-center space-x-1 rounded-full bg-[#25D366] px-2 py-0.5 text-[9px] font-bold text-black shadow-md">
                <span>Speaking...</span>
              </div>
            )}
          </div>
        </div>

        <h3 className="mt-3 text-lg font-bold text-gray-100">Mum</h3>
        <p className="font-mono text-xs text-gray-400">+60 12-883 4912</p>

        {/* Live Subtitle Transcript Card */}
        <div className="mt-3 max-h-36 w-full overflow-y-auto rounded-2xl border border-white/10 bg-[#1f2c34]/90 p-3 shadow-lg backdrop-blur-md">
          {transcript.slice(-2).map((item, idx) => (
            <div
              key={idx}
              className={`mb-2 flex flex-col ${
                item.sender === "user" ? "items-end text-right" : "items-start text-left"
              }`}
            >
              <div className="flex items-center space-x-1 text-[10px] text-gray-400">
                <span>{item.sender === "user" ? "You (Helper)" : "Mum"}</span>
                <span>• {item.time}</span>
                {item.sender === "mum" && (
                  <button
                    onClick={() => handleReplayVoice(item.text)}
                    className="ml-1 text-gray-400 hover:text-[#25D366]"
                    title="Replay Voice"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
              <p
                className={`mt-0.5 inline-block rounded-xl px-2.5 py-1.5 text-xs leading-relaxed ${
                  item.sender === "user"
                    ? "rounded-tr-xs bg-[#25D366] text-black font-medium"
                    : "rounded-tl-xs bg-[#2a3942] text-gray-100"
                }`}
              >
                {item.text}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Quick Action Suggestion Chips */}
      <div className="mb-2 flex space-x-1.5 overflow-x-auto pb-1 text-[11px] no-scrollbar">
        {quickResponses.map((chip, i) => (
          <button
            key={i}
            onClick={() => handleSendMessage(chip)}
            className="shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-gray-300 transition hover:border-[#25D366]/40 hover:bg-[#25D366]/10 hover:text-white"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Interactive Helper Input Bar */}
      <div className="mb-3 flex items-center space-x-2 rounded-2xl bg-[#1f2c34] p-1.5 ring-1 ring-white/10">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
          placeholder="Speak or type guidance to Mum..."
          className="flex-1 bg-transparent px-3 py-1.5 text-xs text-white placeholder-gray-400 outline-none"
        />
        <button
          onClick={() => handleSendMessage()}
          disabled={!inputText.trim()}
          className="flex h-8 w-8 items-center justify-center rounded-full bg-[#25D366] text-black transition disabled:opacity-40 hover:scale-105 active:scale-95"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>

      {/* WhatsApp In-Call 4-Button Dock */}
      <div className="flex items-center justify-around rounded-3xl bg-[#1f2c34]/95 px-4 py-3 shadow-xl backdrop-blur-md">
        {/* Speaker Toggle */}
        <button
          onClick={() => setIsSpeakerOn(!isSpeakerOn)}
          className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
            isSpeakerOn ? "bg-[#25D366] text-black" : "bg-white/10 text-white hover:bg-white/15"
          }`}
          title="Speaker"
        >
          {isSpeakerOn ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}
        </button>

        {/* Video (Disabled) */}
        <button
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-gray-400 opacity-60"
          title="Video (Unavailable)"
        >
          <VideoOff className="h-5 w-5" />
        </button>

        {/* Mic Mute Toggle */}
        <button
          onClick={() => setIsMuted(!isMuted)}
          className={`flex h-11 w-11 items-center justify-center rounded-full transition ${
            isMuted ? "bg-red-500 text-white" : "bg-white/10 text-white hover:bg-white/15"
          }`}
          title="Mute"
        >
          {isMuted ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        </button>

        {/* End Call Button (Red Circular) */}
        <button
          onClick={handleEndCall}
          className="group flex h-11 w-11 items-center justify-center rounded-full bg-[#ea4335] text-white shadow-lg transition duration-200 hover:scale-105 active:scale-95"
          title="End Call"
        >
          <PhoneOff className="h-5 w-5 transition-transform group-hover:rotate-12" />
        </button>
      </div>
    </div>
  );
};
