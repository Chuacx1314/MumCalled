import React, { useState, useEffect } from "react";
import { Play, Pause, Mic, CheckCheck } from "lucide-react";
import { audioManager } from "../../utils/audioEffects";

interface WhatsAppVoiceNoteProps {
  senderName?: string;
  durationText?: string;
  spokenText?: string;
  timestamp?: string;
  language?: string;
}

export const WhatsAppVoiceNote: React.FC<WhatsAppVoiceNoteProps> = ({
  senderName = "Aunty Mei Ling",
  durationText = "0:09",
  spokenText = "Kakak ah, please download the invitation apk to see the photos and rsvp! 姐姐啊，记得下载喜帖来看照片和地址，等你回复哦！",
  timestamp = "12:41",
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0); // 0 to 100

  // Real WhatsApp waveform sound visualizer
  const waveformHeights = [
    25, 45, 75, 30, 90, 60, 40, 85, 100, 50, 70, 35, 80, 95, 60, 40, 75, 85, 50, 30,
    65, 90, 45, 30, 70, 85, 100, 60, 40, 25, 55, 80, 45, 30, 60, 75, 40, 20
  ];

  const handleTogglePlay = () => {
    if (isPlaying) {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlaying(false);
      setProgress(0);
    } else {
      setIsPlaying(true);
      setProgress(0);

      // Play the audio
      audioManager.speak(
        spokenText,
        {},
        () => setIsPlaying(true),
        () => {
          setIsPlaying(false);
          setProgress(100);
        }
      );
    }
  };

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isPlaying) {
      interval = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 100) {
            setIsPlaying(false);
            return 100;
          }
          return prev + 2.5;
        });
      }, 200);
    }
    return () => clearInterval(interval);
  }, [isPlaying]);

  return (
    <div className="rounded-2xl rounded-tl-xs bg-[#202c33] p-3 text-white shadow-md ring-1 ring-white/5 max-w-[320px] sm:max-w-[360px]">
      {/* Sender Header */}
      {senderName && (
        <div className="mb-1 flex items-center justify-between text-[11px] text-[#8696a0]">
          <div className="flex items-center space-x-1.5 font-semibold text-emerald-400">
            <Mic className="h-3 w-3" />
            <span>{senderName}</span>
          </div>
        </div>
      )}

      {/* Main WhatsApp Voice Bubble Bar */}
      <div className="flex items-center space-x-3 py-1">
        {/* Play / Pause Circular Button */}
        <button
          onClick={handleTogglePlay}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#25D366] text-black shadow-md hover:bg-[#128C7E] transition active:scale-95 cursor-pointer"
          title={isPlaying ? "Pause" : "Play Voice Note"}
        >
          {isPlaying ? (
            <Pause className="h-4.5 w-4.5 fill-current" />
          ) : (
            <Play className="h-4.5 w-4.5 fill-current ml-0.5" />
          )}
        </button>

        {/* Audio Waveform Bars */}
        <div className="flex-1 flex flex-col justify-center space-y-1">
          <div className="flex items-center space-x-[2px] h-7 px-1">
            {waveformHeights.map((h, i) => {
              const barPercent = (i / waveformHeights.length) * 100;
              const hasPlayed = barPercent <= progress;
              return (
                <div
                  key={i}
                  className={`w-1 rounded-full transition-all duration-150 ${
                    hasPlayed
                      ? "bg-[#25D366]"
                      : "bg-[#8696a0]/40"
                  }`}
                  style={{
                    height: isPlaying ? `${Math.max(18, (h * (progress % 20 + 20)) / 40)}%` : `${h}%`,
                  }}
                />
              );
            })}
          </div>

          {/* Duration & Timestamp with Blue Double Checks */}
          <div className="flex justify-between items-center text-[10px] text-[#8696a0] font-mono px-1">
            <span>{isPlaying ? `${Math.floor((progress / 100) * 9)}s` : durationText}</span>
            <div className="flex items-center space-x-1">
              <span>{timestamp}</span>
              <CheckCheck className="h-3.5 w-3.5 text-[#53bdeb]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
