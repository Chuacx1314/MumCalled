import React from "react";
import {
  X,
  Phone,
  PhoneCall,
  PhoneForwarded,
  ShieldAlert,
  Smartphone,
  Cpu,
  Award,
  Settings,
  Clock,
  MessageSquare,
  FileText,
  RefreshCw,
  Sparkles,
  CheckCircle2,
} from "lucide-react";

interface DebugModalProps {
  isOpen: boolean;
  onClose: () => void;
  // Call triggers
  onTriggerRinging: () => void;
  onTriggerActiveCall: () => void;
  onTriggerMinimizedCall: () => void;
  onTriggerPhoneDialer: () => void;
  onTriggerNSRCHotline: () => void;
  onTriggerCallbackBanner: () => void;
  // Modals & hubs
  onOpenMissionHub: () => void;
  onOpenSandbox: () => void;
  onOpenDebrief: () => void;
  onOpenSettings: () => void;
  onOpenJudgeTour: () => void;
  // Chat testing
  onToggleTyping: () => void;
  isTyping: boolean;
  onInjectMumMessage: () => void;
  hasForwardedFile?: boolean;
  onToggleForwardedFile?: () => void;
  onResetAll: () => void;
}

export const DebugModal: React.FC<DebugModalProps> = ({
  isOpen,
  onClose,
  onTriggerRinging,
  onTriggerActiveCall,
  onTriggerMinimizedCall,
  onTriggerPhoneDialer,
  onTriggerNSRCHotline,
  onTriggerCallbackBanner,
  onOpenMissionHub,
  onOpenSandbox,
  onOpenDebrief,
  onOpenSettings,
  onOpenJudgeTour,
  onToggleTyping,
  isTyping,
  onInjectMumMessage,
  hasForwardedFile = false,
  onToggleForwardedFile,
  onResetAll,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in select-none">
      <div className="relative w-full max-w-2xl rounded-2xl border border-white/10 bg-[#111b21] text-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#222d34] bg-[#1d272d]">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00a884]/20 text-[#00a884] ring-1 ring-[#00a884]/40">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-white tracking-wide">
                  Developer Debug & Test Center
                </h2>
                <span className="rounded-full bg-[#00a884]/20 border border-[#00a884]/40 px-2 py-0.5 text-[10px] font-semibold text-[#00a884]">
                  Easter Egg Activated
                </span>
              </div>
              <p className="text-xs text-[#8696a0] mt-0.5">
                1-Click Inspection of All Modals, Crisis Flows & Simulation States
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-[#8696a0] hover:text-white transition p-1.5 rounded-lg hover:bg-white/5 cursor-pointer"
            title="Close Debug Modal (Esc)"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Section 1: Voice & Call Interfaces */}
          <div>
            <div className="flex items-center space-x-2 mb-3">
              <Phone className="h-4 w-4 text-[#25D366]" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#00a884]">
                1. Voice & Phone Call Interfaces
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              <button
                onClick={() => {
                  onClose();
                  onTriggerRinging();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-[#25D366]/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-[#25D366]/20 text-[#25D366] group-hover:scale-105 transition">
                  <PhoneCall className="h-4 w-4 animate-bounce" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Incoming Ringing</div>
                  <div className="text-[11px] text-[#8696a0]">1:1 Native WhatsApp Call</div>
                </div>
              </button>

              <button
                onClick={() => {
                  onClose();
                  onTriggerActiveCall();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-[#25D366]/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 group-hover:scale-105 transition">
                  <Phone className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Active Call Window</div>
                  <div className="text-[11px] text-[#8696a0]">Live Multi-Agent Voice</div>
                </div>
              </button>

              <button
                onClick={() => {
                  onClose();
                  onTriggerMinimizedCall();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-[#25D366]/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-cyan-500/20 text-cyan-400 group-hover:scale-105 transition">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Minimized Call Pill</div>
                  <div className="text-[11px] text-[#8696a0]">Floating Overlay Pill</div>
                </div>
              </button>

              <button
                onClick={() => {
                  onClose();
                  onTriggerPhoneDialer();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-amber-500/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400 group-hover:scale-105 transition">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">997 Phone Dialer</div>
                  <div className="text-[11px] text-[#8696a0]">Manual Keypad Entry</div>
                </div>
              </button>

              <button
                onClick={() => {
                  onClose();
                  onTriggerNSRCHotline();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-red-500/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-red-500/20 text-red-400 group-hover:scale-105 transition">
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">NSRC 997 Hotline</div>
                  <div className="text-[11px] text-[#8696a0]">IVR & Stop-Payment Agent</div>
                </div>
              </button>

              <button
                onClick={() => {
                  onClose();
                  onTriggerCallbackBanner();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-emerald-500/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 group-hover:scale-105 transition">
                  <PhoneForwarded className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Mum Callback Banner</div>
                  <div className="text-[11px] text-[#8696a0]">1-Hour Golden Window</div>
                </div>
              </button>
            </div>
          </div>

          {/* Section 2: Forensics, Hub & Educational Modals */}
          <div>
            <div className="flex items-center space-x-2 mb-3">
              <Cpu className="h-4 w-4 text-cyan-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
                2. Analysis, Sandbox & Tactical Modals
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              <button
                onClick={() => {
                  onClose();
                  onOpenMissionHub();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-[#00a884]/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-[#00a884]/20 text-[#00a884] group-hover:scale-105 transition">
                  <Award className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Mission Briefing Hub</div>
                  <div className="text-[11px] text-[#8696a0]">Scenarios & Objectives</div>
                </div>
              </button>

              <button
                onClick={() => {
                  onClose();
                  onOpenSandbox();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-red-400/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-red-500/20 text-red-400 group-hover:scale-105 transition">
                  <Cpu className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">APK Forensics Sandbox</div>
                  <div className="text-[11px] text-[#8696a0]">Decompile, Permissions & KillSwitch</div>
                </div>
              </button>

              <button
                onClick={() => {
                  onClose();
                  onOpenDebrief();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-amber-400/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400 group-hover:scale-105 transition">
                  <Award className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Tactical Debrief</div>
                  <div className="text-[11px] text-[#8696a0]">After-Action Scorecard</div>
                </div>
              </button>

              <button
                onClick={() => {
                  onClose();
                  onOpenSettings();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-blue-400/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-blue-500/20 text-blue-400 group-hover:scale-105 transition">
                  <Settings className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Simulator Settings</div>
                  <div className="text-[11px] text-[#8696a0]">TTS Voices & AI Config</div>
                </div>
              </button>

              <button
                onClick={() => {
                  onClose();
                  onOpenJudgeTour();
                }}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-purple-400/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-purple-500/20 text-purple-400 group-hover:scale-105 transition">
                  <Clock className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">1-Minute Judge Tour</div>
                  <div className="text-[11px] text-[#8696a0]">Guided Architecture Walkthrough</div>
                </div>
              </button>
            </div>
          </div>

          {/* Section 3: Live Chat & Real-time State Testing */}
          <div>
            <div className="flex items-center space-x-2 mb-3">
              <MessageSquare className="h-4 w-4 text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                3. Chat Preview & Real-Time Sync Testing
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <button
                onClick={onToggleTyping}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-[#21c063]/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-[#21c063]/20 text-[#21c063] group-hover:scale-105 transition">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">
                    {isTyping ? "Stop Typing" : "Trigger typing…"}
                  </div>
                  <div className="text-[11px] text-[#8696a0]">
                    Status: {isTyping ? "🟢 Active" : "⚪ Idle"}
                  </div>
                </div>
              </button>

              <button
                onClick={onInjectMumMessage}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-emerald-500/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-emerald-500/20 text-emerald-400 group-hover:scale-105 transition">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Inject Mum Message</div>
                  <div className="text-[11px] text-[#8696a0]">Verify Sidebar Sync</div>
                </div>
              </button>

              <button
                onClick={onToggleForwardedFile}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-[#25D366]/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-emerald-500/20 text-[#25D366] group-hover:scale-105 transition">
                  <FileText className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">
                    {hasForwardedFile ? "Hide Forwarded File" : "Forward File from Mum"}
                  </div>
                  <div className="text-[11px] text-[#8696a0]">
                    Status: {hasForwardedFile ? "🟢 Received" : "⚪ Not Sent"}
                  </div>
                </div>
              </button>

              <button
                onClick={onResetAll}
                className="flex items-center space-x-3 p-3 rounded-xl bg-[#202c33] hover:bg-[#2a3942] border border-white/5 hover:border-red-500/40 transition text-left cursor-pointer group"
              >
                <div className="p-2 rounded-lg bg-red-500/20 text-red-400 group-hover:scale-105 transition">
                  <RefreshCw className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-white">Reset All States</div>
                  <div className="text-[11px] text-[#8696a0]">Clean Default Setup</div>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-[#222d34] bg-[#1d272d] flex items-center justify-between text-xs text-[#8696a0]">
          <span>💡 Tip: Click any modal to immediately launch and test its behavior.</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-[#202c33] hover:bg-[#2a3942] text-white font-medium transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
