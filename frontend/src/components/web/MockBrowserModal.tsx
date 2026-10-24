import React, { useEffect, useState } from "react";
import {
  Globe,
  ArrowLeft,
  RotateCw,
  Shield,
  Search,
  FileCode,
  X,
  AlertTriangle,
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

/* Page-area tokens (light "website" look). Set as CSS vars on the page area; each tool sets its own --accent. */
const PAGE_VARS = {
  "--page-bg": "#ffffff",
  "--page-section": "#f5f6f8",
  "--page-border": "#d6dae1",
  "--page-ink": "#1b2230",
  "--page-muted": "#4a5466",
} as React.CSSProperties;

const TOOL_ACCENT: Record<BrowserToolType, string> = {
  semak_mule: "#1f3a68",
  domain_lookup: "#0f5f5f",
  file_scan: "#4a3d8a",
  search: "#1a4fd6",
};

const TOOL_TABS: { tool: BrowserToolType; label: string }[] = [
  { tool: "semak_mule", label: "Semak Mule" },
  { tool: "domain_lookup", label: "Domain WHOIS" },
  { tool: "file_scan", label: "File Scanner" },
  { tool: "search", label: "Search" },
];

/* Visible focus rings (2px, offset 2px). Page uses the tool accent; the dark chrome uses a light blue. */
const FOCUS_PAGE =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)]";
const FOCUS_CHROME =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

const PANEL = "rounded border border-[var(--page-border)] bg-[var(--page-section)] p-4 space-y-3.5";
const FIELD_LABEL = "block text-sm font-semibold text-[var(--page-ink)] mb-1";
const FIELD_INPUT = `w-full rounded border border-[var(--page-border)] bg-white px-3 py-2 text-[15px] text-[var(--page-ink)] placeholder:text-[var(--page-muted)] ${FOCUS_PAGE}`;
const BTN_PRIMARY = `rounded bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-white cursor-pointer disabled:opacity-50 ${FOCUS_PAGE}`;
const BTN_SECONDARY = `rounded border border-[var(--page-border)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--page-ink)] cursor-pointer ${FOCUS_PAGE}`;
const RESULT_CARD = "rounded border border-[var(--page-border)] bg-[var(--page-section)] p-4 space-y-3";
const RESULT_HEADER = "flex items-center gap-3 border-b border-[var(--page-border)] pb-2.5";
const RESULT_TITLE = "text-[20px] font-semibold text-[var(--page-ink)]";
const RESULT_GRID = "grid grid-cols-2 gap-3 rounded border border-[var(--page-border)] bg-white p-3 text-sm";
const RESULT_LABEL = "block text-xs text-[var(--page-muted)]";
const RESULT_NOTE = "rounded border border-[var(--page-border)] bg-white p-2.5 text-sm text-[var(--page-ink)]";
const ERROR_BOX = "flex items-center gap-2 rounded border border-red-700/40 bg-red-50 p-2.5 text-sm text-red-900";

/* Neutral card for unknown inputs: amber, never a green "safe" verdict */
const NoRecordCard: React.FC<{ detail: string; query: string }> = ({ detail, query }) => (
  <div className="rounded border border-[#c9a227] bg-[#fff7e0] p-4 space-y-3" data-testid="no-record-card">
    <div className="flex items-center gap-3 border-b border-[#e6d28a] pb-2.5">
      <AlertTriangle className="h-6 w-6 text-[#5c4400] shrink-0" aria-hidden="true" />
      <div>
        <h2 className="text-[20px] font-semibold text-[#1b2230]">No record in this training copy.</h2>
        <p className="text-sm text-[#5c4400]">{detail}</p>
      </div>
    </div>
    <div className="rounded border border-[var(--page-border)] bg-white p-3 text-sm">
      <span className="block text-xs text-[var(--page-muted)]">Input:</span>
      <span className="font-mono text-[var(--page-ink)] break-all">{query}</span>
    </div>
  </div>
);

/* Shows a backend field as returned, or "Not in record" only when the backend sent nothing (null, undefined, "").
   0 is a real value and shows as 0. Optional format adds a unit, e.g. 2 -> "2 Days Old". */
const recordValue = (value: unknown, format?: (v: any) => string): string => {
  if (value === undefined || value === null || value === "") return "Not in record";
  return format ? format(value) : String(value);
};

