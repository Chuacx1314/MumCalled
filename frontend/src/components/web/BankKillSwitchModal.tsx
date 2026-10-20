import React, { useState } from "react";
import {
  ShieldAlert,
  Lock,
  Smartphone,
  Key,
  CreditCard,
  CheckCircle2,
  AlertTriangle,
  X,
  Building2,
} from "lucide-react";

interface BankKillSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: string;
  onLockConfirmed?: () => void;
}

export const BankKillSwitchModal: React.FC<BankKillSwitchModalProps> = ({
  isOpen,
  onClose,
  language: _language = "english",
  onLockConfirmed,
}) => {
  const [selectedBank, setSelectedBank] = useState<"maybank" | "cimb">("maybank");
  const [isLocked, setIsLocked] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleActivateKillSwitch = () => {
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setIsLocked(true);
      if (onLockConfirmed) {
        onLockConfirmed();
      }
    }, 1200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200 select-none">
      <div className="relative w-full max-w-lg rounded-3xl bg-[#12161a] border border-red-500/30 text-white shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div
          className={`p-5 flex items-center justify-between ${
            selectedBank === "maybank"
              ? "bg-gradient-to-r from-yellow-500/20 via-yellow-600/10 to-transparent border-b border-yellow-500/20"
              : "bg-gradient-to-r from-red-600/20 via-red-500/10 to-transparent border-b border-red-500/20"
          }`}
        >
          <div className="flex items-center space-x-3">
            <div
              className={`p-2.5 rounded-2xl ${
                selectedBank === "maybank"
                  ? "bg-yellow-500 text-black font-extrabold"
                  : "bg-red-600 text-white font-extrabold"
              }`}
            >
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-base tracking-wide">
                  {selectedBank === "maybank" ? "Maybank MAE" : "CIMB Clicks"}
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/30">
                  Emergency Kill Switch
                </span>
              </div>
              <p className="text-xs text-gray-400">
                Bank Negara Malaysia (BNM) Mandatory Lockout Protocol
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Bank Selector Pills */}
        <div className="px-6 pt-4 flex space-x-2">
          <button
            onClick={() => {
              setSelectedBank("maybank");
              setIsLocked(false);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition cursor-pointer ${
              selectedBank === "maybank"
                ? "bg-yellow-500 text-black shadow-md"
                : "bg-[#1e262c] text-gray-300 hover:bg-[#28323a]"
            }`}
          >
            <span>Maybank MAE</span>
          </button>
          <button
            onClick={() => {
              setSelectedBank("cimb");
              setIsLocked(false);
            }}
            className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center space-x-2 transition cursor-pointer ${
              selectedBank === "cimb"
                ? "bg-red-600 text-white shadow-md"
                : "bg-[#1e262c] text-gray-300 hover:bg-[#28323a]"
            }`}
          >
            <span>CIMB Clicks</span>
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4">
          {!isLocked ? (
            <>
              {/* Threat Warning Box */}
              <div className="rounded-2xl bg-red-500/10 border border-red-500/30 p-4 space-y-2">
                <div className="flex items-center space-x-2 text-red-400 font-bold text-sm">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  <span>Malware Attempting Unauthorized Banking Access!</span>
                </div>
                <p className="text-xs text-gray-300 leading-relaxed">
                  Activating the Kill Switch instantly severs all outgoing transactions. Even if the trojan hijacked SMS TAC or accessibility services, zero funds can be transferred!
                </p>
              </div>

              {/* What will be disabled */}
              <div className="rounded-2xl bg-[#182026] p-4 border border-white/5 space-y-2.5">
                <p className="text-xs font-bold text-gray-300 tracking-wide uppercase">
                  Instant Containment Directives:
                </p>
                <div className="grid grid-cols-2 gap-2 text-xs text-gray-300">
                  <div className="flex items-center space-x-2 bg-[#12161a] p-2 rounded-xl">
                    <Smartphone className="h-4 w-4 text-amber-400 shrink-0" />
                    <span>Deactivate MAE App</span>
                  </div>
                  <div className="flex items-center space-x-2 bg-[#12161a] p-2 rounded-xl">
                    <Lock className="h-4 w-4 text-red-400 shrink-0" />
                    <span>Freeze All Cards</span>
                  </div>
                  <div className="flex items-center space-x-2 bg-[#12161a] p-2 rounded-xl">
                    <Key className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Block Secure2u / TAC</span>
                  </div>
                  <div className="flex items-center space-x-2 bg-[#12161a] p-2 rounded-xl">
                    <CreditCard className="h-4 w-4 text-blue-400 shrink-0" />
                    <span>Halt DuitNow Transfers</span>
                  </div>
                </div>
              </div>

              {/* Activation Action Button */}
              <button
                onClick={handleActivateKillSwitch}
                disabled={isProcessing}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white font-extrabold text-sm tracking-wide shadow-xl shadow-red-900/40 hover:from-red-500 hover:to-rose-600 transition active:scale-[0.99] flex items-center justify-center space-x-2 border border-red-400/30 cursor-pointer"
              >
                {isProcessing ? (
                  <div className="h-5 w-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <ShieldAlert className="h-5 w-5" />
                    <span>ACTIVATE KILL SWITCH NOW</span>
                  </>
                )}
              </button>
            </>
          ) : (
            /* Locked State Receipt */
            <div className="text-center py-4 space-y-4 animate-in zoom-in-95 duration-200">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 ring-4 ring-emerald-500/30">
                <CheckCircle2 className="h-10 w-10" />
              </div>
              <div className="space-y-1">
                <h4 className="text-xl font-bold text-emerald-300">
                  Kill Switch Successfully Activated!
                </h4>
                <p className="text-xs text-gray-400">
                  Bank account and mobile sessions severed. Trojan malware cannot execute further transfers.
                </p>
              </div>

              {/* Official BNM Reference Card */}
              <div className="rounded-2xl bg-[#162026] p-4 text-left font-mono text-xs text-gray-300 space-y-1.5 border border-emerald-500/30">
                <div className="flex justify-between">
                  <span className="text-gray-400">Lockout Ref:</span>
                  <span className="text-emerald-400 font-bold">KS-MBB-2026-881903</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Status:</span>
                  <span className="text-red-400 font-bold">ALL SESSIONS SEVERED</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Time:</span>
                  <span>{new Date().toLocaleTimeString()}</span>
                </div>
              </div>

              <button
                onClick={onClose}
                className="w-full py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-black font-extrabold text-sm transition cursor-pointer"
              >
                Return to Call
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
