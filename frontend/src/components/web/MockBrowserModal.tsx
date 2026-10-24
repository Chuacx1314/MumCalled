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
  Clock,
  UploadCloud,
} from "lucide-react";
import { lookupTrainingTool, type ToolLookupResponse } from "../../services/api";

export type BrowserToolType = "semak_mule" | "domain_lookup" | "file_scan" | "search";

interface MockBrowserProps {
  scenarioId?: string;
  initialTool?: BrowserToolType;
  defaultQuery?: string;
  onClose?: () => void;
  className?: string;
}

export const MockBrowserView: React.FC<MockBrowserProps> = ({
  scenarioId = "pos_laju_fpx",
  initialTool = "semak_mule",
  defaultQuery = "",
  onClose,
  className = "",
}) => {
  const [activeTab, setActiveTab] = useState<BrowserToolType>(initialTool);
  const [urlInput, setUrlInput] = useState<string>("https://semakmule.rmp.gov.my/training");

  // Semak Mule Form State
  const [category, setCategory] = useState<"bank_account" | "phone_number">("bank_account");
  const [selectedBank, setSelectedBank] = useState<string>("CIMB Bank");
  const [queryValue, setQueryValue] = useState<string>(initialTool === "semak_mule" ? defaultQuery : "");
  const [captchaCode, setCaptchaCode] = useState<string>("4829");
  const [captchaInput, setCaptchaInput] = useState<string>("4829");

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
    if (tool === "semak_mule") {
      setUrlInput("https://semakmule.rmp.gov.my/training");
    } else if (tool === "domain_lookup") {
      setUrlInput("https://whois.domain-lookup.my/training");
    } else if (tool === "file_scan") {
      setUrlInput("https://filescan.virustotal-replica.my/training");
    } else {
      setUrlInput("https://search.training-browser.my/");
    }
  };

  const handleRefreshCaptcha = () => {
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    setCaptchaCode(code);
    setCaptchaInput(code);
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

    try {
      const res = await lookupTrainingTool({
        tool_name: "semak_mule",
        input: queryValue.trim(),
        scenario_id: scenarioId,
      });
      setLookupResult(res);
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
          <button className="p-1 rounded hover:bg-white/5 hover:text-white transition" title="Back">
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
          <span>File Scanner (VirusTotal)</span>
        </button>
        <button
          onClick={() => handleSelectTab("search")}
          className={`flex items-center space-x-1 px-2 py-0.5 rounded hover:bg-white/10 transition cursor-pointer ${
            activeTab === "search" ? "bg-white/10 text-amber-300 font-semibold" : ""
          }`}
        >
          <Search className="h-3 w-3 text-amber-400" />
          <span>Google Search</span>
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
                          {lookupResult.result?.age_days || 1825} Hari (~{Math.floor((lookupResult.result?.age_days || 1825) / 365)} Tahun)
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Pendaftar (Registrant):</span>
                        <span className="text-slate-200">{lookupResult.result?.registrant || "Official Entity"}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Syarikat Pendaftar (Registrar):</span>
                        <span className="text-slate-200">{lookupResult.result?.registrar || "MarkMonitor Inc."}</span>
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

        {/* Tab 3: File Scanner (VirusTotal replica) Training Copy */}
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
                  <span>Simulasi Pengimbas Fail Forensik (VirusTotal Replica)</span>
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
                ) : (
                  /* Green / Clean File Box */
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

        {/* Tab 4: Web Search (Ready for Ticket 10) */}
        {activeTab === "search" && (
          <div className="max-w-2xl mx-auto space-y-4">
            <div className="rounded-xl bg-[#1e293b] border border-slate-700/60 p-4 text-center space-y-2">
              <Search className="h-10 w-10 text-amber-400 mx-auto" />
              <h2 className="text-sm font-bold text-white">Latihan Carian Web</h2>
              <p className="text-xs text-slate-400">
                Enjin carian latihan untuk mengesan perangkap sindiket pemulihan wang (recovery scam).
              </p>
            </div>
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
  initialTool?: BrowserToolType;
  defaultQuery?: string;
}

export const MockBrowserModal: React.FC<MockBrowserModalProps> = ({
  isOpen,
  onClose,
  scenarioId,
  initialTool = "semak_mule",
  defaultQuery,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 select-none animate-in fade-in">
      <div className="relative flex flex-col h-[94vh] max-h-[850px] w-full max-w-[1100px] rounded-2xl bg-[#1e222d] border border-white/10 shadow-2xl overflow-hidden">
        <MockBrowserView
          scenarioId={scenarioId}
          initialTool={initialTool}
          defaultQuery={defaultQuery}
          onClose={onClose}
        />
      </div>
    </div>
  );
};