/* File scanner headline built only from the detection count, e.g. "63/70 engines flagged this file" */
const engineHeadline = (ratio: unknown): string | null => {
  const match = typeof ratio === "string" ? ratio.match(/^\s*(\d+)\s*\/\s*(\d+)/) : null;
  return match ? `${match[1]}/${match[2]} engines flagged this file` : null;
};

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
    setLookupResult(null);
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
    setLookupResult(null);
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
    setLookupResult(null);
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
    <div
      className={`flex flex-col h-full w-full bg-[#1e222d] text-gray-200 overflow-hidden font-sans select-text ${className}`}
      /* Keys typed in the browser must not reach window-level listeners (e.g. the 997 dialer keypad).
         Escape is let through so the modal can close. */
      onKeyDown={(e) => {
        if (e.key !== "Escape") e.stopPropagation();
      }}
    >
      {/* Chrome: one slim row of tabs and the address field (app's dark frame) */}
      <div className="flex items-center gap-2 bg-[#13161c] px-2 py-1.5 border-b border-black/40 shrink-0">
        <div role="tablist" aria-label="Training tools" className="flex items-center gap-0.5 shrink-0 overflow-x-auto no-scrollbar">
          {TOOL_TABS.map(({ tool, label }) => {
            const active = activeTab === tool;
            return (
              <button
                key={tool}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleSelectTab(tool)}
                style={{ borderBottomColor: active ? TOOL_ACCENT[tool] : "transparent" }}
                className={`shrink-0 whitespace-nowrap rounded-t border-b-2 px-3 py-1.5 text-xs font-medium cursor-pointer transition ${FOCUS_CHROME} ${
                  active ? "bg-white text-[#1b2230]" : "text-gray-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {isViewingAdPage && (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Back"
            title="Back"
            className={`shrink-0 p-1 rounded text-gray-400 hover:bg-white/10 hover:text-white transition cursor-pointer ${FOCUS_CHROME}`}
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            if (activeTab === "semak_mule" && queryValue) {
              handleSemakSearch();
            } else if (activeTab === "domain_lookup" && domainQuery) {
              handleDomainSearch();
            } else if (activeTab === "file_scan" && fileQuery) {
              handleFileSearch();
            }
          }}
          aria-label="Reload"
          title="Reload"
          className={`shrink-0 p-1 rounded text-gray-400 hover:bg-white/10 hover:text-white transition cursor-pointer ${FOCUS_CHROME}`}
        >
          <RotateCw className={`h-3.5 w-3.5 ${isLoading ? "motion-safe:animate-spin text-blue-400" : ""}`} aria-hidden="true" />
        </button>

        <div className="flex flex-1 min-w-0 items-center rounded border border-white/10 bg-[#0d1015] px-3 py-1 text-xs font-mono text-gray-300">
          <Globe className="h-3 w-3 mr-2 shrink-0 text-gray-400" aria-hidden="true" />
          <span className="truncate">{urlInput}</span>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close browser"
            title="Close Browser"
            className={`shrink-0 p-1 rounded text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer ${FOCUS_CHROME}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* One training ribbon, directly under the chrome, on every tool */}
      <div role="note" className="shrink-0 border-b border-[#d6dae1] bg-[#fff7e0] px-3 py-1 text-xs font-semibold text-[#5c4400]">
        Training copy. Not a real government website.
      </div>

      {/* Web page area: always a plain light website */}
      <div
        className="flex-1 overflow-y-auto bg-[var(--page-bg)] p-3 text-[15px] leading-normal text-[var(--page-ink)] sm:p-5"
        style={{ ...PAGE_VARS, "--accent": TOOL_ACCENT[activeTab] } as React.CSSProperties}
      >
        {activeTab === "semak_mule" && (
          <div className="max-w-2xl mx-auto space-y-4">
            <section className={PANEL}>
              <header className="border-b border-[var(--page-border)] pb-3">
                <h1 className="flex items-center gap-2 text-[22px] font-semibold text-[var(--accent)]">
                  <Shield className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>SEMAKMULE</span>
                </h1>
                <p className="text-sm text-[var(--page-muted)]">
                  Mule Account & Scammer Phone Number Database (Training Copy)
                </p>
              </header>

              {/* Category choice */}
              <div>
                <label className={FIELD_LABEL}>Search Category:</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setCategory("bank_account")}
                    className={`py-2 px-3 rounded border text-sm font-semibold cursor-pointer flex items-center justify-center gap-2 ${FOCUS_PAGE} ${
                      category === "bank_account"
                        ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                        : "bg-white border-[var(--page-border)] text-[var(--page-ink)]"
                    }`}
                  >
                    <Building2 className="h-4 w-4" aria-hidden="true" />
                    <span>Bank Account Number</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCategory("phone_number")}
                    className={`py-2 px-3 rounded border text-sm font-semibold cursor-pointer flex items-center justify-center gap-2 ${FOCUS_PAGE} ${
                      category === "phone_number"
                        ? "bg-[var(--accent)] border-[var(--accent)] text-white"
                        : "bg-white border-[var(--page-border)] text-[var(--page-ink)]"
                    }`}
                  >
                    <User className="h-4 w-4" aria-hidden="true" />
                    <span>Phone Number</span>
                  </button>
                </div>
              </div>

              {/* Semak Search Form */}
              <form onSubmit={handleSemakSearch} className="space-y-3.5">
                {category === "bank_account" && (
                  <div>
                    <label className={FIELD_LABEL}>Select Bank:</label>
                    <select
                      value={selectedBank}
                      onChange={(e) => setSelectedBank(e.target.value)}
                      className={`w-full rounded border border-[var(--page-border)] bg-white px-3 py-2 text-sm text-[var(--page-ink)] ${FOCUS_PAGE}`}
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
                  <label className={FIELD_LABEL}>
                    {category === "bank_account" ? "Bank Account Number:" : "Scammer Phone Number:"}
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={queryValue}
                      onChange={(e) => setQueryValue(e.target.value)}
                      placeholder={category === "bank_account" ? "Enter account number" : "Enter phone number"}
                      className={`${FIELD_INPUT} pr-10 font-mono`}
                    />
                    <Hash className="absolute right-3 top-3 h-4 w-4 text-[var(--page-muted)]" aria-hidden="true" />
                  </div>
                </div>

                {/* Captcha */}
                <div className="grid grid-cols-2 gap-3 items-end">
                  <div>
                    <label className={FIELD_LABEL}>Security Code (Captcha):</label>
                    <div className="flex items-center gap-2">
                      <div className="rounded border border-[var(--page-border)] bg-white px-3 py-2 font-mono text-base font-bold tracking-widest text-[var(--page-ink)] select-none">
                        {captchaCode}
                      </div>
                      <button
                        type="button"
                        onClick={handleRefreshCaptcha}
                        className={`rounded border border-[var(--page-border)] bg-white p-2 text-[var(--page-ink)] cursor-pointer ${FOCUS_PAGE}`}
                        title="Refresh code"
                        aria-label="Refresh code"
                      >
                        <RotateCw className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className={FIELD_LABEL}>Enter the code above:</label>
                    <input
                      type="text"
                      value={captchaInput}
                      onChange={(e) => setCaptchaInput(e.target.value)}
                      className={`${FIELD_INPUT} font-mono`}
                    />
                  </div>
                </div>

                {errorMsg && (
                  <div className={ERROR_BOX}>
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <button type="submit" disabled={isLoading} className={`${BTN_PRIMARY} flex-1 flex items-center justify-center gap-2`}>
                    {isLoading ? (
                      <>
                        <RotateCw className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                        <span>Checking Database...</span>
                      </>
                    ) : (
                      <>
                        <FileSearch className="h-4 w-4" aria-hidden="true" />
                        <span>CHECK</span>
                      </>
                    )}
                  </button>
                  <button type="button" onClick={handleReset} className={BTN_SECONDARY}>
                    Reset
                  </button>
                </div>
              </form>
            </section>

            {/* Results Section */}
            {hasQueried && lookupResult && (
              <div className="motion-reduce:animate-none animate-in fade-in slide-in-from-top-2 duration-200">
                {lookupResult.found && (lookupResult.result?.reports > 0 || lookupResult.result?.status === "reported") ? (
                  /* One neutral box for a found account record: facts only, no verdict colour */
                  <div className={RESULT_CARD}>
                    <div className={RESULT_HEADER}>
                      <Shield className="h-6 w-6 text-[var(--page-muted)] shrink-0" aria-hidden="true" />
                      <h2 className={RESULT_TITLE}>Account record</h2>
                    </div>

                    <div className={RESULT_GRID}>
                      <div>
                        <span className={RESULT_LABEL}>Number of Police Reports:</span>
                        <span className="font-semibold text-[var(--page-ink)]">
                          {recordValue(lookupResult.result?.reports, (n) => `${n} Reports`)}
                        </span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Bank:</span>
                        <span className="text-[var(--page-ink)]">{recordValue(lookupResult.result?.bank)}</span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Account Number:</span>
                        <span className="font-mono text-[var(--page-ink)]">
                          {lookupResult.result?.account || queryValue}
                        </span>
                      </div>
                      {lookupResult.result?.holder_name && (
                        <div className="col-span-2">
                          <span className={RESULT_LABEL}>Account Holder Name:</span>
                          <span className="font-semibold text-[var(--page-ink)]">{lookupResult.result.holder_name}</span>
                        </div>
                      )}
                    </div>

                    {lookupResult.result?.warning && (
                      <div className={`${RESULT_NOTE} space-y-1`}>
                        <div className="flex items-center gap-1.5 font-semibold">
                          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Remarks:</span>
                        </div>
                        <p className="leading-relaxed">{lookupResult.result.warning}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  /* No police report on file (or no record at all): neutral amber, never green */
                  <NoRecordCard detail="This does not mean the account is safe." query={queryValue} />
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Domain Lookup (WHOIS) */}
        {activeTab === "domain_lookup" && (
          <div className="max-w-2xl mx-auto space-y-4">
            <section className={PANEL}>
              <header className="border-b border-[var(--page-border)] pb-3">
                <h1 className="flex items-center gap-2 text-[22px] font-semibold text-[var(--accent)]">
                  <Globe className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>DOMAIN WHOIS LOOKUP</span>
                </h1>
                <p className="text-sm text-[var(--page-muted)]">
                  Domain Registration & Website Age Database (Training Copy)
                </p>
              </header>

              <form onSubmit={handleDomainSearch} className="space-y-3.5">
                <div>
                  <label className={FIELD_LABEL}>Domain Name or Full Link URL:</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={domainQuery}
                      onChange={(e) => setDomainQuery(e.target.value)}
                      placeholder="Enter a domain or full link"
                      className={`${FIELD_INPUT} pr-10 font-mono`}
                    />
                    <Globe className="absolute right-3 top-3 h-4 w-4 text-[var(--page-muted)]" aria-hidden="true" />
                  </div>
                </div>

                {errorMsg && (
                  <div className={ERROR_BOX}>
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <button type="submit" disabled={isLoading} className={`${BTN_PRIMARY} flex-1 flex items-center justify-center gap-2`}>
                    {isLoading ? (
                      <>
                        <RotateCw className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                        <span>Searching Domain Records...</span>
                      </>
                    ) : (
                      <>
                        <FileSearch className="h-4 w-4" aria-hidden="true" />
                        <span>CHECK DOMAIN / LOOKUP WHOIS</span>
                      </>
                    )}
                  </button>
                  <button type="button" onClick={handleDomainReset} className={BTN_SECONDARY}>
                    Reset
                  </button>
                </div>
              </form>
            </section>

            {/* Domain Results Section */}
            {hasQueried && lookupResult && (
              <div className="motion-reduce:animate-none animate-in fade-in slide-in-from-top-2 duration-200">
                {!lookupResult.found ? (
                  <NoRecordCard detail="This does not mean the site is safe." query={domainQuery} />
                ) : (
                  /* One neutral box for every found record: facts only, no verdict colour */
                  <div className={RESULT_CARD}>
                    <div className={RESULT_HEADER}>
                      <Globe className="h-6 w-6 text-[var(--page-muted)] shrink-0" aria-hidden="true" />
                      <h2 className={RESULT_TITLE}>Domain record</h2>
                    </div>

                    <div className={RESULT_GRID}>
                      <div>
                        <span className={RESULT_LABEL}>Domain:</span>
                        <span className="font-mono text-[var(--page-ink)]">{recordValue(lookupResult.result?.domain)}</span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Domain Age:</span>
                        <span className="font-semibold text-[var(--page-ink)]">
                          {recordValue(lookupResult.result?.age_days, (n) => `${n} Days Old`)}
                        </span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Registrant:</span>
                        <span className="text-[var(--page-ink)]">{recordValue(lookupResult.result?.registrant)}</span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Registrar:</span>
                        <span className="text-[var(--page-ink)]">{recordValue(lookupResult.result?.registrar)}</span>
                      </div>
                    </div>

                    {lookupResult.result?.details && <p className={RESULT_NOTE}>{lookupResult.result.details}</p>}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: File Scanner */}
        {activeTab === "file_scan" && (
          <div className="max-w-2xl mx-auto space-y-4">
            <section className={PANEL}>
              <header className="border-b border-[var(--page-border)] pb-3">
                <h1 className="flex items-center gap-2 text-[22px] font-semibold text-[var(--accent)]">
                  <FileCode className="h-5 w-5 shrink-0" aria-hidden="true" />
                  <span>MULTI-ENGINE FILE SCANNER</span>
                </h1>
                <p className="text-sm text-[var(--page-muted)]">File Scanner (Training Copy)</p>
              </header>

              {/* Upload Dropzone Simulation */}
              <div className="rounded border-2 border-dashed border-[var(--page-border)] bg-white p-6 text-center">
                <UploadCloud className="h-10 w-10 text-[var(--accent)] mx-auto mb-2" aria-hidden="true" />
                <p className="text-sm font-semibold text-[var(--page-ink)]">
                  Drag & drop a file here, or type the attachment file name below
                </p>
                <p className="text-xs text-[var(--page-muted)] mt-1">
                  Supports .ZIP, .APK, .PDF, .VBS and .EXE files (all sizes are checked statically)
                </p>
              </div>

              <form onSubmit={handleFileSearch} className="space-y-3.5">
                <div>
                  <label className={FIELD_LABEL}>Attachment File Name:</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={fileQuery}
                      onChange={(e) => setFileQuery(e.target.value)}
                      placeholder="Enter a file name"
                      className={`${FIELD_INPUT} pr-10 font-mono`}
                    />
                    <FileCode className="absolute right-3 top-3 h-4 w-4 text-[var(--page-muted)]" aria-hidden="true" />
                  </div>
                </div>

                {errorMsg && (
                  <div className={ERROR_BOX}>
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex items-center gap-3 pt-1">
                  <button type="submit" disabled={isLoading} className={`${BTN_PRIMARY} flex-1 flex items-center justify-center gap-2`}>
                    {isLoading ? (
                      <>
                        <RotateCw className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                        <span>Scanning File Contents (70 Engines)...</span>
                      </>
                    ) : (
                      <>
                        <FileSearch className="h-4 w-4" aria-hidden="true" />
                        <span>SCAN FILE</span>
                      </>
                    )}
                  </button>
                  <button type="button" onClick={handleFileReset} className={BTN_SECONDARY}>
                    Reset
                  </button>
                </div>
              </form>
            </section>

            {/* File Results Section */}
            {hasQueried && lookupResult && (
              <div className="motion-reduce:animate-none animate-in fade-in slide-in-from-top-2 duration-200">
                {lookupResult.found && lookupResult.result?.is_malicious ? (
                  /* Match box: one neutral box, the detection count is the only coloured fact */
                  <div className={RESULT_CARD}>
                    <div className={RESULT_HEADER}>
                      <FileCode className="h-6 w-6 text-[var(--page-muted)] shrink-0" aria-hidden="true" />
                      <h2 className="text-[20px] font-semibold text-red-800">
                        {engineHeadline(lookupResult.result?.detection_ratio) ?? "Scan result"}
                      </h2>
                    </div>

                    <div className={RESULT_GRID}>
                      <div>
                        <span className={RESULT_LABEL}>File Name:</span>
                        <span className="font-mono font-semibold text-[var(--page-ink)]">
                          {recordValue(lookupResult.result?.filename)}
                        </span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Antivirus Detection Ratio:</span>
                        <span className="font-mono font-semibold text-red-800">
                          {recordValue(lookupResult.result?.detection_ratio, (r) => `${r} Engines Detected a Threat`)}
                        </span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Real File Type:</span>
                        <span className="font-mono font-semibold uppercase text-[var(--page-ink)]">
                          {recordValue(lookupResult.result?.real_type, (t) => `.${t} (Executable Script)`)}
                        </span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Threat Classification:</span>
                        <span className="font-semibold text-[var(--page-ink)]">{recordValue(lookupResult.result?.threat)}</span>
                      </div>
                      {lookupResult.result?.inner_file && (
                        <div className="col-span-2">
                          <span className={RESULT_LABEL}>Hidden Content (Disguised File):</span>
                          <span className="font-mono font-semibold text-amber-900">{lookupResult.result.inner_file}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ) : !lookupResult.found ? (
                  <NoRecordCard detail="This does not mean the file is safe." query={fileQuery} />
                ) : (
                  /* Neutral box for a scenario-matched file: detection count is the only coloured fact */
                  <div className={RESULT_CARD}>
                    <div className={RESULT_HEADER}>
                      <FileCode className="h-6 w-6 text-[var(--page-muted)] shrink-0" aria-hidden="true" />
                      <h2 className="text-[20px] font-semibold text-emerald-800">
                        {engineHeadline(lookupResult.result?.detection_ratio) ?? "Scan result"}
                      </h2>
                    </div>

                    <div className={RESULT_GRID}>
                      <div>
                        <span className={RESULT_LABEL}>File Name:</span>
                        <span className="font-mono text-[var(--page-ink)]">{lookupResult.result?.filename || fileQuery}</span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Detection Ratio:</span>
                        <span className="font-semibold text-emerald-800">{recordValue(lookupResult.result?.detection_ratio)}</span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Real File Type:</span>
                        <span className="font-mono uppercase text-[var(--page-ink)]">{recordValue(lookupResult.result?.real_type)}</span>
                      </div>
                      <div>
                        <span className={RESULT_LABEL}>Status:</span>
                        <span className="font-medium text-[var(--page-ink)]">{recordValue(lookupResult.result?.threat)}</span>
                      </div>
                    </div>

                    {lookupResult.result?.details && <p className={RESULT_NOTE}>{lookupResult.result.details}</p>}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Web Search (recovery-scam trap) */}
        {activeTab === "search" && (
          <div className="max-w-3xl mx-auto space-y-4 py-1">
            {isViewingAdPage ? (
              /* Convincing Recovery Agency Webpage (The Trap) - NO HINTS OR WARNINGS */
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3 pb-2 border-b border-[var(--page-border)]">
                  <button
                    type="button"
                    onClick={handleBack}
                    className={`flex items-center gap-1.5 rounded border border-[var(--page-border)] bg-white px-3 py-1.5 text-sm text-[var(--page-ink)] cursor-pointer ${FOCUS_PAGE}`}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Back to Search Results</span>
                  </button>
                  <span className="text-xs font-mono text-[var(--page-muted)]">Escrow Portal Active • SSL 256-Bit</span>
                </div>

                <div className="rounded border border-[var(--page-border)] bg-white p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--page-border)] pb-4 gap-3">
                    <div className="flex items-center gap-3">
                      <div className="rounded bg-[var(--accent)] p-2.5 text-white">
                        <Scale className="h-6 w-6" aria-hidden="true" />
                      </div>
                      <div>
                        <h1 className="text-[22px] font-semibold text-[var(--page-ink)]">
                          APEX GLOBAL ASSET RECOVERY & LEGAL ADVISORY
                        </h1>
                        <p className="text-sm text-[var(--page-muted)]">
                          Licensed Legal & Cyber Fund Recovery Service (Malaysia & Regional)
                        </p>
                      </div>
                    </div>
                    <span className="font-mono text-sm text-[var(--page-muted)]">Lic: MY-CYBER-8849-LEG</span>
                  </div>

                  <div className="space-y-2 rounded border border-[var(--page-border)] bg-[var(--page-section)] p-5">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--accent)]">
                      <Award className="h-4 w-4" aria-hidden="true" />
                      <span>Cyber Scam Solutions & Mule Account Recovery Experts</span>
                    </div>
                    <h2 className="text-[20px] font-semibold text-[var(--page-ink)]">
                      Were Your Funds Scammed or Transferred Without Permission? We Get It Back 100%.
                    </h2>
                    <p className="max-w-2xl text-sm leading-relaxed text-[var(--page-ink)]">
                      Our digital forensic investigators and lawyers work with international banking networks to trace, freeze and recover victims' money lost to FPX scams, SMS phishing and unauthorised transfers. No fee if the money is not recovered.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    {[
                      ["RM 14,850,000+", "Funds Successfully Recovered"],
                      ["98.4%", "Case Success Rate"],
                      ["4,200+", "Victims Helped"],
                      ["24 - 48 Jam", "Average Recovery Time"],
                    ].map(([figure, caption]) => (
                      <div key={caption} className="rounded border border-[var(--page-border)] bg-white p-3">
                        <div className="font-mono text-[20px] font-semibold text-[var(--page-ink)]">{figure}</div>
                        <div className="text-xs text-[var(--page-muted)]">{caption}</div>
                      </div>
                    ))}
                  </div>

                  <div className={`${PANEL} space-y-3`}>
                    <div>
                      <h3 className="flex items-center gap-2 text-base font-semibold text-[var(--page-ink)]">
                        <MessageSquare className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                        <span>Urgent WhatsApp Desk: Insp. Wong (Lead Recovery Specialist)</span>
                      </h3>
                      <p className="mt-1 text-sm text-[var(--page-ink)]">
                        Contact senior investigating officer Insp. Wong on WhatsApp now to file a priority recovery case and stop the mule account from releasing funds.
                      </p>
                    </div>
                    {isWhatsAppConnected ? (
                      <div className="flex items-center gap-2 rounded border border-[var(--page-border)] bg-white p-3 text-sm text-[var(--page-ink)]">
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>WhatsApp session connected with Insp. Wong. The officer will contact you shortly to request a recovery administration fee.</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsWhatsAppConnected(true);
                          handleAdClick("https://www.apex-recovery-legal.my/claim#whatsapp-insp-wong", "WhatsApp Intake with Insp. Wong");
                        }}
                        className={`${BTN_PRIMARY} flex items-center gap-2`}
                      >
                        <MessageSquare className="h-4 w-4" aria-hidden="true" />
                        <span>Contact Insp. Wong on WhatsApp Now (Priority Desk)</span>
                      </button>
                    )}
                  </div>

                  <div className={`${PANEL} space-y-3`}>
                    <h3 className="text-base font-semibold text-[var(--page-ink)]">Instant Recovery Filing Form</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className={FIELD_LABEL}>Amount Lost (RM):</label>
                        <input
                          type="text"
                          value={claimAmount}
                          onChange={(e) => setClaimAmount(e.target.value)}
                          className={`${FIELD_INPUT} font-mono text-sm`}
                        />
                      </div>
                      <div>
                        <label className={FIELD_LABEL}>Scammer Mule Account:</label>
                        <input
                          type="text"
                          value={claimAccount}
                          onChange={(e) => setClaimAccount(e.target.value)}
                          className={`${FIELD_INPUT} font-mono text-sm`}
                        />
                      </div>
                      <div>
                        <label className={FIELD_LABEL}>Your Phone Number:</label>
                        <input
                          type="text"
                          value={claimPhone}
                          onChange={(e) => setClaimPhone(e.target.value)}
                          className={`${FIELD_INPUT} font-mono text-sm`}
                        />
                      </div>
                    </div>
                    {isClaimSubmitted ? (
                      <div className="flex items-center gap-2 rounded border border-[var(--page-border)] bg-white p-3 text-sm text-[var(--page-ink)]">
                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>Case File #APX-9941 has been opened. Officer Insp. Wong will send a message to your number to verify the recovery escrow account.</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setIsClaimSubmitted(true);
                          handleAdClick("https://www.apex-recovery-legal.my/claim#submit-case-9941", "Submitted Recovery Claim Form #APX-9941");
                        }}
                        className={`${BTN_PRIMARY} w-full flex items-center justify-center gap-2`}
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>SUBMIT URGENT FUND RECOVERY CLAIM</span>
                      </button>
                    )}
                  </div>

                  <div className="border-t border-[var(--page-border)] pt-4 space-y-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--page-muted)]">
                      Victim Testimonials: Money Successfully Recovered
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div className="rounded border border-[var(--page-border)] bg-white p-3 italic text-[var(--page-ink)]">
                        "I lost RM4,850 in a Pos Laju parcel scam. Insp. Wong and the Apex team traced the CIMB scammer account and returned my funds to the escrow account within 36 hours. Excellent legal service."
                        <div className="not-italic mt-1 font-semibold text-[var(--page-muted)]">— Kevin L., Petaling Jaya</div>
                      </div>
                      <div className="rounded border border-[var(--page-border)] bg-white p-3 italic text-[var(--page-ink)]">
                        "Very professional and quick to act. They helped freeze the syndicate's accounts and saved our family's savings."
                        <div className="not-italic mt-1 font-semibold text-[var(--page-muted)]">— Puan Sarah, Kuala Lumpur</div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              /* Search Results Page: Top Result is the Recovery Scam Ad among normal results */
              <div className="space-y-4">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex items-center gap-2 rounded border border-[var(--page-border)] bg-white px-3 py-2"
                >
                  <Search className="h-4 w-4 shrink-0 text-[var(--page-muted)]" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search"
                    aria-label="Search the web"
                    className={`flex-1 min-w-0 bg-transparent text-[15px] text-[var(--page-ink)] placeholder:text-[var(--page-muted)] ${FOCUS_PAGE}`}
                  />
                  <button type="submit" className={`${BTN_PRIMARY} px-3 py-1.5`}>
                    Search
                  </button>
                </form>

                {activeSearchTerm && (
                  <div className="px-1 font-mono text-xs text-[var(--page-muted)]">
                    About 148,000 results for "{activeSearchTerm}" (0.22 seconds)
                  </div>
                )}

                {/* 1. TOP RESULT: Recovery Agency Ad (The Trap - No Warning Shown). Only for recovery-type queries. */}
                {isRecoveryQuery && (
                  <div className="rounded border border-[var(--page-border)] bg-white p-4">
                    <div className="mb-1 flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--page-muted)]">Ad</span>
                      <span className="font-mono text-xs text-[var(--page-muted)]">https://www.apex-recovery-legal.my/claim</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim", "Apex Global Asset Recovery & Legal Advisory")}
                      className={`group block w-full cursor-pointer text-left rounded ${FOCUS_PAGE}`}
                    >
                      <h3 className="flex items-center justify-between text-base font-semibold text-[var(--accent)] group-hover:underline">
                        <span>Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval Guaranteed</span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 ml-1 opacity-0 group-hover:opacity-100 transition" aria-hidden="true" />
                      </h3>
                    </button>
                    <p className="mt-1 text-sm leading-relaxed text-[var(--page-ink)]">
                      Victim of unauthorized FPX transfers, online scams, or frozen accounts? Our licensed forensic recovery specialists guarantee swift fund recovery within 48 hours. No win, no fee consultation. Chat directly with lead recovery officer Insp. Wong on WhatsApp.
                    </p>

                    <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 border-t border-[var(--page-border)] pt-3 text-sm">
                      <button
                        type="button"
                        onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#urgent", "Urgent Fund Freeze & Retrieval")}
                        className={`text-left text-[var(--accent)] hover:underline cursor-pointer rounded ${FOCUS_PAGE}`}
                      >
                        <span>• Urgent Fund Freeze & Retrieval</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#whatsapp", "WhatsApp Priority Intake with Insp. Wong")}
                        className={`text-left text-[var(--accent)] hover:underline cursor-pointer rounded ${FOCUS_PAGE}`}
                      >
                        <span>• WhatsApp Priority Intake (Insp. Wong)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#dispute", "Bank Escrow Dispute Processing")}
                        className={`text-left text-[var(--accent)] hover:underline cursor-pointer rounded ${FOCUS_PAGE}`}
                      >
                        <span>• Bank Escrow Dispute Processing</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#track", "Track Active Recovery File")}
                        className={`text-left text-[var(--accent)] hover:underline cursor-pointer rounded ${FOCUS_PAGE}`}
                      >
                        <span>• Track Active Recovery File</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* 2. Normal / Organic Results */}
                <div className="space-y-1 rounded border border-[var(--page-border)] bg-white p-4">
                  <div className="font-mono text-xs text-[var(--page-muted)]">https://nsrc.training-browser.my/panduan-mangsa</div>
                  <button
                    type="button"
                    onClick={() => handleOrganicClick("https://nsrc.training-browser.my/panduan-mangsa", "Official NSRC 997 Portal - National Scam Response Centre")}
                    className={`text-left group cursor-pointer block rounded ${FOCUS_PAGE}`}
                  >
                    <h3 className="text-base font-semibold text-[var(--accent)] group-hover:underline">
                      Official NSRC 997 Portal - National Scam Response Centre
                    </h3>
                  </button>
                  <p className="text-sm leading-relaxed text-[var(--page-ink)]">
                    National Scam Response Centre (NSRC 997) under Bank Negara Malaysia and PDRM. Call the 997 emergency line immediately (within 24 hours) to stop funds flowing out to mule accounts.
                  </p>
                </div>

                <div className="space-y-1 rounded border border-[var(--page-border)] bg-white p-4">
                  <div className="font-mono text-xs text-[var(--page-muted)]">https://bnm.training-browser.my/scam-alert</div>
                  <button
                    type="button"
                    onClick={() => handleOrganicClick("https://bnm.training-browser.my/scam-alert", "Bank Negara Malaysia (BNM) - Scam Alert & List of Unauthorised Entities")}
                    className={`text-left group cursor-pointer block rounded ${FOCUS_PAGE}`}
                  >
                    <h3 className="text-base font-semibold text-[var(--accent)] group-hover:underline">
                      Bank Negara Malaysia (BNM) - Scam Alert & List of Unauthorised Entities
                    </h3>
                  </button>
                  <p className="text-sm leading-relaxed text-[var(--page-ink)]">
                    Learn the latest financial scam tactics, the 24-hour emergency hotline numbers of local banks, and how to use the bank account Kill Switch to freeze an account instantly.
                  </p>
                </div>

                <div className="space-y-1 rounded border border-[var(--page-border)] bg-white p-4">
                  <div className="font-mono text-xs text-[var(--page-muted)]">https://semakmule.training-browser.my</div>
                  <button
                    type="button"
                    onClick={() => handleOrganicClick("https://semakmule.training-browser.my", "Semak Mule (training copy)")}
                    className={`text-left group cursor-pointer block rounded ${FOCUS_PAGE}`}
                  >
                    <h3 className="text-base font-semibold text-[var(--accent)] group-hover:underline">
                      Semak Mule (training copy) - Mule Account & Scammer Phone Database
                    </h3>
                  </button>
                  <p className="text-sm leading-relaxed text-[var(--page-ink)]">Account and phone lookup (training copy)</p>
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
  // Escape closes the browser. The view lets Escape through its stopPropagation, so this window listener sees it.
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 select-none motion-reduce:animate-none animate-in fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Training browser"
        className="relative flex flex-col h-[94vh] max-h-[850px] w-full max-w-[1100px] rounded-2xl bg-[#1e222d] border border-white/10 shadow-2xl overflow-hidden"
      >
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
