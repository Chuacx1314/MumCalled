import React from "react";
import {
  ShieldAlert,
  ShieldCheck,
  Dice5,
  Sparkles,
  X,
  FileCode,
  FileArchive,
  Mail,
  PhoneCall,
  CreditCard,
  Loader2,
  Check,
  Phone,
} from "lucide-react";
import { WhatsAppLogo } from "./WhatsAppIcons";
import type { ScenarioSummary } from "../../services/api";

interface MissionHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  scenarios: ScenarioSummary[];
  activeScenarioId: string;
  onConfirmLaunch: (selectedScenarioId: string) => void;
  onStartRandom: (phase?: string) => void;
  onGenerateScenario: (phase: string) => Promise<any>;
  isGenerating: boolean;
  cooldownLeft: number;
  currentLanguage?: string;
  onLanguageChange?: (lang: string) => void;
}

export const MissionHubModal: React.FC<MissionHubModalProps> = ({
  isOpen,
  onClose,
  scenarios,
  activeScenarioId,
  onConfirmLaunch,
  onStartRandom,
  onGenerateScenario,
  isGenerating,
  cooldownLeft,
  currentLanguage: _currentLanguage = "english",
  onLanguageChange: _onLanguageChange,
}) => {
  const [selectedPhase, setSelectedPhase] = React.useState<"pre_incident" | "post_incident">("pre_incident");
  const [selectedId, setSelectedId] = React.useState<string>(activeScenarioId || "04_wedding_invitation_apk");
  const [crawlNotice, setCrawlNotice] = React.useState<{ text: string; isDuplicate?: boolean } | null>(null);

  const handleSelectPhase = (phase: "pre_incident" | "post_incident") => {
    setSelectedPhase(phase);
    const currentScen = scenarios.find((s) => s.id === selectedId);
    const currentScenPhase = currentScen?.phase || (currentScen?.id.includes("04") || currentScen?.id.includes("05") || currentScen?.id.includes("06") ? "pre_incident" : "post_incident");
    if (currentScenPhase !== phase) {
      const firstInPhase = scenarios.find((s) => {
        const sPhase = s.phase || (s.id.includes("04") || s.id.includes("05") || s.id.includes("06") ? "pre_incident" : "post_incident");
        return sPhase === phase;
      });
      if (firstInPhase) {
        setSelectedId(firstInPhase.id);
      }
    }
  };

  React.useEffect(() => {
    if (activeScenarioId) {
      setSelectedId(activeScenarioId);
      const matched = scenarios.find((s) => s.id === activeScenarioId);
      if (matched?.phase) {
        setSelectedPhase(matched.phase as "pre_incident" | "post_incident");
      }
    }
  }, [activeScenarioId, scenarios]);

  const handleCrawlClick = async () => {
    setCrawlNotice(null);
    try {
      const res = await onGenerateScenario(selectedPhase);
      if (res) {
        setSelectedId(res.id);
        if (res.phase) {
          setSelectedPhase(res.phase as "pre_incident" | "post_incident");
        }
        if (res.is_existing) {
          setCrawlNotice({
            text: `Threat already in library. Auto-selected [${res.title_en || res.title}].`,
            isDuplicate: true,
          });
        } else {
          setCrawlNotice({
            text: `Live threat crawled & scenario authored! Selected [${res.title_en || res.title}].`,
            isDuplicate: false,
          });
        }
      }
    } catch (err: any) {
      console.error(err);
    }
  };

  if (!isOpen) return null;

  const filteredScenarios = scenarios.filter((s) => {
    const sPhase = s.phase || (s.id.includes("04") || s.id.includes("05") || s.id.includes("06") ? "pre_incident" : "post_incident");
    return sPhase === selectedPhase;
  });

  const formatCategory = (category: string, title: string = "") => {
    const combined = (category + " " + title).toLowerCase();
    if (combined.includes("apk") || combined.includes("package") || category.includes("安卓") || category.includes("安装包")) {
      return "Malicious Android Package (APK)";
    }
    if (combined.includes("zip") || combined.includes("vbs") || combined.includes("script") || category.includes("脚本") || category.includes("压缩")) {
      return "Malicious Script Dropper";
    }
    if (combined.includes("email") || combined.includes("invoice") || category.includes("电邮") || category.includes("邮件")) {
      return "Corporate Email Phishing";
    }
    if (combined.includes("macau") || combined.includes("pdrm") || combined.includes("police") || category.includes("冒充") || category.includes("警察")) {
      return "Authority Impersonation Scam";
    }
    if (combined.includes("fpx") || combined.includes("banking") || combined.includes("parcel") || category.includes("包裹") || category.includes("钓鱼")) {
      return "Banking Phishing Portal";
    }
    if (/[\u4e00-\u9fa5]/.test(category)) {
      return "Social Engineering Threat";
    }
    return category.split("&")[0].trim();
  };

  const getVectorIcon = (category: string, title: string) => {
    const text = (category + " " + title).toLowerCase();
    if (text.includes("apk") || text.includes("package")) return <FileCode className="h-4 w-4" />;
    if (text.includes("zip") || text.includes("vbs") || text.includes("script")) return <FileArchive className="h-4 w-4" />;
    if (text.includes("email") || text.includes("e-invoice")) return <Mail className="h-4 w-4" />;
    if (text.includes("call") || text.includes("macau") || text.includes("pdrm")) return <PhoneCall className="h-4 w-4" />;
    return <CreditCard className="h-4 w-4" />;
  };

  const selectedScenarioObj = scenarios.find((s) => s.id === selectedId) || filteredScenarios[0] || scenarios[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-sm select-none animate-in fade-in">
      <div className="relative flex flex-col max-h-[90vh] w-full max-w-4xl rounded-2xl border border-[#26353d] bg-[#111b21] text-[#e9edef] shadow-2xl overflow-hidden">
        {/* Top Header - WhatsApp Dialog Clean Header */}
        <div className="flex items-center justify-between border-b border-[#26353d] px-6 py-4 bg-[#202c33]">
          <div className="flex items-center space-x-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#111b21] border border-[#2a3942] text-[#25D366]">
              <WhatsAppLogo size={20} className="text-[#25D366]" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#e9edef]">Crisis Scenarios</h2>
              <p className="text-xs text-[#8696a0]">
                Select a scam simulation scenario to begin
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-full p-2 text-[#8696a0] hover:bg-[#2a3942] hover:text-[#e9edef] transition cursor-pointer"
            title="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Compact & Unified Control Strip */}
        <div className="border-b border-[#26353d] bg-[#111b21] px-6 py-3.5 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            {/* Filter Pills */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => handleSelectPhase("pre_incident")}
                className={`flex items-center space-x-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition cursor-pointer ${
                  selectedPhase === "pre_incident"
                    ? "bg-[#103529] text-[#25D366] border border-[#25D366]/40"
                    : "bg-transparent text-[#8696a0] hover:text-[#e9edef] hover:bg-[#202c33] border border-[#2a3942]"
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Pre-Incident</span>
              </button>

              <button
                onClick={() => handleSelectPhase("post_incident")}
                className={`flex items-center space-x-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition cursor-pointer ${
                  selectedPhase === "post_incident"
                    ? "bg-[#103529] text-[#25D366] border border-[#25D366]/40"
                    : "bg-transparent text-[#8696a0] hover:text-[#e9edef] hover:bg-[#202c33] border border-[#2a3942]"
                }`}
              >
                <ShieldAlert className="h-3.5 w-3.5" />
                <span>Post-Incident</span>
              </button>
            </div>

            {/* Quick Actions (Random & Live Crawl) */}
            <div className="flex items-center space-x-2">
              <button
                onClick={() => onStartRandom(selectedPhase)}
                className="flex items-center space-x-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[#8696a0] hover:text-[#e9edef] hover:bg-[#202c33] border border-[#2a3942] transition active:scale-95 cursor-pointer"
                title="Pick a random scenario"
              >
                <Dice5 className="h-3.5 w-3.5 text-[#8696a0]" />
                <span>Random</span>
              </button>

              <button
                disabled={isGenerating || cooldownLeft > 0}
                onClick={handleCrawlClick}
                className={`flex items-center space-x-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition active:scale-95 cursor-pointer ${
                  isGenerating || cooldownLeft > 0
                    ? "bg-[#202c33] text-[#8696a0] border border-[#2a3942] cursor-not-allowed"
                    : "bg-[#202c33] hover:bg-[#2a3942] text-[#25D366] border border-[#25D366]/30"
                }`}
                title="Autonomously crawl live Malaysian scam reports from Google News MY / CCID"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#25D366]" />
                    <span>Crawling...</span>
                  </>
                ) : cooldownLeft > 0 ? (
                  <>
                    <Sparkles className="h-3.5 w-3.5 opacity-50" />
                    <span>Wait ({cooldownLeft}s)</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Fetch Live Threat</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Single-line Minimalist Phase Guidance */}
          <div className="text-xs text-[#8696a0] flex items-center space-x-2">
            <span className="w-1.5 h-1.5 rounded-full bg-[#00a884] shrink-0" />
            <span className="truncate">
              {selectedPhase === "pre_incident"
                ? "Pre-Incident: Mum receives a suspicious file or link. Guide her to verify safely before opening."
                : "Post-Incident: Funds transferred or passwords leaked. Trigger Bank Kill Switch and call NSRC 997."}
            </span>
          </div>

          {/* Dismissible Toast Notification */}
          {crawlNotice && (
            <div className="flex items-center justify-between rounded-lg px-3 py-2 text-xs bg-[#202c33] border border-[#00a884]/40 text-[#e9edef] animate-in fade-in">
              <span className="truncate">{crawlNotice.text}</span>
              <button
                onClick={() => setCrawlNotice(null)}
                className="ml-2 text-[#8696a0] hover:text-[#e9edef] shrink-0 p-0.5"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Spacious 2-Column Card Grid */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {filteredScenarios.map((scen) => {
              const isSelected = scen.id === selectedId;

              return (
                <div
                  key={scen.id}
                  onClick={() => setSelectedId(scen.id)}
                  className={`group relative flex flex-col justify-between rounded-xl border p-4 transition duration-150 cursor-pointer select-none ${
                    isSelected
                      ? "border-[#00a884] bg-[#202c33] shadow-sm"
                      : "border-[#26353d] bg-[#1c272e] hover:border-[#2a3942] hover:bg-[#202c33]"
                  }`}
                >
                  <div>
                    {/* Header Row: Category Icon + Inline Meta + Circular Checkbox */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2.5 min-w-0">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111b21] border border-[#2a3942] text-[#8696a0] group-hover:text-[#25D366] transition shrink-0">
                          {getVectorIcon(scen.category, scen.title)}
                        </div>
                        <span className="text-xs font-medium text-[#8696a0] truncate">
                          {formatCategory(scen.category, scen.title)} · {scen.difficulty}
                        </span>
                      </div>

                      {/* WhatsApp Circular Check Indicator */}
                      {isSelected ? (
                        <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#00a884] text-[#111b21] shrink-0 shadow-sm">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </div>
                      ) : (
                        <div className="h-5 w-5 rounded-full border border-[#8696a0]/40 group-hover:border-[#8696a0] shrink-0 transition" />
                      )}
                    </div>

                    {/* Scenario Title: Standardized 2-line height */}
                    <h3 className="text-sm font-semibold text-[#e9edef] group-hover:text-[#25D366] transition mt-3 min-h-[40px] line-clamp-2 leading-snug">
                      {scen.title_en || scen.title}
                    </h3>

                    {/* Scenario Synopsis: Standardized 2-line height */}
                    <p className="mt-1 text-xs text-[#8696a0] line-clamp-2 leading-relaxed min-h-[34px]">
                      {scen.subtitle_en || scen.subtitle}
                    </p>

                    {/* Post-Incident Loss Line */}
                    {scen.phase === "post_incident" && (
                      <div className="mt-2.5 pt-2 border-t border-[#26353d] flex items-center justify-between text-xs">
                        <span className="text-[#8696a0] shrink-0 whitespace-nowrap">Reported Loss:</span>
                        <span className="font-mono font-medium text-[#f15c6d] truncate ml-2 text-right">
                          {scen.initial_loss}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Card Bottom Meta: Mum snippet & citation */}
                  <div className="mt-3 pt-2.5 border-t border-[#26353d] flex items-center justify-between text-xs text-[#8696a0]">
                    <span className="truncate max-w-[200px]">
                      {scen.victim_name}: "{scen.preview_message}"
                    </span>

                    <span className="text-[11px] text-[#8696a0] truncate ml-2">
                      {scen.news_source_citation
                        ? scen.news_source_citation.replace("Verified Case Archive: ", "")
                        : "CCID Advisory"}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {filteredScenarios.length === 0 && (
            <div className="py-16 text-center text-[#8696a0] space-y-1">
              <p className="text-sm">No scenarios in this category yet.</p>
              <p className="text-xs">Click "Fetch Live Threat" above to author new ones from breaking news.</p>
            </div>
          )}
        </div>

        {/* Modal Footer - Refined & High-End */}
        <div className="flex flex-col sm:flex-row items-center justify-between border-t border-[#26353d] bg-[#202c33] px-6 py-4 gap-3">
          <div className="flex items-center space-x-2 text-xs text-[#8696a0]">
            <span className="h-2 w-2 rounded-full bg-[#25D366] shrink-0" />
            <span className="text-[#8696a0]">Selected:</span>
            <strong className="text-[#e9edef] font-medium truncate max-w-[320px] sm:max-w-[420px]">
              {selectedScenarioObj?.title_en || selectedScenarioObj?.title || "Scenario Ready"}
            </strong>
          </div>

          <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
            <button
              onClick={onClose}
              className="rounded-full px-4 py-2 text-xs font-medium text-[#8696a0] hover:text-[#e9edef] hover:bg-[#2a3942] transition cursor-pointer"
            >
              Cancel
            </button>

            <button
              onClick={() => onConfirmLaunch(selectedId)}
              className="flex items-center justify-center space-x-2 rounded-full bg-[#00a884] hover:bg-[#02906f] px-6 py-2.5 text-xs font-semibold text-[#111b21] transition active:scale-95 shadow-sm cursor-pointer w-full sm:w-auto"
            >
              <Phone className="h-3.5 w-3.5 fill-[#111b21]" />
              <span>Confirm & Start Call</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
