import React, { useState, useEffect } from "react";
import { Phone, Delete, X, PhoneCall } from "lucide-react";
import { audioManager } from "../../utils/audioEffects";
import { globalEventLogger } from "../../services/eventLogger";

interface PhoneDialerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCallNSRC: () => void;
  onCallBank?: (bankNumber: string) => void;
  bankNumber?: string;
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

// Recognized bank fraud hotlines in Malaysia (e.g. Maybank 03-58914744, CIMB 03-62047788)
const KNOWN_BANK_NUMBERS = [
  "0358914744", // Maybank Fraud Hotline
  "0362047788", // CIMB Fraud Hotline
  "0321788888", // AmBank
  "0321708000", // Public Bank
  "0376268899", // Hong Leong Bank
  "0392068118", // RHB Bank
];

export const PhoneDialerModal: React.FC<PhoneDialerModalProps> = ({
  isOpen,
  onClose,
  onCallNSRC,
  onCallBank,
  bankNumber,
}) => {
  const [dialed, setDialed] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (isOpen) {
      setDialed("");
      setErrorMessage("");
    }
  }, [isOpen]);

  const handlePressDigit = (digit: string) => {
    audioManager.playDTMFTone(digit);
    setErrorMessage("");
    if (dialed.length < 15) {
      setDialed((prev) => prev + digit);
    }
  };

  const handleBackspace = () => {
    setDialed((prev) => prev.slice(0, -1));
    setErrorMessage("");
  };

  const handleCall = () => {
    const rawNumber = dialed.trim();
    const cleanNumber = rawNumber.replace(/[\s-]/g, "");

    if (!cleanNumber) {
      setErrorMessage("Please enter a phone number");
      return;
    }

    // 1. 997 connects to the officer (NSRC)
    if (cleanNumber === "997") {
      setErrorMessage("");
      globalEventLogger.recordDial("997", "nsrc");
      onCallNSRC();
      return;
    }

    // 2. Scenario Bank or Known Bank Hotline
    const normalizedTargetBank = bankNumber ? bankNumber.replace(/[\s-]/g, "") : null;
    const isBank = (normalizedTargetBank && cleanNumber === normalizedTargetBank) ||
                   KNOWN_BANK_NUMBERS.includes(cleanNumber);

    if (isBank) {
      setErrorMessage("");
      globalEventLogger.recordDial(cleanNumber, "bank");
      if (onCallBank) {
        onCallBank(cleanNumber);
      } else {
        setErrorMessage("Connecting to Bank Fraud Hotline...");
      }
      return;
    }

    // 3. Other numbers give a not-in-service message
    globalEventLogger.recordDial(cleanNumber, "other");
    audioManager.playDisconnectTone();
    setErrorMessage("The number you have dialed is not in service.");
  };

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
  }, [isOpen, dialed, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-sm bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden p-6 flex flex-col items-center">
        {/* Close Button / Return */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white rounded-full hover:bg-slate-800/60 transition-colors cursor-pointer"
          title="Close dialer"
          aria-label="Close dialer"
        >
          <X size={20} />
        </button>

        {/* Header Bar */}
        <div className="w-full flex items-center justify-center gap-2 mb-4 px-3 py-1.5 text-center">
          <PhoneCall className="w-4 h-4 text-slate-400 shrink-0" />
          <span className="text-xs text-slate-300 font-semibold tracking-wide">
            Phone Keypad
          </span>
        </div>

        {/* Number Display Screen */}
        <div className="w-full h-16 flex items-center justify-center relative mb-2 px-4">
          <span className="font-mono text-3xl font-bold tracking-widest text-slate-100 truncate">
            {dialed || (
              <span className="text-slate-600 text-2xl font-light">
                Enter number
              </span>
            )}
          </span>
          {dialed && (
            <button
              onClick={handleBackspace}
              className="absolute right-2 p-2 text-slate-400 hover:text-white active:scale-90 transition-transform cursor-pointer"
              title="Backspace"
              aria-label="Backspace"
            >
              <Delete size={22} />
            </button>
          )}
        </div>

        {/* Message / Not-in-service status */}
        <div className="h-6 mb-3 flex items-center justify-center text-center">
          {errorMessage ? (
            <span className="text-xs text-red-400 font-medium px-2 animate-fade-in">
              {errorMessage}
            </span>
          ) : (
            <span className="text-[11px] text-slate-500">
              Use keypad or keyboard to dial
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
              aria-label={`Digit ${k.digit}`}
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
            className="w-18 h-18 rounded-full flex items-center justify-center bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-900/40 shadow-xl active:scale-90 cursor-pointer transition-all"
            style={{ width: "70px", height: "70px" }}
            title="Call"
            aria-label="Call"
          >
            <Phone size={28} className="fill-current" />
          </button>
        </div>
      </div>
    </div>
  );
};
