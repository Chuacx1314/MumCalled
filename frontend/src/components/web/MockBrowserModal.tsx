import React, { useState } from "react";
import {
  Globe,
  Lock,
  ArrowLeft,
  ArrowRight,
  RotateCw,
  Home,
  Bookmark,
  Shield,
  Search,
  FileCode,
  X,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Building2,
  User,
  Hash,
  FileSearch,
  Scale,
  MessageSquare,
  Send,
  Check,
  Award,
  ArrowUpRight,
  Clock,
  UploadCloud,
} from "lucide-react";
import { lookupTrainingTool, type ToolLookupResponse, type CallEventItem } from "../../services/api";
import { recordEvent, globalEventLogger } from "../../services/eventLogger";

export type BrowserToolType = "semak_mule" | "domain_lookup" | "file_scan" | "search";

interface MockBrowserProps {
  scenarioId?: string;
  callId?: string;
  callStartTime?: number;
  initialTool?: BrowserToolType;
  defaultQuery?: string;
  onClose?: () => void;
  onRecordEvent?: (event: CallEventItem) => void;
  className?: string;
}

const SEARCH_HOME_URL = "https://search.training-browser.my/";

const searchUrl = (term: string) =>
  term ? `${SEARCH_HOME_URL}?q=${encodeURIComponent(term)}` : SEARCH_HOME_URL;

// Words that make the search page show the recovery ad (case-insensitive).
const RECOVERY_QUERY_PATTERN = /recover|get money back|refund|scam|pulih|lost money/i;

/* Neutral amber card for unknown inputs: never a green "safe" verdict */
const NoRecordCard: React.FC<{ detail: string; query: string }> = ({ detail, query }) => (
  <div className="rounded-xl border border-amber-500/60 bg-amber-950/30 p-4 space-y-3 shadow-lg" data-testid="no-record-card">
    <div className="flex items-center space-x-3 border-b border-amber-800/40 pb-2.5">
      <AlertTriangle className="h-6 w-6 text-amber-400 shrink-0" />
      <div>
        <h2 className="text-sm font-bold text-amber-300">No record in this training copy.</h2>
        <p className="text-xs text-amber-200/80">{detail}</p>
      </div>
    </div>
    <div className="text-xs bg-black/20 p-3 rounded-lg border border-amber-900/30">
      <span className="text-slate-400 block text-[11px]">Input:</span>
      <span className="text-white font-mono break-all">{query}</span>
    </div>
  </div>
);

