import React, { useState, useEffect } from "react";
import { Phone, Delete, X, ShieldAlert, Sparkles } from "lucide-react";
import { audioManager } from "../../utils/audioEffects";

interface PhoneDialerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCallNSRC: () => void;
  isChinese?: boolean;
}

const DIAL_KEYS = [
  { digit: "1", letters: "" },
  { digit: "2", letters: "ABC" },
  { digit: "3", letters: "DEF" },
  { digit: "4", letters: "GHI" },
  { digit: "5", letters: "JKL" },
  { digit: "6", letters: "MNO" },
  { digit: "7", letters: "PQRS" },
  { digit: "8", letters: "TUV" },
  { digit: "9", letters: "WXYZ" },
  { digit: "*", letters: "" },
  { digit: "0", letters: "+" },
  { digit: "#", letters: "" },
];

export const PhoneDialerModal: React.FC<PhoneDialerModalProps> = ({
  isOpen,
  onClose,
  onCallNSRC,
}) => {
  const [dialed, setDialed] = useState("");
  const [hint, setHint] = useState("");

  useEffect(() => {
    if (isOpen) {
      setDialed("");
      setHint("");
    }
  }, [isOpen]);

  // Physical keyboard support
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const allowed = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "#"];
      if (allowed.includes(e.key)) {
        e.preventDefault();
        handlePressDigit(e.key);
      } else if (e.key === "Backspace") {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === "Enter") {
        e.preventDefault();
        handleCall();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, dialed]);

  if (!isOpen) return null;

  const handlePressDigit = (digit: string) => {
    audioManager.playDTMFTone(digit);
    if (dialed.length < 12) {
      const next = dialed + digit;
      setDialed(next);
      if (next === "997") {
        setHint("NSRC Hotline detected! Press green call button");
      } else {
        setHint("");
      }
    }
  };

  const handleBackspace = () => {
    setDialed((prev) => prev.slice(0, -1));
    setHint("");
  };

  const handleQuick997 = () => {
    audioManager.playDTMFTone("9");
    setTimeout(() => audioManager.playDTMFTone("9"), 80);
    setTimeout(() => audioManager.playDTMFTone("7"), 160);
    setDialed("997");
    setHint("Ready! Tap green button to connect NSRC officer");
  };

  const handleCall = () => {
    if (dialed === "997" || dialed.endsWith("997")) {
      onCallNSRC();
    } else {
      setHint("Please dial 997 for National Scam Response Centre");
    }
  };

  const is997 = dialed === "997";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-sm bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden p-6 flex flex-col items-center">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800/60 transition-colors cursor-pointer"
          title="Close"
        >
          <X size={20} />
        </button>

        {/* Top Emergency Advisory */}
        <div className="w-full flex items-center justify-center gap-2 mb-3 bg-red-950/60 border border-red-500/40 px-3 py-2 rounded-xl text-center">
          <ShieldAlert className="w-4 h-4 text-red-400 shrink-0 animate-pulse" />
          <span className="text-xs text-red-200 font-semibold tracking-wide">
            NSRC 997 Rapid Scam Hotline
          </span>
        </div>

        {/* Quick 997 Autofill Button */}
        <button
          onClick={handleQuick997}
          className="mb-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs font-medium hover:bg-emerald-500/25 transition-all shadow-sm active:scale-95 cursor-pointer"
        >
          <Sparkles size={13} className="text-emerald-400" />
          <span>Quick Autofill 997</span>
        </button>

        {/* Number Display Screen */}
        <div className="w-full h-16 flex items-center justify-center relative mb-4 px-4">
          <span
            className={`font-mono text-4xl font-bold tracking-widest transition-all ${
              is997
                ? "text-emerald-400 drop-shadow-[0_0_12px_rgba(52,211,153,0.6)]"
                : "text-slate-100"
            }`}
          >
            {dialed || (
              <span className="text-slate-600 text-3xl font-light">
                Enter number
              </span>
            )}
          </span>
          {dialed && (
            <button
              onClick={handleBackspace}
              className="absolute right-2 p-2 text-slate-400 hover:text-white active:scale-90 transition-transform cursor-pointer"
              title="Backspace"
            >
              <Delete size={22} />
            </button>
          )}
        </div>

        {/* Sub-label / Hint */}
        <div className="h-6 mb-3 flex items-center justify-center">
          {hint ? (
            <span className="text-xs text-amber-300 font-medium animate-pulse text-center px-2">
              {hint}
            </span>
          ) : is997 ? (
            <span className="text-xs text-emerald-400 font-semibold tracking-wide flex items-center gap-1">
              ✓ NSRC Hotline (PDRM CCID / BNM / MCMC)
            </span>
          ) : (
            <span className="text-[11px] text-slate-500">
              Use keypad or physical keyboard
            </span>
          )}
        </div>

        {/* Dialpad Keypad Grid */}
        <div className="grid grid-cols-3 gap-3 w-full max-w-[280px] mb-6">
          {DIAL_KEYS.map((k) => (
            <button
              key={k.digit}
              onClick={() => handlePressDigit(k.digit)}
              className="w-18 h-18 mx-auto flex flex-col items-center justify-center rounded-full bg-slate-800/80 hover:bg-slate-700/80 active:bg-slate-600 border border-slate-700/60 text-slate-100 transition-all active:scale-95 select-none shadow-md cursor-pointer"
              style={{ width: "70px", height: "70px" }}
            >
              <span className="text-2xl font-semibold leading-none">{k.digit}</span>
              {k.letters && (
                <span className="text-[9px] text-slate-400 font-bold tracking-wider mt-0.5">
                  {k.letters}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Call Button */}
        <div className="w-full flex items-center justify-center">
          <button
            onClick={handleCall}
            className={`w-18 h-18 rounded-full flex items-center justify-center transition-all shadow-xl active:scale-90 cursor-pointer ${
              is997
                ? "bg-emerald-500 hover:bg-emerald-400 text-white shadow-emerald-500/30 ring-4 ring-emerald-500/30 animate-pulse"
                : "bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/40"
            }`}
            style={{ width: "70px", height: "70px" }}
            title="Call"
          >
            <Phone size={28} className="fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
};
