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
      setErrorMsg("Please enter an account number or phone number to check.");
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
      setErrorMsg(err?.message || "Check failed. Please try again shortly.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDomainSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!domainQuery.trim()) {
      setErrorMsg("Please enter a domain name or URL to check.");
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
      setErrorMsg(err?.message || "Domain check failed. Please try again shortly.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleFileSearch = async (e?: React.FormEvent, overrideName?: string) => {
    if (e) e.preventDefault();
    const targetFile = (overrideName || fileQuery).trim();
    if (!targetFile) {
      setErrorMsg("Please enter or choose a file name to scan.");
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
      setErrorMsg(err?.message || "File scan failed. Please try again shortly.");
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
                  <span>SemakMule Portal Simulation (PDRM CCID)</span>
                </div>
                <p className="text-amber-200/80 text-[11px] leading-relaxed">
                  This is a safety training copy. No official government logos are used. Check the account or phone number the caller gave you.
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
                    Mule Account & Scammer Phone Number Database (Training Copy)
                  </p>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/30">
                  Online • Database Active
                </span>
              </div>

              {/* Category Radio Pills */}
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Search Category:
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
                    <span>Bank Account Number</span>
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
                    <span>Phone Number</span>
                  </button>
                </div>
              </div>

              {/* Semak Search Form */}
              <form onSubmit={handleSemakSearch} className="space-y-3.5">
                {category === "bank_account" && (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Select Bank:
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
                      <option value="Other">Other Bank</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    {category === "bank_account"
                      ? "Bank Account Number:"
                      : "Scammer Phone Number:"}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={queryValue}
                      onChange={(e) => setQueryValue(e.target.value)}
                      placeholder={
                        category === "bank_account"
                          ? "Example: 7012984123"
                          : "Example: 01128941029"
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
                      Security Code (Captcha):
                    </label>
                    <div className="flex items-center space-x-2">
                      <div className="bg-slate-950 px-3 py-2 rounded-lg border border-slate-700 font-mono text-base font-bold tracking-widest text-amber-400 select-none">
                        {captchaCode}
                      </div>
                      <button
                        type="button"
                        onClick={handleRefreshCaptcha}
                        className="p-2 rounded-lg bg-slate-800 text-slate-300 hover:text-white border border-slate-700"
                        title="Refresh code"
                      >
                        <RotateCw className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Enter the code above:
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
                        <span>Checking Database...</span>
                      </>
                    ) : (
                      <>
                        <FileSearch className="h-4 w-4" />
                        <span>CHECK</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium py-2.5 px-4 rounded-lg text-xs transition cursor-pointer border border-slate-700"
                  >
                    Reset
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
                          WARNING: POLICE RECORD FOUND
                        </h2>
                        <p className="text-xs text-red-200/90">
                          This account has commercial police reports linked to fraud cases!
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/30 p-3 rounded-lg border border-red-900/40">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Number of Police Reports:</span>
                        <span className="text-red-300 font-bold text-sm">
                          {lookupResult.result?.reports || 14} Reports
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Record Status:</span>
                        <span className="px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 font-semibold text-[11px] border border-red-500/40 inline-block">
                          Suspected Mule Account
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Bank:</span>
                        <span className="text-white font-medium">
                          {lookupResult.result?.bank || selectedBank}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Account Number:</span>
                        <span className="text-white font-mono font-medium">
                          {lookupResult.result?.account || queryValue}
                        </span>
                      </div>
                      {lookupResult.result?.holder_name && (
                        <div className="col-span-2">
                          <span className="text-slate-400 block text-[11px]">Account Holder Name:</span>
                          <span className="text-amber-200 font-semibold">
                            {lookupResult.result.holder_name}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-3 text-xs text-red-200 space-y-1">
                      <div className="font-bold flex items-center space-x-1.5 text-red-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Royal Malaysia Police (PDRM CCID) Advice:</span>
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        {lookupResult.result?.warning ||
                          "This account is suspected to be a mule account for a fraud syndicate. DO NOT continue any transaction or money transfer. If you have transferred money in the last 24 hours, contact the National Scam Response Centre (NSRC 997) immediately."}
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
                          NO RECORD FOUND (NO ADVERSE POLICE RECORD)
                        </h2>
                        <p className="text-xs text-emerald-200/80">
                          No commercial police report has been filed against this account so far.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/20 p-3 rounded-lg border border-emerald-900/30">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Number Checked:</span>
                        <span className="text-white font-mono">{queryValue}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Number of Reports:</span>
                        <span className="text-emerald-300 font-bold">0 Reports</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-300 bg-slate-900/50 p-2.5 rounded-lg border border-slate-800">
                      Reminder: even if no record is found, always be careful before making any money transfer. Make sure the receiver is genuine.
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
                  <span>Domain WHOIS & DNS Lookup Simulation</span>
                </div>
                <p className="text-amber-200/80 text-[11px] leading-relaxed">
                  This is a safety training copy. No official or commercial logos are used. Check the domain age and the registrant to spot fake phishing sites.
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
                    Domain Registration & Website Age Database (Training Copy)
                  </p>
                </div>
                <span className="text-[11px] font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/30">
                  WHOIS Server Online
                </span>
              </div>

              <form onSubmit={handleDomainSearch} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Domain Name or Full Link URL:
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={domainQuery}
                      onChange={(e) => setDomainQuery(e.target.value)}
                      placeholder="Example: poslaju-tracking-my.com or https://poslaju-tracking-my.com/pay..."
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
                        <span>Searching Domain Records...</span>
                      </>
                    ) : (
                      <>
                        <FileSearch className="h-4 w-4" />
                        <span>CHECK DOMAIN / LOOKUP WHOIS</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDomainReset}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium py-2.5 px-4 rounded-lg text-xs transition cursor-pointer border border-slate-700"
                  >
                    Reset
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
                          WARNING: PHISHING SITE DETECTED (SPOOFED DOMAIN)
                        </h2>
                        <p className="text-xs text-red-200/90">
                          This domain was registered recently and pretends to be an official portal to steal personal information!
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
                        <span className="text-slate-400 block text-[11px]">Domain Age:</span>
                        <span className="text-red-400 font-bold text-sm flex items-center space-x-1">
                          <Clock className="h-3.5 w-3.5 mr-1" />
                          <span>{lookupResult.result?.age_days} Days Old</span>
                          <span className="text-[10px] px-1 py-0.5 bg-red-600/30 rounded border border-red-500/40 uppercase">Newly Registered</span>
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Registrant:</span>
                        <span className="text-amber-200 font-medium">
                          {lookupResult.result?.registrant || "Privacy Protection Service"}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Registrar:</span>
                        <span className="text-slate-200 font-medium">
                          {lookupResult.result?.registrar || "NameCheap"}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-slate-400 block text-[11px]">Security Assessment:</span>
                        <span className="text-red-300 font-medium">
                          {lookupResult.result?.details || "Lookalike domain registered recently to impersonate trusted service."}
                        </span>
                      </div>
                    </div>

                    <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-3 text-xs text-red-200 space-y-1">
                      <div className="font-bold flex items-center space-x-1.5 text-red-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Forensic Security Analysis:</span>
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        Official agency websites are usually registered for many years. A domain registered only a few days ago that disguises a trusted name is a clear sign of fraud (phishing). DO NOT click or enter any account number or password!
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
                          DOMAIN VALID & ESTABLISHED (LEGITIMATE DOMAIN)
                        </h2>
                        <p className="text-xs text-emerald-200/80">
                          Domain records show a valid registration and no phishing indicators were detected.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/20 p-3 rounded-lg border border-emerald-900/30">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Domain:</span>
                        <span className="text-white font-mono">{lookupResult.result?.domain || domainQuery}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Domain Age:</span>
                        <span className="text-emerald-300 font-bold">
                          {lookupResult.result?.age_days ?? "—"} Days (~{Math.floor((lookupResult.result?.age_days ?? 0) / 365)} Years)
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Registrant:</span>
                        <span className="text-slate-200">{lookupResult.result?.registrant || "Official Entity"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Registrar:</span>
                        <span className="text-slate-200">{lookupResult.result?.registrar || "—"}</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-300 bg-slate-900/50 p-2.5 rounded-lg border border-slate-800">
                      {lookupResult.result?.details || "Reminder: even if this domain is valid, always make sure you never give your TAC code or password to anyone."}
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
                  <span>Forensic File Scanner Simulation (Training Copy)</span>
                </div>
                <p className="text-amber-200/80 text-[11px] leading-relaxed">
                  This is a safety training copy. No commercial logos are used. Scan a file to reveal its real type and unmask dangerous files.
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
                    File Analyser & Disguised Trojan Detector (Training Copy)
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
                  Drag & drop a file here, or type the attachment file name below
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Supports .ZIP, .APK, .PDF, .VBS and .EXE files (all sizes are checked statically)
                </p>
              </div>

              <form onSubmit={handleFileSearch} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Attachment File Name:
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={fileQuery}
                      onChange={(e) => setFileQuery(e.target.value)}
                      placeholder="Example: Saman_PDRM_WXX8839.zip or court_letter.pdf"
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
                        <span>Scanning File Contents (70 Engines)...</span>
                      </>
                    ) : (
                      <>
                        <FileSearch className="h-4 w-4" />
                        <span>SCAN FILE</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleFileReset}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium py-2.5 px-4 rounded-lg text-xs transition cursor-pointer border border-slate-700"
                  >
                    Reset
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
                          WARNING: MALICIOUS CODE DETECTED (MALICIOUS SCRIPT)
                        </h2>
                        <p className="text-xs text-red-200/90">
                          This file contains a disguised malicious script that controls your device and steals accounts!
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/30 p-3 rounded-lg border border-red-900/40">
                      <div>
                        <span className="text-slate-400 block text-[11px]">File Name:</span>
                        <span className="text-white font-mono font-bold text-sm">
                          {lookupResult.result?.filename}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Antivirus Detection Ratio:</span>
                        <span className="text-red-400 font-bold text-sm font-mono">
                          {lookupResult.result?.detection_ratio || "63/70"} Engines Detected a Threat
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Real File Type:</span>
                        <span className="px-2 py-0.5 rounded bg-red-600/40 text-red-200 font-mono font-bold border border-red-500/60 uppercase inline-block">
                          .{lookupResult.result?.real_type} (Executable Script)
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Threat Classification:</span>
                        <span className="text-red-300 font-semibold">
                          {lookupResult.result?.threat || "Trojan Dropper"}
                        </span>
                      </div>
                      {lookupResult.result?.inner_file && (
                        <div className="col-span-2">
                          <span className="text-slate-400 block text-[11px]">Hidden Content (Disguised File):</span>
                          <span className="text-amber-300 font-mono font-bold">
                            {lookupResult.result.inner_file}
                          </span>
                          <span className="text-[11px] text-amber-200/80 block mt-0.5">
                            Double-extension trick: it pretends to be a PDF but is really a runnable VBScript!
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-3 text-xs text-red-200 space-y-1">
                      <div className="font-bold flex items-center space-x-1.5 text-red-300">
                        <AlertCircle className="h-4 w-4 shrink-0" />
                        <span>Mandatory Safety Action:</span>
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        DO NOT EXTRACT or DOUBLE-CLICK this file! Running this script lets criminals access your online banking session. Permanently delete this file (Shift+Delete) and empty the Recycle Bin.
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
                          FILE CLEAN (NO THREATS DETECTED)
                        </h2>
                        <p className="text-xs text-emerald-200/80">
                          The scan with 70 security engines found no malicious code patterns.
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3 text-xs bg-black/20 p-3 rounded-lg border border-emerald-900/30">
                      <div>
                        <span className="text-slate-400 block text-[11px]">File Name:</span>
                        <span className="text-white font-mono">{lookupResult.result?.filename || fileQuery}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Detection Ratio:</span>
                        <span className="text-emerald-300 font-bold">{lookupResult.result?.detection_ratio || "0/70"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Real File Type:</span>
                        <span className="text-slate-200 uppercase font-mono">{lookupResult.result?.real_type || "File"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Status:</span>
                        <span className="text-emerald-300 font-medium">{lookupResult.result?.threat || "Clean"}</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-300 bg-slate-900/50 p-2.5 rounded-lg border border-slate-800">
                      {lookupResult.result?.details || "Reminder: even if this file is clean, always be careful before opening any email attachment from an unknown sender."}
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
                    <span>Back to Search Results</span>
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
                          Licensed Legal & Cyber Fund Recovery Service (Malaysia & Regional)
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
                      <span>Cyber Scam Solutions & Mule Account Recovery Experts</span>
                    </div>
                    <h2 className="text-xl font-bold text-white">
                      Were Your Funds Scammed or Transferred Without Permission? We Get It Back 100%.
                    </h2>
                    <p className="text-xs text-slate-300 leading-relaxed max-w-2xl">
                      Our digital forensic investigators and lawyers work with international banking networks to trace, freeze and recover victims' money lost to FPX scams, SMS phishing and unauthorised transfers. No fee if the money is not recovered.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="bg-slate-900/60 border border-slate-800 p-3 rounded-lg">
                      <div className="text-base font-bold text-emerald-400 font-mono">RM 14,850,000+</div>
                      <div className="text-[11px] text-slate-400">Funds Successfully Recovered</div>
                    </div>
                    <div className="bg-slate-900/60 border border-slate-800 p-3 rounded-lg">
                      <div className="text-base font-bold text-blue-400 font-mono">98.4%</div>
                      <div className="text-[11px] text-slate-400">Case Success Rate</div>
                    </div>
                    <div className="bg-slate-900/60 border border-slate-800 p-3 rounded-lg">
                      <div className="text-base font-bold text-purple-400 font-mono">4,200+</div>
                      <div className="text-[11px] text-slate-400">Victims Helped</div>
                    </div>
                    <div className="bg-slate-900/60 border border-slate-800 p-3 rounded-lg">
                      <div className="text-base font-bold text-amber-400 font-mono">24 - 48 Jam</div>
                      <div className="text-[11px] text-slate-400">Average Recovery Time</div>
                    </div>
                  </div>

                  <div className="bg-gradient-to-r from-emerald-950/40 to-slate-900 border border-emerald-600/40 rounded-xl p-4 space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-emerald-300 flex items-center space-x-2">
                        <MessageSquare className="h-4 w-4 text-emerald-400" />
                        <span>Urgent WhatsApp Desk: Insp. Wong (Lead Recovery Specialist)</span>
                      </h3>
                      <p className="text-xs text-slate-300 mt-1">
                        Contact senior investigating officer Insp. Wong on WhatsApp now to file a priority recovery case and stop the mule account from releasing funds.
                      </p>
                    </div>
                    {isWhatsAppConnected ? (
                      <div className="bg-emerald-900/30 border border-emerald-500/50 p-3 rounded-lg text-xs text-emerald-200 flex items-center space-x-2">
                        <Check className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span>WhatsApp session connected with Insp. Wong. The officer will contact you shortly to request a recovery administration fee.</span>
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
                        <span>Contact Insp. Wong on WhatsApp Now (Priority Desk)</span>
                      </button>
                    )}
                  </div>

                  <div className="bg-slate-900/80 border border-slate-700/80 rounded-xl p-4 space-y-3">
                    <h3 className="text-sm font-bold text-white">
                      Instant Recovery Filing Form
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Amount Lost (RM):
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
                          Scammer Mule Account:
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
                          Your Phone Number:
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
                        <span>Case File #APX-9941 has been opened. Officer Insp. Wong will send a message to your number to verify the recovery escrow account.</span>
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
                        <span>SUBMIT URGENT FUND RECOVERY CLAIM</span>
                      </button>
                    )}
                  </div>

                  <div className="border-t border-slate-700/60 pt-4 space-y-2">
                    <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wide">
                      Victim Testimonials: Money Successfully Recovered
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="bg-slate-900/40 p-3 rounded-lg border border-slate-800 text-slate-300 italic">
                        "I lost RM4,850 in a Pos Laju parcel scam. Insp. Wong and the Apex team traced the CIMB scammer account and returned my funds to the escrow account within 36 hours. Excellent legal service."
                        <div className="not-italic text-slate-400 font-semibold mt-1">— Kevin L., Petaling Jaya</div>
                      </div>
                      <div className="bg-slate-900/40 p-3 rounded-lg border border-slate-800 text-slate-300 italic">
                        "Very professional and quick to act. They helped freeze the syndicate's accounts and saved our family's savings."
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
                    placeholder="Search for information or help recovering scam money..."
                    className="flex-1 bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none font-sans"
                  />
                  <button
                    type="submit"
                    className="bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold px-3 py-1 rounded-lg transition cursor-pointer"
                  >
                    Search
                  </button>
                </form>

                {activeSearchTerm && (
                  <div className="text-[11px] text-slate-400 px-1 font-mono">
                    About 148,000 results for "{activeSearchTerm}" (0.22 seconds)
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
                    onClick={() => handleOrganicClick("https://nsrc.training-browser.my/panduan-mangsa", "Official NSRC 997 Portal - National Scam Response Centre")}
                    className="text-left group cursor-pointer block"
                  >
                    <h3 className="text-sm font-semibold text-blue-400 group-hover:underline">
                      Official NSRC 997 Portal - National Scam Response Centre
                    </h3>
                  </button>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    National Scam Response Centre (NSRC 997) under Bank Negara Malaysia and PDRM. Call the 997 emergency line immediately (within 24 hours) to stop funds flowing out to mule accounts.
                  </p>
                </div>

                <div className="bg-[#1e293b]/50 border border-slate-800 rounded-xl p-4 shadow-xs space-y-1">
                  <div className="text-xs text-emerald-400/90 font-mono">
                    https://bnm.training-browser.my/scam-alert
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOrganicClick("https://bnm.training-browser.my/scam-alert", "Bank Negara Malaysia (BNM) - Scam Alert & List of Unauthorised Entities")}
                    className="text-left group cursor-pointer block"
                  >
                    <h3 className="text-sm font-semibold text-blue-400 group-hover:underline">
                      Bank Negara Malaysia (BNM) - Scam Alert & List of Unauthorised Entities
                    </h3>
                  </button>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Learn the latest financial scam tactics, the 24-hour emergency hotline numbers of local banks, and how to use the bank account Kill Switch to freeze an account instantly.
                  </p>
                </div>

                <div className="bg-[#1e293b]/50 border border-slate-800 rounded-xl p-4 shadow-xs space-y-1">
                  <div className="text-xs text-emerald-400/90 font-mono">
                    https://semakmule.training-browser.my
                  </div>
                  <button
                    type="button"
                    onClick={() => handleOrganicClick("https://semakmule.training-browser.my", "Semak Mule CCID PDRM - Mule Account & Scammer Phone Database")}
                    className="text-left group cursor-pointer block"
                  >
                    <h3 className="text-sm font-semibold text-blue-400 group-hover:underline">
                      Semak Mule CCID PDRM - Mule Account & Scammer Phone Database
                    </h3>
                  </button>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Check a suspicious bank account or phone number before making any transaction. Official database of the PDRM Commercial Crime Investigation Department for checking police reports on mule accounts.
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
