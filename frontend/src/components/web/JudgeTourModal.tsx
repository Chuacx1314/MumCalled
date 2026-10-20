import React, { useState } from "react";
import {
  Sparkles,
  PhoneCall,
  Microscope,
  Award,
  AlertTriangle,
  Play,
  ArrowRight,
  ArrowLeft,
  X,
} from "lucide-react";

interface JudgeTourModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTriggerStep: (stepIndex: number) => void;
  language?: string;
}

export const JudgeTourModal: React.FC<JudgeTourModalProps> = ({
  isOpen,
  onClose,
  onTriggerStep,
  language: _language = "english",
}) => {
  const [currentStep, setCurrentStep] = useState(0);

  if (!isOpen) return null;

  const tourSteps = [
    {
      title: "Step 1: Inspect WhatsApp Phishing Payload & Social Engineering",
      desc: "Pixel-perfect WhatsApp Web UI. Showcases suspicious APK payload card, forwarded chat context, and one-click forensic analysis in the sandbox.",
      icon: <PhoneCall className="h-6 w-6 text-emerald-400" />,
      actionText: "Focus on WhatsApp Chat",
      action: () => onTriggerStep(0),
    },
    {
      title: "Step 2: Answer Mum's Panicked Call & Live Voice Dialog",
      desc: "Authentic desktop call window. Mum features panic emotional state machine, hands-free microphone STT, and dual-engine TTS.",
      icon: <Sparkles className="h-6 w-6 text-yellow-400" />,
      actionText: "Answer Mum's Call",
      action: () => onTriggerStep(1),
    },
    {
      title: "Step 3: Sandbox Forensics & Malware Decompilation",
      desc: "Automated reverse engineering reveals dangerous permissions (reading SMS TAC, hijacking accessibility) and offshore C2 malware servers.",
      icon: <Microscope className="h-6 w-6 text-cyan-400" />,
      actionText: "Open Forensics Sandbox",
      action: () => onTriggerStep(2),
    },
    {
      title: "Step 4: Crisis Escalation & Actionable Containment Tools",
      desc: "Negligent advice triggers instant phone takeover and -RM 3,800 financial loss! Activates NSRC 997 countdown, Maybank Kill Switch, and interbank stop-payment.",
      icon: <AlertTriangle className="h-6 w-6 text-red-400" />,
      actionText: "Experience Crisis Escalation",
      action: () => onTriggerStep(3),
    },
    {
      title: "Step 5: Official Defense Accreditation Certificate",
      desc: "5 National Cyber Defense Standards quantitative evaluation. Generates official NACSA & NSRC 997 / CCID accredited printable certificate.",
      icon: <Award className="h-6 w-6 text-amber-400" />,
      actionText: "View Defense Certificate",
      action: () => onTriggerStep(4),
    },
  ];

  const handleNext = () => {
    if (currentStep < tourSteps.length - 1) {
      const next = currentStep + 1;
      setCurrentStep(next);
      tourSteps[next].action();
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      const prev = currentStep - 1;
      setCurrentStep(prev);
      tourSteps[prev].action();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-xl rounded-3xl bg-[#0f171d] border border-amber-500/40 text-white shadow-2xl overflow-hidden">
        {/* Top Header */}
        <div className="p-5 bg-gradient-to-r from-amber-600/25 via-yellow-600/10 to-transparent border-b border-amber-500/25 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="p-2.5 rounded-2xl bg-amber-500 text-black font-extrabold shadow-lg shadow-amber-900/40">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-bold text-base text-amber-300">
                  UTAR HackAi Judge Quick Tour
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  1-Min Demo
                </span>
              </div>
              <p className="text-xs text-gray-400">
                End-to-end demonstration of Autonomous AI Agents & Defense Framework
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

        {/* Step Progress Indicators */}
        <div className="px-6 pt-4 flex space-x-2">
          {tourSteps.map((s, idx) => (
            <div
              key={idx}
              onClick={() => {
                setCurrentStep(idx);
                s.action();
              }}
              className={`flex-1 h-1.5 rounded-full cursor-pointer transition-all duration-300 ${
                idx === currentStep
                  ? "bg-amber-400 ring-2 ring-amber-400/30"
                  : idx < currentStep
                  ? "bg-emerald-500"
                  : "bg-white/10"
              }`}
            />
          ))}
        </div>

        {/* Step Content */}
        <div className="p-6 space-y-5">
          <div className="flex items-start space-x-4">
            <div className="p-3 rounded-2xl bg-white/5 border border-white/10 shrink-0">
              {tourSteps[currentStep].icon}
            </div>
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold tracking-wider text-amber-400 uppercase">
                Step {currentStep + 1} of 5
              </span>
              <h4 className="text-lg font-bold text-white">
                {tourSteps[currentStep].title}
              </h4>
              <p className="text-xs text-gray-300 leading-relaxed">
                {tourSteps[currentStep].desc}
              </p>
            </div>
          </div>

          {/* Quick Action Button for this step */}
          <button
            onClick={() => {
              tourSteps[currentStep].action();
            }}
            className="w-full py-3 px-4 rounded-2xl bg-[#1a252f] hover:bg-[#22313e] border border-amber-500/30 text-amber-300 font-bold text-xs flex items-center justify-center space-x-2 transition cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            <span>{tourSteps[currentStep].actionText}</span>
          </button>

          {/* Navigation Controls */}
          <div className="pt-2 flex items-center justify-between border-t border-white/5">
            <button
              onClick={handlePrev}
              disabled={currentStep === 0}
              className={`flex items-center space-x-1.5 px-3 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                currentStep === 0
                  ? "opacity-30 cursor-not-allowed text-gray-500"
                  : "text-gray-300 hover:text-white hover:bg-white/5"
              }`}
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Previous</span>
            </button>

            <button
              onClick={handleNext}
              className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-yellow-500 text-black font-extrabold text-xs shadow-lg shadow-amber-900/30 hover:brightness-110 transition active:scale-95 cursor-pointer"
            >
              <span>{currentStep === tourSteps.length - 1 ? "Finish Tour" : "Next Step"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