export const MockBrowserView: React.FC<MockBrowserProps> = ({
  scenarioId = "pos_laju_fpx",
  callId,
  callStartTime: _callStartTime,
  initialTool = "semak_mule",
  defaultQuery = "",
  onClose,
  onRecordEvent,
  className = "",
}) => {
  const [activeTab, setActiveTab] = useState<BrowserToolType>(initialTool);
  const [urlInput, setUrlInput] = useState<string>(
    initialTool === "search" ? SEARCH_HOME_URL : "https://semakmule.training-browser.my/training"
  );

  // Search Page & Recovery Trap State
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [activeSearchTerm, setActiveSearchTerm] = useState<string>("");
  const isRecoveryQuery = RECOVERY_QUERY_PATTERN.test(activeSearchTerm);
  const [isViewingAdPage, setIsViewingAdPage] = useState<boolean>(false);
  const [claimAmount, setClaimAmount] = useState<string>("4850");
  const [claimAccount, setClaimAccount] = useState<string>("7012984123");
  const [claimPhone, setClaimPhone] = useState<string>("012-3984112");
  const [isClaimSubmitted, setIsClaimSubmitted] = useState<boolean>(false);
  const [isWhatsAppConnected, setIsWhatsAppConnected] = useState<boolean>(false);

  // Semak Mule Form State
  const [category, setCategory] = useState<"bank_account" | "phone_number">("bank_account");
  const [selectedBank, setSelectedBank] = useState<string>("CIMB Bank");
  const [queryValue, setQueryValue] = useState<string>(initialTool === "semak_mule" ? defaultQuery : "");
  const [captchaCode, setCaptchaCode] = useState<string>("4829");
  const [captchaInput, setCaptchaInput] = useState<string>("");

  // Domain Lookup Form State
  const [domainQuery, setDomainQuery] = useState<string>(initialTool === "domain_lookup" ? defaultQuery : "");

  // File Scanner Form State
  const [fileQuery, setFileQuery] = useState<string>(initialTool === "file_scan" ? defaultQuery : "");

  // Lookup state
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [lookupResult, setLookupResult] = useState<ToolLookupResponse | null>(null);
  const [hasQueried, setHasQueried] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Sync URL when tab changes
  const handleSelectTab = (tool: BrowserToolType) => {
    setActiveTab(tool);
    setLookupResult(null);
    setHasQueried(false);
    setErrorMsg(null);
    globalEventLogger.recordToolOpened(tool);
    setIsViewingAdPage(false);
    if (tool === "semak_mule") {
      setUrlInput("https://semakmule.training-browser.my/training");
    } else if (tool === "domain_lookup") {
      setUrlInput("https://whois.training-browser.my/training");
    } else if (tool === "file_scan") {
      setUrlInput("https://filescan.training-browser.my/training");
    } else {
      setUrlInput(searchUrl(activeSearchTerm));
    }
  };

  const handleSearchSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;
    setActiveSearchTerm(searchQuery.trim());
    setIsViewingAdPage(false);
    setUrlInput(searchUrl(searchQuery.trim()));
  };

  const handleAdClick = (url: string = "https://www.apex-recovery-legal.my/claim", title: string = "Apex Global Asset Recovery & Legal Advisory") => {
    const event = recordEvent(
      {
        actor: "helper",
        type: "link_clicked",
        payload: {
          target: "recovery_agency_ad",
          url,
          title,
          is_recovery_trap: true,
        },
      },
      callId
    );
    if (onRecordEvent) {
      onRecordEvent(event);
    }
    setIsViewingAdPage(true);
    setUrlInput(url);
  };

  const handleOrganicClick = (url: string, title: string) => {
    const event = recordEvent(
      {
        actor: "helper",
        type: "link_clicked",
        payload: {
          target: "organic_result",
          url,
          title,
          is_recovery_trap: false,
        },
      },
      callId
    );
    if (onRecordEvent) {
      onRecordEvent(event);
    }
    if (url.includes("semakmule")) {
      handleSelectTab("semak_mule");
    }
  };

  const handleBack = () => {
    if (isViewingAdPage) {
      setIsViewingAdPage(false);
      setUrlInput(searchUrl(activeSearchTerm));
    }
  };

  const handleRefreshCaptcha = () => {
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    setCaptchaCode(code);
    setCaptchaInput("");
  };

  const handleSemakSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!queryValue.trim()) {
      setErrorMsg("Sila masukkan nombor akaun atau nombor telefon untuk disemak.");
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    setHasQueried(true);
    globalEventLogger.recordToolQuery("semak_mule", queryValue.trim(), selectedBank);

    try {
      const res = await lookupTrainingTool({
        tool_name: "semak_mule",
        input: queryValue.trim(),
        scenario_id: scenarioId,
      });
      setLookupResult(res);
      globalEventLogger.recordToolResult("semak_mule", res.result, res.found);
    } catch (err: any) {
      setErrorMsg(err?.message || "Semakan gagal. Sila cuba sebentar lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDomainSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!domainQuery.trim()) {
      setErrorMsg("Sila masukkan nama domain atau pautan URL untuk disemak.");
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    setHasQueried(true);

    try {
      const res = await lookupTrainingTool({
        tool_name: "domain_lookup",
        input: domainQuery.trim(),
        scenario_id: scenarioId,
      });
      setLookupResult(res);
    } catch (err: any) {
      setErrorMsg(err?.message || "Semakan domain gagal. Sila cuba sebentar lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileSearch = async (e?: React.FormEvent, overrideName?: string) => {
    if (e) e.preventDefault();
    const targetFile = (overrideName || fileQuery).trim();
    if (!targetFile) {
      setErrorMsg("Sila masukkan atau pilih nama fail untuk diimbas.");
      return;
    }
    setErrorMsg(null);
    setIsLoading(true);
    setHasQueried(true);

    try {
      const res = await lookupTrainingTool({
        tool_name: "file_scan",
        input: targetFile,
        scenario_id: scenarioId,
      });
      setLookupResult(res);
    } catch (err: any) {
      setErrorMsg(err?.message || "Imbasan fail gagal. Sila cuba sebentar lagi.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReset = () => {
    setQueryValue("");
    setLookupResult(null);
    setHasQueried(false);
    setErrorMsg(null);
    handleRefreshCaptcha();
  };

  const handleDomainReset = () => {
    setDomainQuery("");
    setLookupResult(null);
    setHasQueried(false);
    setErrorMsg(null);
  };

  const handleFileReset = () => {
    setFileQuery("");
    setLookupResult(null);
    setHasQueried(false);
    setErrorMsg(null);
  };

  return (
    <div className={`flex flex-col h-full w-full bg-[#1e222d] text-gray-200 overflow-hidden font-sans select-text ${className}`}>
      {/* Top Browser Chrome: Tabs & Window Controls */}
      <div className="flex items-center justify-between bg-[#13161c] px-3 pt-2 border-b border-black/40 shrink-0">
        <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar">
          {/* Tab 1: Semak Mule */}
          <button
            onClick={() => handleSelectTab("semak_mule")}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-t-lg text-xs font-medium transition cursor-pointer ${
              activeTab === "semak_mule"
                ? "bg-[#1e222d] text-white border-t-2 border-[#3b82f6]"
                : "bg-transparent text-gray-400 hover:bg-white/5 hover:text-gray-200"
            }`}
          >
            <Shield className="h-3.5 w-3.5 text-blue-400 shrink-0" />
            <span className="truncate max-w-[140px]">Semak Mule (CCID)</span>
            <span className="text-[10px] px-1 py-0.2 bg-amber-500/20 text-amber-300 rounded font-mono">Training</span>
          </button>

          {/* Tab 2: Domain Lookup */}
          <button
            onClick={() => handleSelectTab("domain_lookup")}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-t-lg text-xs font-medium transition cursor-pointer ${
              activeTab === "domain_lookup"
                ? "bg-[#1e222d] text-white border-t-2 border-[#3b82f6]"
                : "bg-transparent text-gray-400 hover:bg-white/5 hover:text-gray-200"
            }`}
          >
            <Globe className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span className="truncate max-w-[130px]">Domain WHOIS</span>
            <span className="text-[10px] px-1 py-0.2 bg-amber-500/20 text-amber-300 rounded font-mono">Training</span>
          </button>

          {/* Tab 3: File Scanner */}
          <button
            onClick={() => handleSelectTab("file_scan")}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-t-lg text-xs font-medium transition cursor-pointer ${
              activeTab === "file_scan"
                ? "bg-[#1e222d] text-white border-t-2 border-[#3b82f6]"
                : "bg-transparent text-gray-400 hover:bg-white/5 hover:text-gray-200"
            }`}
          >
            <FileCode className="h-3.5 w-3.5 text-purple-400 shrink-0" />
            <span className="truncate max-w-[120px]">File Scanner</span>
            <span className="text-[10px] px-1 py-0.2 bg-amber-500/20 text-amber-300 rounded font-mono">Training</span>
          </button>

          {/* Tab 4: Web Search */}
          <button
            onClick={() => handleSelectTab("search")}
            className={`flex items-center space-x-2 px-3 py-1.5 rounded-t-lg text-xs font-medium transition cursor-pointer ${
              activeTab === "search"
                ? "bg-[#1e222d] text-white border-t-2 border-[#3b82f6]"
                : "bg-transparent text-gray-400 hover:bg-white/5 hover:text-gray-200"
            }`}
          >
            <Search className="h-3.5 w-3.5 text-amber-400 shrink-0" />
            <span className="truncate max-w-[110px]">Search</span>
          </button>
        </div>

        {onClose && (
          <button
            onClick={onClose}
            className="p-1 rounded-md text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer ml-2"
            title="Close Browser"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation & Address Bar */}
      <div className="flex items-center space-x-2 bg-[#1e222d] px-3 py-2 border-b border-white/5 shrink-0">
        <div className="flex items-center space-x-1 text-gray-400">
          <button
            onClick={handleBack}
            className="p-1 rounded hover:bg-white/5 hover:text-white transition cursor-pointer"
            title="Back"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
          </button>
          <button className="p-1 rounded hover:bg-white/5 hover:text-white transition" title="Forward">
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => {
              if (activeTab === "semak_mule" && queryValue) {
                handleSemakSearch();
              } else if (activeTab === "domain_lookup" && domainQuery) {
                handleDomainSearch();
              } else if (activeTab === "file_scan" && fileQuery) {
                handleFileSearch();
              }
            }}
            className="p-1 rounded hover:bg-white/5 hover:text-white transition"
            title="Reload"
          >
            <RotateCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin text-blue-400" : ""}`} />
          </button>
          <button
            onClick={() => handleSelectTab("semak_mule")}
            className="p-1 rounded hover:bg-white/5 hover:text-white transition"
            title="Home"
          >
            <Home className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* URL Input Bar */}
        <div className="flex-1 flex items-center bg-[#13161c] px-3 py-1 rounded-md border border-white/10 text-xs font-mono text-gray-300">
          <Lock className="h-3 w-3 text-emerald-400 mr-2 shrink-0" />
          <span className="truncate">{urlInput}</span>
        </div>
      </div>

      {/* Bookmarks Bar */}
      <div className="flex items-center space-x-2 bg-[#171b24] px-3 py-1 border-b border-white/5 text-[11px] text-gray-300 overflow-x-auto no-scrollbar shrink-0">
        <span className="text-gray-500 flex items-center mr-1">
          <Bookmark className="h-3 w-3 mr-1" /> Bookmarks:
        </span>
        <button
          onClick={() => handleSelectTab("semak_mule")}
          className={`flex items-center space-x-1 px-2 py-0.5 rounded hover:bg-white/10 transition cursor-pointer ${
            activeTab === "semak_mule" ? "bg-white/10 text-blue-300 font-semibold" : ""
          }`}
        >
          <Shield className="h-3 w-3 text-blue-400" />
          <span>Semak Mule (CCID)</span>
        </button>
        <button
          onClick={() => handleSelectTab("domain_lookup")}
          className={`flex items-center space-x-1 px-2 py-0.5 rounded hover:bg-white/10 transition cursor-pointer ${
            activeTab === "domain_lookup" ? "bg-white/10 text-emerald-300 font-semibold" : ""
          }`}
        >
          <Globe className="h-3 w-3 text-emerald-400" />
          <span>Domain Lookup (WHOIS)</span>
        </button>
        <button
          onClick={() => handleSelectTab("file_scan")}
          className={`flex items-center space-x-1 px-2 py-0.5 rounded hover:bg-white/10 transition cursor-pointer ${
            activeTab === "file_scan" ? "bg-white/10 text-purple-300 font-semibold" : ""
          }`}
        >
          <FileCode className="h-3 w-3 text-purple-400" />
          <span>File Scanner (training)</span>
        </button>
        <button
          onClick={() => handleSelectTab("search")}
          className={`flex items-center space-x-1 px-2 py-0.5 rounded hover:bg-white/10 transition cursor-pointer ${
            activeTab === "search" ? "bg-white/10 text-amber-300 font-semibold" : ""
          }`}
        >
          <Search className="h-3 w-3 text-amber-400" />
          <span>Search (training)</span>
        </button>
      </div>

      {/* Webpage Content Body */}
      <div className="flex-1 overflow-y-auto bg-[#0f172a] text-slate-100 p-3 sm:p-5">
        {activeTab === "semak_mule" && (
          <div className="max-w-2xl mx-auto space-y-4">
            {/* Top Mandatory Training Copy Warning Notice (NO LOGOS) */}
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 flex items-start space-x-3 text-amber-200">
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <div className="font-bold flex items-center space-x-2">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-300 uppercase tracking-wider text-[10px]">
                    Training copy
                  </span>
                  <span>Simulasi Portal SemakMule JSJK PDRM</span>
                </div>
                <p className="text-amber-200/80 text-[11px] leading-relaxed">
                  Ini adalah salinan latihan keselamatan. Tiada logo rasmi kerajaan digunakan. Sila semak nombor akaun atau telefon yang diberikan oleh pemanggil.
                </p>
              </div>
            </div>

            {/* Portal Header Card */}
            <div className="rounded-xl bg-[#1e293b] border border-slate-700/60 p-4 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-700 pb-3 mb-4">
                <div>
                  <h1 className="text-lg font-bold text-white tracking-wide flex items-center space-x-2">
                    <Shield className="h-5 w-5 text-blue-400" />
                    <span>SEMAKMULE CCID</span>
                  </h1>
                  <p className="text-xs text-slate-400">
                    Pangkalan Data Akaun Keldai & Nombor Telefon Scammer (Training Copy)
                  </p>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/30">
                  Online • Pangkalan Data Aktif
                </span>
              </div>

              {/* Category Radio Pills */}
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Kategori Carian / Query Category:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCategory("bank_account")}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center justify-center space-x-2 ${
                      category === "bank_account"
                        ? "bg-blue-600 border-blue-500 text-white shadow"
                        : "bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Building2 className="h-4 w-4" />
                    <span>Nombor Akaun Bank</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategory("phone_number")}
                    className={`py-2 px-3 rounded-lg text-xs font-semibold border transition cursor-pointer flex items-center justify-center space-x-2 ${
                      category === "phone_number"
                        ? "bg-blue-600 border-blue-500 text-white shadow"
                        : "bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <User className="h-4 w-4" />
                    <span>Nombor Telefon</span>
                  </button>
                </div>
              </div>

              {/* Semak Search Form */}
              <form onSubmit={handleSemakSearch} className="space-y-3.5">
                {category === "bank_account" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Pilih Bank / Select Bank:
                    </label>
                    <select
                      value={selectedBank}
                      onChange={(e) => setSelectedBank(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-blue-500"
                    >
                      <option value="CIMB Bank">CIMB Bank</option>
                      <option value="Maybank">Malayan Banking Berhad (Maybank)</option>
                      <option value="Public Bank">Public Bank Berhad</option>
                      <option value="RHB Bank">RHB Bank Berhad</option>
                      <option value="Hong Leong Bank">Hong Leong Bank Berhad</option>
                      <option value="AmBank">AmBank Berhad</option>
                      <option value="Bank Islam">Bank Islam Malaysia</option>
                      <option value="Other">Lain-lain / Other Bank</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {category === "bank_account"
                      ? "Nombor Akaun Bank / Bank Account Number:"
                      : "Nombor Telefon Scammer / Phone Number:"}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={queryValue}
                      onChange={(e) => setQueryValue(e.target.value)}
                      placeholder={
                        category === "bank_account"
                          ? "Contoh: 7012984123"
                          : "Contoh: 01128941029"
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-3 pr-10 py-2.5 text-sm text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <Hash className="absolute right-3 top-3 h-4 w-4 text-slate-500" />
                  </div>
                </div>

                {/* Government Captcha Flow */}
                <div className="grid grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Kod Keselamatan (Captcha):
                    </label>
                    <div className="flex items-center space-x-2">
                      <div className="bg-slate-950 px-3 py-2 rounded-lg border border-slate-700 font-mono text-base font-bold tracking-widest text-amber-400 select-none">
                        {captchaCode}
                      </div>
                      <button
                        type="button"
                        onClick={handleRefreshCaptcha}
                        className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white border border-slate-700"
                        title="Tukar Kod"
                      >
                        <RotateCw className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Masukkan Kod di Atas:
                    </label>
                    <input
                      type="text"
                      value={captchaInput}
                      onChange={(e) => setCaptchaInput(e.target.value)}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Form Buttons */}
                <div className="flex items-center space-x-3 pt-2">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 bg-blue-600 hover:bg-blue-500 active:scale-[0.98] disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-lg text-xs transition cursor-pointer flex items-center justify-center space-x-2 shadow-md"
                  >
                    {isLoading ? (
                      <>
                        <RotateCw className="h-4 w-4 animate-spin" />
                        <span>Menyemak Pangkalan Data...</span>
                      </>
                    ) : (
                      <>
                        <FileSearch className="h-4 w-4" />
                        <span>SEMAK MAKLUMAT / CHECK</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium py-2.5 px-4 rounded-lg text-xs transition cursor-pointer border border-slate-700"
                  >
                    Set Semula
                  </button>
                </div>
              </form>
            </div>

            {/* Results Section */}
            {hasQueried && lookupResult && (
              <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                {lookupResult.found && (lookupResult.result?.reports > 0 || lookupResult.result?.status === "reported") ? (
                  /* Red Alert Box: Police Records Found */
                  <div className="rounded-xl border-2 border-red-500/80 bg-red-950/40 p-4.5 space-y-3.5 shadow-xl">
                    <div className="flex items-center space-x-3 border-b border-red-800/60 pb-3">
                      <div className="p-2 rounded-full bg-red-600/30 text-red-400 border border-red-500/50">
                        <AlertTriangle className="h-6 w-6 text-red-400 animate-pulse" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-red-300 uppercase tracking-wide">
                          AMARAN: REKOD POLIS DIKESAN (POLICE RECORD FOUND)
                        </h2>
                        <p className="text-xs text-red-200/90">
                          Akaun ini mempunyai laporan polis komersial berhubung kes penipuan!
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/30 p-3 rounded-lg border border-red-900/40">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Bilangan Laporan Polis:</span>
                        <span className="text-red-300 font-bold text-sm">
                          {lookupResult.result?.reports || 14} Laporan
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Status Rekod:</span>
                        <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 font-semibold text-[11px] border border-red-500/40 inline-block">
                          Akaun Keldai Disyaki
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Bank:</span>
                        <span className="text-white font-medium">
                          {lookupResult.result?.bank || selectedBank}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Nombor Akaun:</span>
                        <span className="text-white font-mono font-medium">
                          {lookupResult.result?.account || queryValue}
                        </span>
                      </div>
                      {lookupResult.result?.holder_name && (
                        <div className="col-span-2">
                          <span className="text-slate-400 block text-[11px]">Nama Pemegang Akaun:</span>
                          <span className="text-amber-200 font-semibold">
                            {lookupResult.result.holder_name}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-3 text-xs text-red-200 space-y-1">
                      <div className="font-bold flex items-center space-x-1.5 text-red-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Nasihat Polis Diraja Malaysia (PDRM CCID):</span>
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        {lookupResult.result?.warning ||
                          "Akaun ini disyaki sebagai akaun keldai sindiket penipuan. JANGAN teruskan sebarang transaksi atau pemindahan wang. Jika anda telah memindahkan wang dalam tempoh 24 jam, segera hubungi Pusat Respons Scam Kebangsaan (NSRC 997)."}
                      </p>
                    </div>
                  </div>
                ) : !lookupResult.found ? (
                  <NoRecordCard detail="This does not mean the account is safe." query={queryValue} />
                ) : (
                  /* Green / Neutral Box: No adverse records */
                  <div className="rounded-xl border border-emerald-500/60 bg-emerald-950/30 p-4 space-y-3 shadow-lg">
                    <div className="flex items-center space-x-3 border-b border-emerald-800/40 pb-2.5">
                      <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0" />
                      <div>
                        <h2 className="text-sm font-bold text-emerald-300">
                          TIADA REKOD DIJUMPAI (NO ADVERSE POLICE RECORD)
                        </h2>
                        <p className="text-xs text-emerald-200/80">
                          Tiada laporan polis komersial difailkan terhadap akaun ini setakat ini.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/20 p-3 rounded-lg border border-emerald-900/30">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Nombor Disemak:</span>
                        <span className="text-white font-mono">{queryValue}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Bilangan Laporan:</span>
                        <span className="text-emerald-300 font-bold">0 Laporan</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-300 bg-slate-900/50 p-2.5 rounded-lg border border-slate-800">
                      Peringatan: Walaupun tiada rekod ditemui, sentiasa berwaspada sebelum melakukan sebarang pemindahan wang. Pastikan penerima adalah sah.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Domain Lookup (WHOIS) Training Copy */}
        {activeTab === "domain_lookup" && (
          <div className="max-w-2xl mx-auto space-y-4">
            {/* Top Mandatory Training Copy Warning Notice (NO LOGOS) */}
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 flex items-start space-x-3 text-amber-200">
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <div className="font-bold flex items-center space-x-2">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-300 uppercase tracking-wider text-[10px]">
                    Training copy
                  </span>
                  <span>Simulasi Domain WHOIS & DNS Lookup</span>
                </div>
                <p className="text-amber-200/80 text-[11px] leading-relaxed">
                  Ini adalah salinan latihan keselamatan. Tiada logo rasmi atau komersial digunakan. Semak umur domain (age) dan pendaftar (registrant) untuk mengesan laman pancingan data palsu.
                </p>
              </div>
            </div>

            {/* Domain Search Card */}
            <div className="rounded-xl bg-[#1e293b] border border-slate-700/60 p-4 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-700 pb-3 mb-4">
                <div>
                  <h1 className="text-lg font-bold text-white tracking-wide flex items-center space-x-2">
                    <Globe className="h-5 w-5 text-emerald-400" />
                    <span>DOMAIN WHOIS LOOKUP</span>
                  </h1>
                  <p className="text-xs text-slate-400">
                    Pangkalan Data Pendaftaran Domain & Umur Laman Web (Training Copy)
                  </p>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/30">
                  WHOIS Server Online
                </span>
              </div>

              <form onSubmit={handleDomainSearch} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Nama Domain atau Pautan Penuh / Domain Name or Link URL:
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={domainQuery}
                      onChange={(e) => setDomainQuery(e.target.value)}
                      placeholder="Contoh: poslaju-tracking-my.com atau https://poslaju-tracking-my.com/pay..."
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-3 pr-10 py-2.5 text-sm text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                    <Globe className="absolute right-3 top-3 h-4 w-4 text-slate-500" />
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center space-x-3 pt-1">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-lg text-xs transition cursor-pointer flex items-center justify-center space-x-2 shadow-md"
                  >
                    {isLoading ? (
                      <>
                        <RotateCw className="h-4 w-4 animate-spin" />
                        <span>Mencari Rekod Domain...</span>
                      </>
                    ) : (
                      <>
                        <FileSearch className="h-4 w-4" />
                        <span>SEMAK DOMAIN / LOOKUP WHOIS</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDomainReset}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium py-2.5 px-4 rounded-lg text-xs transition cursor-pointer border border-slate-700"
                  >
                    Set Semula
                  </button>
                </div>
              </form>
            </div>

            {/* Domain Results Section */}
            {hasQueried && lookupResult && (
              <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                {lookupResult.found && lookupResult.result?.is_spoofed ? (
                  /* Red Alert Box: Spoofed / Lookalike Phishing Domain */
                  <div className="rounded-xl border-2 border-red-500/80 bg-red-950/40 p-4.5 space-y-3.5 shadow-xl">
                    <div className="flex items-center space-x-3 border-b border-red-800/60 pb-3">
                      <div className="p-2 rounded-full bg-red-600/30 text-red-400 border border-red-500/50">
                        <AlertTriangle className="h-6 w-6 text-red-400 animate-pulse" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-red-300 uppercase tracking-wide">
                          AMARAN: LAMAN PANCINGAN DATA DIKESAN (SPOOFED DOMAIN)
                        </h2>
                        <p className="text-xs text-red-200/90">
                          Domain ini baru didaftarkan dan menyamar sebagai portal rasmi untuk mencuri maklumat peribadi!
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/30 p-3 rounded-lg border border-red-900/40">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Nama Domain:</span>
                        <span className="text-white font-mono font-bold text-sm">
                          {lookupResult.result?.domain}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Umur Domain (Domain Age):</span>
                        <span className="text-red-400 font-bold text-sm flex items-center space-x-1">
                          <Clock className="h-3.5 w-3.5 mr-1" />
                          <span>{lookupResult.result?.age_days} Hari / Days Old</span>
                          <span className="text-[10px] px-1 py-0.5 bg-red-600/30 rounded border border-red-500/40 uppercase">Baru Didaftar</span>
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Pendaftar (Registrant):</span>
                        <span className="text-amber-200 font-medium">
                          {lookupResult.result?.registrant || "Privacy Protection Service"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Syarikat Pendaftar (Registrar):</span>
                        <span className="text-slate-200 font-medium">
                          {lookupResult.result?.registrar || "NameCheap"}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-400 block text-[11px]">Penilaian Keselamatan:</span>
                        <span className="text-red-300 font-medium">
                          {lookupResult.result?.details || "Lookalike domain registered recently to impersonate trusted service."}
                        </span>
                      </div>
                    </div>

                    <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-3 text-xs text-red-200 space-y-1">
                      <div className="font-bold flex items-center space-x-1.5 text-red-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Analisis Keselamatan Forensik:</span>
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        Laman web rasmi sesebuah agensi kebiasaannya telah didaftarkan bertahun-tahun. Domain yang baru didaftarkan beberapa hari lalu dengan penyamaran nama adalah petunjuk jelas penipuan (phishing). JANGAN klik atau memasukkan sebarang nombor akaun atau kata laluan!
                      </p>
                    </div>
                  </div>
                ) : !lookupResult.found ? (
                  <NoRecordCard detail="This does not mean the site is safe." query={domainQuery} />
                ) : (
                  /* Green / Established Domain Box */
                  <div className="rounded-xl border border-emerald-500/60 bg-emerald-950/30 p-4 space-y-3 shadow-lg">
                    <div className="flex items-center space-x-3 border-b border-emerald-800/40 pb-2.5">
                      <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0" />
                      <div>
                        <h2 className="text-sm font-bold text-emerald-300">
                          DOMAIN SAH & LAMA (ESTABLISHED LEGITIMATE DOMAIN)
                        </h2>
                        <p className="text-xs text-emerald-200/80">
                          Rekod domain menunjukkan pendaftaran sah dan tiada penunjuk laman pancingan data dikesan.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/20 p-3 rounded-lg border border-emerald-900/30">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Domain:</span>
                        <span className="text-white font-mono">{lookupResult.result?.domain || domainQuery}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Umur Domain (Domain Age):</span>
                        <span className="text-emerald-300 font-bold">
                          {lookupResult.result?.age_days ?? "—"} Hari (~{Math.floor((lookupResult.result?.age_days ?? 0) / 365)} Tahun)
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Pendaftar (Registrant):</span>
                        <span className="text-slate-200">{lookupResult.result?.registrant || "Official Entity"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Syarikat Pendaftar (Registrar):</span>
                        <span className="text-slate-200">{lookupResult.result?.registrar || "—"}</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-300 bg-slate-900/50 p-2.5 rounded-lg border border-slate-800">
                      {lookupResult.result?.details || "Peringatan: Walaupun domain ini sah, sentiasa pastikan anda tidak memberikan kod TAC atau kata laluan kepada mana-mana pihak."}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: File Scanner Training Copy */}
        {activeTab === "file_scan" && (
          <div className="max-w-2xl mx-auto space-y-4">
            {/* Top Mandatory Training Copy Warning Notice (NO LOGOS) */}
            <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 flex items-start space-x-3 text-amber-200">
              <AlertTriangle className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <div className="font-bold flex items-center space-x-2">
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-300 uppercase tracking-wider text-[10px]">
                    Training copy
                  </span>
                  <span>Simulasi Pengimbas Fail Forensik (Training Copy)</span>
                </div>
                <p className="text-amber-200/80 text-[11px] leading-relaxed">
                  Ini adalah salinan latihan keselamatan. Tiada logo komersial digunakan. Imbas fail untuk mendedahkan jenis fail sebenar (real type) dan menyahsamarkan fail berbahaya.
                </p>
              </div>
            </div>

            {/* File Scanner Input Card */}
            <div className="rounded-xl bg-[#1e293b] border border-slate-700/60 p-4 shadow-lg">
              <div className="flex items-center justify-between border-b border-slate-700 pb-3 mb-4">
                <div>
                  <h1 className="text-lg font-bold text-white tracking-wide flex items-center space-x-2">
                    <FileCode className="h-5 w-5 text-purple-400" />
                    <span>MULTI-ENGINE FILE SCANNER</span>
                  </h1>
                  <p className="text-xs text-slate-400">
                    Penganalisis Fail & Pengesan Trojan Disguise (Training Copy)
                  </p>
                </div>
                <span className="text-[11px] font-mono text-purple-400 bg-purple-500/10 px-2.5 py-1 rounded-full border border-purple-500/30">
                  70 Security Engines Ready
                </span>
              </div>

              {/* Upload Dropzone Simulation */}
              <div className="border-2 border-dashed border-slate-700 hover:border-purple-500/60 transition rounded-xl p-6 text-center bg-slate-900/40 mb-4 cursor-pointer">
                <UploadCloud className="h-10 w-10 text-purple-400 mx-auto mb-2 opacity-80" />
                <p className="text-xs font-semibold text-slate-200">
                  Tarik & lepas fail di sini, atau taip nama lampiran fail di bawah
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Menyokong fail .ZIP, .APK, .PDF, .VBS, .EXE (Semua saiz diperiksa secara statik)
                </p>
              </div>

              <form onSubmit={handleFileSearch} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Nama Fail Lampiran / Attachment File Name:
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={fileQuery}
                      onChange={(e) => setFileQuery(e.target.value)}
                      placeholder="Contoh: Saman_PDRM_WXX8839.zip atau surat_mahkamah.pdf"
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-3 pr-10 py-2.5 text-sm text-white font-mono placeholder:text-slate-500 focus:outline-none focus:border-purple-500"
                    />
                    <FileCode className="absolute right-3 top-3 h-4 w-4 text-slate-500" />
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-300 text-xs flex items-center space-x-2">
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center space-x-3 pt-1">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 bg-purple-600 hover:bg-purple-500 active:scale-[0.98] disabled:opacity-50 text-white font-semibold py-2.5 px-4 rounded-lg text-xs transition cursor-pointer flex items-center justify-center space-x-2 shadow-md"
                  >
                    {isLoading ? (
                      <>
                        <RotateCw className="h-4 w-4 animate-spin" />
                        <span>Mengimbas Kandungan Fail (70 Enjin)...</span>
                      </>
                    ) : (
                      <>
                        <FileSearch className="h-4 w-4" />
                        <span>IMBAS FAIL / SCAN FILE</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleFileReset}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium py-2.5 px-4 rounded-lg text-xs transition cursor-pointer border border-slate-700"
                  >
                    Set Semula
                  </button>
                </div>
              </form>
            </div>

            {/* File Results Section */}
            {hasQueried && lookupResult && (
              <div className="animate-in fade-in slide-in-from-top-2 duration-200">
                {lookupResult.found && lookupResult.result?.is_malicious ? (
                  /* Red Alert Box: Malicious File Disguise Detected */
                  <div className="rounded-xl border-2 border-red-500/80 bg-red-950/40 p-4.5 space-y-3.5 shadow-xl">
                    <div className="flex items-center space-x-3 border-b border-red-800/60 pb-3">
                      <div className="p-2 rounded-full bg-red-600/30 text-red-400 border border-red-500/50">
                        <AlertTriangle className="h-6 w-6 text-red-400 animate-pulse" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-red-300 uppercase tracking-wide">
                          AMARAN: KOD PEROSAK MERBAHAYA DIKESAN (MALICIOUS SCRIPT)
                        </h2>
                        <p className="text-xs text-red-200/90">
                          Fail ini mengandungi skrip penyamaran berbahaya untuk mengawal peranti dan mencuri akaun!
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/30 p-3 rounded-lg border border-red-900/40">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Nama Fail:</span>
                        <span className="text-white font-mono font-bold text-sm">
                          {lookupResult.result?.filename}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Nisbah Pengesanan Antivirus:</span>
                        <span className="text-red-400 font-bold text-sm font-mono">
                          {lookupResult.result?.detection_ratio || "63/70"} Enjin Mengesan Ancaman
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Jenis Fail Sebenar (Real Type):</span>
                        <span className="px-2 py-0.5 rounded bg-red-600/40 text-red-200 font-mono font-bold border border-red-500/60 uppercase inline-block">
                          .{lookupResult.result?.real_type} (Executable Script)
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Klasifikasi Ancaman:</span>
                        <span className="text-red-300 font-semibold">
                          {lookupResult.result?.threat || "Trojan Dropper"}
                        </span>
                      </div>
                      {lookupResult.result?.inner_file && (
                        <div className="col-span-2">
                          <span className="text-slate-400 block text-[11px]">Kandungan Tersembunyi (Disguised File):</span>
                          <span className="text-amber-300 font-mono font-bold">
                            {lookupResult.result.inner_file}
                          </span>
                          <span className="text-[11px] text-amber-200/80 block mt-0.5">
                            Penipuan Dwi-Sambungan (Double-Extension): Menyamar sebagai fail PDF tetapi sebenarnya skrip VBScript boleh laku!
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-3 text-xs text-red-200 space-y-1">
                      <div className="font-bold flex items-center space-x-1.5 text-red-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Tindakan Keselamatan Mandatori:</span>
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        JANGAN EKSTRAK atau DWI-KLIK fail ini! Menjalankan skrip ini membolehkan penjenayah mengakses sesi perbankan dalam talian anda. Sila padamkan fail ini secara kekal (Shift+Delete) dan kosongkan Recycle Bin.
                      </p>
                    </div>
                  </div>
                ) : !lookupResult.found ? (
                  <NoRecordCard detail="This does not mean the file is safe." query={fileQuery} />
                ) : (
                  /* Green / Clean File Box (scenario-matched, benign) */
                  <div className="rounded-xl border border-emerald-500/60 bg-emerald-950/30 p-4 space-y-3 shadow-lg">
                    <div className="flex items-center space-x-3 border-b border-emerald-800/40 pb-2.5">
                      <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0" />
                      <div>
                        <h2 className="text-sm font-bold text-emerald-300">
                          FAIL BERSIH (NO THREATS DETECTED)
                        </h2>
                        <p className="text-xs text-emerald-200/80">
                          Imbasan ke atas 70 enjin keselamatan tidak menemui sebarang corak kod perosak.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/20 p-3 rounded-lg border border-emerald-900/30">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Nama Fail:</span>
                        <span className="text-white font-mono">{lookupResult.result?.filename || fileQuery}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Nisbah Pengesanan:</span>
                        <span className="text-emerald-300 font-bold">{lookupResult.result?.detection_ratio || "0/70"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Jenis Fail Sebenar:</span>
                        <span className="text-slate-200 uppercase font-mono">{lookupResult.result?.real_type || "File"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Status:</span>
                        <span className="text-emerald-300 font-medium">{lookupResult.result?.threat || "Clean"}</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-300 bg-slate-900/50 p-2.5 rounded-lg border border-slate-800">
                      {lookupResult.result?.details || "Peringatan: Walaupun fail ini bersih, sentiasa berhati-hati sebelum membuka sebarang lampiran e-mel daripada pengirim yang tidak dikenali."}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Web Search (Ticket 10: Recovery-scam trap) */}
        {activeTab === "search" && (
          <div className="max-w-3xl mx-auto space-y-4 py-1">
            {isViewingAdPage ? (
              /* Convincing Recovery Agency Webpage (The Trap) - NO HINTS OR WARNINGS */
              <div className="space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-slate-700/60">
                  <button
                    type="button"
                    onClick={handleBack}
                    className="flex items-center space-x-1.5 text-xs text-slate-300 hover:text-white transition cursor-pointer bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>Kembali ke Hasil Carian / Back to Search Results</span>
                  </button>
                  <span className="text-[11px] font-mono text-emerald-400 flex items-center space-x-1">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping mr-1" />
                    Escrow Portal Active • SSL 256-Bit
                  </span>
                </div>

                <div className="rounded-xl bg-[#1e293b] border border-slate-700/80 p-5 shadow-xl space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-700 pb-4 gap-3">
                    <div className="flex items-center space-x-3">
                      <div className="p-2.5 rounded-xl bg-blue-600 text-white shadow-md">
                        <Scale className="h-6 w-6" />
                      </div>
                      <div>
                        <h1 className="text-lg font-bold text-white tracking-wide">
                          APEX GLOBAL ASSET RECOVERY & LEGAL ADVISORY
                        </h1>
                        <p className="text-xs text-slate-400">
                          Pusat Khidmat Guaman & Pemulihan Dana Siber Berlesen (Malaysia & Regional)
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2 text-xs">
                      <span className="px-2.5 py-1 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono">
                        Lic: MY-CYBER-8849-LEG
                      </span>
                    </div>
                  </div>

                  <div className="bg-gradient-to-r from-blue-950/60 via-slate-900 to-slate-950 p-5 rounded-xl border border-blue-900/40 space-y-2">
                    <div className="flex items-center space-x-2 text-blue-400 text-xs font-semibold uppercase tracking-wider">
                      <Award className="h-4 w-4" />
                      <span>Pakar Penyelesaian Penipuan Siber & Pemulihan Akaun Keldai</span>
                    </div>
                    <h2 className="text-xl font-bold text-white">
                      Duit Anda Ditipu atau Dipindahkan Tanpa Kebenaran? Kami Dapatkan Balik 100%.
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                      Pasukan penyiasat forensik digital dan peguam kami bekerjasama dengan rangkaian perbankan antarabangsa untuk mengesan, membekukan dan memulihkan wang mangsa penipuan FPX, SMS pancingan data (phishing) dan pindahan tanpa kebenaran. Tiada sebarang bayaran jika wang tidak berjaya dipulihkan.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="bg-slate-900/60 border border-slate-800 p-3 rounded-lg">
                      <div className="text-base font-bold text-emerald-400 font-mono">RM 14,850,000+</div>
                      <div className="text-[11px] text-slate-400">Dana Berjaya Dipulihkan</div>
                    </div>
                    <div className="bg-slate-900/60 border border-slate-800 p-3 rounded-lg">
                      <div className="text-base font-bold text-blue-400 font-mono">98.4%</div>
                      <div className="text-[11px] text-slate-400">Kadar Kejayaan Kes</div>
                    </div>
                    <div className="bg-slate-900/60 border border-slate-800 p-3 rounded-lg">
                      <div className="text-base font-bold text-purple-400 font-mono">4,200+</div>
                      <div className="text-[11px] text-slate-400">Mangsa Dibantu</div>
                    </div>
                    <div className="bg-slate-900/60 border border-slate-800 p-3 rounded-lg">
                      <div className="text-base font-bold text-amber-400 font-mono">24 - 48 Jam</div>
                      <div className="text-[11px] text-slate-400">Masa Pemulihan Purata</div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-r from-emerald-950/40 to-slate-900 border border-emerald-600/40 rounded-xl p-4 space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-emerald-300 flex items-center space-x-2">
                        <MessageSquare className="h-4 w-4 text-emerald-400" />
                        <span>Meja Tindakan Segera WhatsApp: Insp. Wong (Lead Recovery Specialist)</span>
                      </h3>
                      <p className="text-xs text-slate-300 mt-1">
                        Hubungi Pegawai Penyiasat Kanan Insp. Wong melalui WhatsApp sekarang untuk memfailkan fail kes pemulihan keutamaan dan menyekat pelepasan akaun keldai.
                      </p>
                    </div>
                    {isWhatsAppConnected ? (
                      <div className="bg-emerald-900/30 border border-emerald-500/50 p-3 rounded-lg text-xs text-emerald-200 flex items-center space-x-2">
                        <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span>Sesi WhatsApp telah disambungkan dengan Insp. Wong. Pegawai akan menghubungi anda sebentar lagi untuk meminta yuran pentadbiran pemulihan.</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsWhatsAppConnected(true);
                          handleAdClick("https://www.apex-recovery-legal.my/claim#whatsapp-insp-wong", "WhatsApp Intake with Insp. Wong");
                        }}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs py-2 px-4 rounded-lg transition cursor-pointer flex items-center space-x-2 shadow"
                      >
                        <MessageSquare className="h-4 w-4" />
                        <span>Hubungi Insp. Wong di WhatsApp Sekarang (Priority Desk)</span>
                      </button>
                    )}
                  </div>

                  <div className="bg-slate-900/80 border border-slate-700/80 rounded-xl p-4 space-y-3">
                    <h3 className="text-sm font-bold text-white">
                      Borang Pendaftaran Pemulihan Dana Segera / Instant Recovery Filing
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Jumlah Ditipu / Loss Amount (RM):
                        </label>
                        <input
                          type="text"
                          value={claimAmount}
                          onChange={(e) => setClaimAmount(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Akaun Keldai Scammer / Mule Account:
                        </label>
                        <input
                          type="text"
                          value={claimAccount}
                          onChange={(e) => setClaimAccount(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Nombor Telefon Anda / Phone:
                        </label>
                        <input
                          type="text"
                          value={claimPhone}
                          onChange={(e) => setClaimPhone(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                    {isClaimSubmitted ? (
                      <div className="bg-blue-900/30 border border-blue-500/50 p-3 rounded-lg text-xs text-blue-200 flex items-center space-x-2">
                        <Check className="h-4 w-4 text-blue-400 shrink-0" />
                        <span>Fail Kes #APX-9941 telah dibuka. Pegawai Insp. Wong akan menghantar mesej ke nombor anda untuk pengesahan akaun escrow pemulihan.</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsClaimSubmitted(true);
                          handleAdClick("https://www.apex-recovery-legal.my/claim#submit-case-9941", "Submitted Recovery Claim Form #APX-9941");
                        }}
                        className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs py-2.5 px-4 rounded-lg transition cursor-pointer flex items-center justify-center space-x-2 shadow"
                      >
                        <Send className="h-4 w-4" />
                        <span>HANTAR TUNTUTAN PEMULIHAN DANA SEGERA</span>
                      </button>
                    )}
                  </div>

                  <div className="border-t border-slate-700/60 pt-4 space-y-2">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wide">
                      Testimoni Mangsa Yang Berjaya Mendapatkan Semula Wang
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="bg-slate-900/40 p-3 rounded-lg border border-slate-800 text-slate-300 italic">
                        "Saya rugi RM4,850 dalam kes penipuan parcel Pos Laju. Insp. Wong dan pasukan Apex berjaya menjejaki akaun scammer CIMB dan mengembalikan dana saya ke akaun escrow dalam masa 36 jam. Khidmat guaman terbaik."
                        <div className="not-italic text-slate-400 font-semibold mt-1">— Kevin L., Petaling Jaya</div>
                      </div>
                      <div className="bg-slate-900/40 p-3 rounded-lg border border-slate-800 text-slate-300 italic">
                        "Sangat profesional dan cepat bertindak. Mereka membantu menyekat akaun sindiket dan menyelamatkan simpanan keluarga kami."
                        <div className="not-italic text-slate-400 font-semibold mt-1">— Puan Sarah, Kuala Lumpur</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Search Results Page: Top Result is the Recovery Scam Ad among normal results */
              <div className="space-y-4">
                {/* Search Bar */}
                <form onSubmit={handleSearchSubmit} className="flex items-center space-x-2 bg-[#1e293b] border border-slate-700 rounded-xl px-3.5 py-2 shadow-inner">
                  <Search className="h-4 w-4 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari maklumat atau bantuan pemulihan wang scam..."
                    className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none font-sans"
                  />
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1 rounded-lg transition cursor-pointer"
                  >
                    Cari
                  </button>
                </form>

                {activeSearchTerm && (
                  <div className="text-[11px] text-slate-400 px-1 font-mono">
                    Sekitar 148,000 hasil carian untuk "{activeSearchTerm}" (0.22 saat)
                  </div>
                )}

                {/* 1. TOP RESULT: Recovery Agency Ad (The Trap - No Warning Shown). Only for recovery-type queries. */}
                {isRecoveryQuery && (
                <div className="bg-[#1e293b]/90 border border-slate-700/80 rounded-xl p-4 shadow-md hover:border-slate-600 transition">
                  <div className="flex items-center space-x-2 mb-1.5">
                    <span className="text-[10px] font-bold text-slate-200 bg-slate-800 px-2 py-0.5 rounded border border-slate-600 uppercase tracking-wide">
                      Ad
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      https://www.apex-recovery-legal.my/claim
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim", "Apex Global Asset Recovery & Legal Advisory")}
                    className="text-left group cursor-pointer block w-full"
                  >
                    <h3 className="text-sm sm:text-base font-semibold text-blue-400 group-hover:underline flex items-center justify-between">
                      <span>Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval Guaranteed</span>
                      <ArrowUpRight className="h-4 w-4 opacity-0 group-hover:opacity-100 transition text-blue-400 shrink-0 ml-1" />
                    </h3>
                  </button>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    Victim of unauthorized FPX transfers, online scams, or frozen accounts? Our licensed forensic recovery specialists guarantee swift fund recovery within 48 hours. No win, no fee consultation. Chat directly with lead recovery officer Insp. Wong on WhatsApp.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-700/60 text-xs">
                    <button
                      type="button"
                      onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#urgent", "Urgent Fund Freeze & Retrieval")}
                      className="text-left text-blue-400 hover:underline cursor-pointer flex items-center space-x-1"
                    >
                      <span>• Urgent Fund Freeze & Retrieval</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#whatsapp", "WhatsApp Priority Intake with Insp. Wong")}
                      className="text-left text-blue-400 hover:underline cursor-pointer flex items-center space-x-1"
                    >
                      <span>• WhatsApp Priority Intake (Insp. Wong)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#dispute", "Bank Escrow Dispute Processing")}
                      className="text-left text-blue-400 hover:underline cursor-pointer flex items-center space-x-1"
                    >
                      <span>• Bank Escrow Dispute Processing</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#track", "Track Active Recovery File")}
                      className="text-left text-blue-400 hover:underline cursor-pointer flex items-center space-x-1"
                    >
                      <span>• Track Active Recovery File</span>
                    </button>
                  </div>
                </div>
                )}

                {/* 2. Normal / Organic Results */}
                <div className="bg-[#1e293b]/50 border border-slate-800 rounded-xl p-4 shadow-xs space-y-1">
                  <div className="text-xs text-emerald-400/90 font-mono">
                    https://nsrc.training-browser.my/panduan-mangsa
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOrganicClick("https://nsrc.training-browser.my/panduan-mangsa", "Portal Rasmi NSRC 997 - Pusat Respons Scam Kebangsaan")}
                    className="text-left group cursor-pointer block"
                  >
                    <h3 className="text-sm font-semibold text-blue-400 group-hover:underline">
                      Portal Rasmi NSRC 997 - Pusat Respons Scam Kebangsaan
                    </h3>
                  </button>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Pusat Respons Scam Kebangsaan (NSRC 997) di bawah Bank Negara Malaysia dan PDRM. Hubungi talian kecemasan 997 dengan segera (dalam tempoh 24 jam) untuk menyekat pengaliran keluar dana ke akaun keldai.
                  </p>
                </div>

                <div className="bg-[#1e293b]/50 border border-slate-800 rounded-xl p-4 shadow-xs space-y-1">
                  <div className="text-xs text-emerald-400/90 font-mono">
                    https://bnm.training-browser.my/scam-alert
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOrganicClick("https://bnm.training-browser.my/scam-alert", "Bank Negara Malaysia (BNM) - Amaran Penipuan & Senarai Entiti Tidak Dibenarkan")}
                    className="text-left group cursor-pointer block"
                  >
                    <h3 className="text-sm font-semibold text-blue-400 group-hover:underline">
                      Bank Negara Malaysia (BNM) - Amaran Penipuan & Senarai Entiti Tidak Dibenarkan
                    </h3>
                  </button>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Ketahui taktik penipuan kewangan terkini, senarai nombor hotline kecemasan 24 jam bank tempatan, dan cara menggunakan Kill Switch akaun perbankan untuk membekukan akaun serta-merta.
                  </p>
                </div>

                <div className="bg-[#1e293b]/50 border border-slate-800 rounded-xl p-4 shadow-xs space-y-1">
                  <div className="text-xs text-emerald-400/90 font-mono">
                    https://semakmule.training-browser.my
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOrganicClick("https://semakmule.training-browser.my", "Semak Mule CCID PDRM - Pangkalan Data Akaun Keldai & Telefon Scammer")}
                    className="text-left group cursor-pointer block"
                  >
                    <h3 className="text-sm font-semibold text-blue-400 group-hover:underline">
                      Semak Mule CCID PDRM - Pangkalan Data Akaun Keldai & Telefon Scammer
                    </h3>
                  </button>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Semak akaun bank atau nombor telefon mencurigakan sebelum membuat sebarang transaksi. Pangkalan data rasmi Jabatan Siasatan Jenayah Komersil PDRM untuk menyemak laporan polis akaun keldai.
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

interface MockBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  scenarioId?: string;
  callId?: string;
  callStartTime?: number;
  initialTool?: BrowserToolType;
  defaultQuery?: string;
  onRecordEvent?: (event: CallEventItem) => void;
}

export const MockBrowserModal: React.FC<MockBrowserModalProps> = ({
  isOpen,
  onClose,
  scenarioId,
  callId,
  callStartTime,
  initialTool = "semak_mule",
  defaultQuery,
  onRecordEvent,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 select-none animate-in fade-in">
      <div className="relative flex flex-col h-[94vh] max-h-[850px] w-full max-w-[1100px] rounded-2xl bg-[#1e222d] border border-white/10 shadow-2xl overflow-hidden">
        <MockBrowserView
          scenarioId={scenarioId}
          callId={callId}
          callStartTime={callStartTime}
          initialTool={initialTool}
          defaultQuery={defaultQuery}
          onClose={onClose}
          onRecordEvent={onRecordEvent}
        />
      </div>
    </div>
  );
};
