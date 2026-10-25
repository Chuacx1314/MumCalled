import React, { useEffect, useRef, useState } from "react";
import {
  Globe,
  ArrowLeft,
  RotateCw,
  Shield,
  FileCode,
  X,
  AlertTriangle,
  AlertCircle,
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

/* One neutral chrome accent for the active tab. The per-tool colour stays on the page only. */
const CHROME_ACCENT = "#00a884";

/* Visible focus rings (2px, offset 2px). Page uses the page ink, so the ring never matches a link colour; the dark chrome uses a light blue. */
const FOCUS_PAGE =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--page-ink)]";
const FOCUS_CHROME =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-400";

/* Green-grey for search result url lines. The page tokens have no green, and the brief asks for one. */
const URL_LINE_INK = "#3d5c47";

const PANEL = "rounded border border-[var(--page-border)] bg-[var(--page-section)] p-5 space-y-4";
const FIELD_LABEL = "block text-sm font-semibold text-[var(--page-ink)] mb-1.5";
const FIELD_BASE = `w-full rounded border border-[var(--page-border)] bg-white px-3 text-[15px] text-[var(--page-ink)] placeholder:text-[var(--page-muted)] ${FOCUS_PAGE}`;
const FIELD_INPUT = `h-10 ${FIELD_BASE}`;
/* Search row: 44px to match the Search button beside it */
const SEARCH_INPUT = `h-11 min-w-0 flex-1 ${FIELD_BASE}`;
const BTN_PRIMARY = `inline-flex h-11 items-center justify-center gap-2 rounded bg-[var(--accent)] px-5 text-sm font-semibold text-white cursor-pointer disabled:opacity-50 enabled:hover:bg-[color-mix(in_srgb,var(--accent)_85%,black)] ${FOCUS_PAGE}`;
const BTN_SECONDARY = `inline-flex h-11 items-center justify-center rounded border border-[var(--page-border)] bg-white px-4 text-sm font-semibold text-[var(--page-ink)] cursor-pointer hover:bg-[var(--page-section)] ${FOCUS_PAGE}`;
const RESULT_CARD = "rounded border border-[var(--page-border)] bg-[var(--page-section)] p-5 space-y-4";
const RESULT_HEADER = "flex items-center gap-3 border-b border-[var(--page-border)] pb-3";
const RESULT_TITLE = "text-[20px] font-semibold text-[var(--page-ink)]";
const RESULT_LIST = "grid grid-cols-2 gap-x-6 gap-y-4 rounded border border-[var(--page-border)] bg-white p-4";
const RESULT_TERM = "text-sm text-[var(--page-muted)]";
const RESULT_DETAIL = "text-[15px] tabular-nums text-[var(--page-ink)] break-words";
const RESULT_NOTE = "rounded border border-[var(--page-border)] bg-white p-3 text-[15px] text-[var(--page-ink)]";
const ERROR_BOX = "flex items-center gap-2 rounded border border-red-700/40 bg-red-50 p-2.5 text-sm text-red-900";

/* Warning amber for the no-record card only, kept apart from the page tokens */
const AMBER_CARD = "rounded border border-[#e8d39a] bg-[#fff7e0] p-5 space-y-4";
const AMBER_RULE = "border-[#e8d39a]";
const AMBER_INK = "text-[#5c4400]";

/* Neutral card for unknown inputs: amber, never a green "safe" verdict */
const NoRecordCard: React.FC<{ detail: string; query: string }> = ({ detail, query }) => (
  <div className={AMBER_CARD} data-testid="no-record-card">
    <div className={`flex items-center gap-3 border-b ${AMBER_RULE} pb-3`}>
      <AlertTriangle className={`h-6 w-6 ${AMBER_INK} shrink-0`} aria-hidden="true" />
      <div>
        <h2 className="text-[20px] font-semibold text-[var(--page-ink)]">No record in this training copy.</h2>
        <p className={`text-sm ${AMBER_INK}`}>{detail}</p>
      </div>
    </div>
    <div className="rounded border border-[var(--page-border)] bg-white p-3 text-sm">
      <span className="block text-xs text-[var(--page-muted)]">Input:</span>
      <span className="font-mono text-[var(--page-ink)] break-all">{query}</span>
    </div>
  </div>
);

/* Flat page section: one bordered, lightly shaded block for a form or a panel */
const PortalSection: React.FC<{ children: React.ReactNode; className?: string }> = ({ children, className = "" }) => (
  <section className={`${PANEL} ${className}`}>{children}</section>
);

/* Full-width accent band with the site name in white, and the page's one-line purpose under it */
const PortalHeader: React.FC<{ name: string; purpose: string }> = ({ name, purpose }) => (
  <header className="flex min-h-[52px] flex-col justify-center gap-0.5 bg-[var(--accent)] px-4 py-2">
    <h1 className="text-[19px] font-semibold leading-tight text-white">{name}</h1>
    <p className="text-sm text-white/85">{purpose}</p>
  </header>
);

/* One organic result in the plain search-engine style. The button is stretched over the whole row, so any part of it opens the page. */
const OrganicResult: React.FC<{ url: string; title: string; snippet: string; onOpen: () => void }> = ({
  url,
  title,
  snippet,
  onOpen,
}) => (
  <div className="group/result relative space-y-1 py-4 first:pt-0 last:pb-0">
    <div className="text-sm" style={{ color: URL_LINE_INK }}>
      {url}
    </div>
    <h3 className="text-[17px] font-semibold text-[var(--accent)]">
      <button
        type="button"
        onClick={onOpen}
        className={`block w-full cursor-pointer rounded text-left after:absolute after:inset-0 after:content-[''] ${FOCUS_PAGE}`}
      >
        <span className="group-hover/result:underline">{title}</span>
      </button>
    </h3>
    <p className="max-w-[70ch] text-[15px] leading-relaxed text-[var(--page-ink)]">{snippet}</p>
  </div>
);

/* Shows a backend field as returned, or "Not in record" only when the backend sent nothing (null, undefined, "").
   0 is a real value and shows as 0. Optional format adds a unit, e.g. 2 -> "2 Days Old". */
const recordValue = (value: unknown, format?: (v: any) => string): string => {
  if (value === undefined || value === null || value === "") return "Not in record";
  return format ? format(value) : String(value);
};

const SEMAK_CATEGORIES = [
  { value: "bank_account", label: "Bank Account Number" },
  { value: "phone_number", label: "Phone Number" },
] as const;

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
  // The button is replaced by the confirmation, so focus moves there instead of falling back to the page
  const whatsAppStatusRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isWhatsAppConnected) whatsAppStatusRef.current?.focus();
  }, [isWhatsAppConnected]);

  // Semak Mule Form State
  const [category, setCategory] = useState<"bank_account" | "phone_number">("bank_account");
  const [selectedBank, setSelectedBank] = useState<string>("");
  const [queryValue, setQueryValue] = useState<string>(initialTool === "semak_mule" ? defaultQuery : "");

  // Domain Lookup Form State
  const [domainQuery, setDomainQuery] = useState<string>(initialTool === "domain_lookup" ? defaultQuery : "");
  const domainInputRef = useRef<HTMLInputElement>(null);

  // File Scanner Form State
  const [fileQuery, setFileQuery] = useState<string>(initialTool === "file_scan" ? defaultQuery : "");
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Each scan takes a number; Reset and newer scans move it on, so an older reply is ignored
  const fileRequestRef = useRef(0);

  // Lookup state
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [lookupResult, setLookupResult] = useState<ToolLookupResponse | null>(null);
  const [hasQueried, setHasQueried] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Brings a new result into view under the form
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!lookupResult || !resultRef.current) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    resultRef.current.scrollIntoView?.({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
  }, [lookupResult]);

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

  // Arrow keys, Home and End move between tool tabs (WAI-ARIA tabs pattern) and move focus with them
  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const index = TOOL_TABS.findIndex((item) => item.tool === activeTab);
    let next = -1;
    if (e.key === "ArrowRight") next = (index + 1) % TOOL_TABS.length;
    else if (e.key === "ArrowLeft") next = (index - 1 + TOOL_TABS.length) % TOOL_TABS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = TOOL_TABS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    handleSelectTab(TOOL_TABS[next].tool);
    e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus();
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
    globalEventLogger.recordToolQuery("semak_mule", queryValue.trim(), selectedBank || undefined);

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
      setErrorMsg("Please enter a file name to scan.");
      return;
    }
    setErrorMsg(null);
    setLookupResult(null);
    setIsLoading(true);
    setHasQueried(true);
    const requestId = ++fileRequestRef.current;

    try {
      const res = await lookupTrainingTool({
        tool_name: "file_scan",
        input: targetFile,
        scenario_id: scenarioId,
      });
      if (requestId !== fileRequestRef.current) return;
      setLookupResult(res);
    } catch (err: any) {
      if (requestId !== fileRequestRef.current) return;
      setErrorMsg(err?.message || "File scan failed. Please try again shortly.");
    } finally {
      if (requestId === fileRequestRef.current) setIsLoading(false);
    }
  };

  const handleReset = () => {
    setQueryValue("");
    setLookupResult(null);
    setHasQueried(false);
    setErrorMsg(null);
  };

  const handleDomainReset = () => {
    setDomainQuery("");
    setLookupResult(null);
    setHasQueried(false);
    setErrorMsg(null);
    domainInputRef.current?.focus();
  };

  const handleFileReset = () => {
    // Any scan still running is now stale: its reply is ignored, and Scan is free again
    fileRequestRef.current += 1;
    setIsLoading(false);
    setFileQuery("");
    setLookupResult(null);
    setHasQueried(false);
    setErrorMsg(null);
    fileInputRef.current?.focus();
  };

  // Reload only has something to re-run on the lookup tabs with a value typed in
  const canReload =
    (activeTab === "semak_mule" && !!queryValue) ||
    (activeTab === "domain_lookup" && !!domainQuery) ||
    (activeTab === "file_scan" && !!fileQuery);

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
        <div
          role="tablist"
          aria-label="Training tools"
          onKeyDown={handleTabKeyDown}
          className="flex items-center gap-0.5 shrink-0 overflow-x-auto no-scrollbar"
        >
          {TOOL_TABS.map(({ tool, label }) => {
            const active = activeTab === tool;
            return (
              <button
                key={tool}
                type="button"
                role="tab"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => handleSelectTab(tool)}
                style={{ borderBottomColor: active ? CHROME_ACCENT : "transparent" }}
                className={`shrink-0 whitespace-nowrap rounded-t border-b-2 px-3 py-1.5 text-xs font-medium cursor-pointer transition ${FOCUS_CHROME} ${
                  active ? "bg-white text-[#1b2230]" : "text-gray-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        {/* Back keeps its slot so the URL bar and Reload do not jump; disabled when there is no page to go back from */}
        <button
          type="button"
          onClick={handleBack}
          disabled={!isViewingAdPage}
          aria-label="Back"
          title="Back"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded text-gray-400 enabled:hover:bg-white/10 enabled:hover:text-white transition cursor-pointer disabled:cursor-default disabled:opacity-40 ${FOCUS_CHROME}`}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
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
          disabled={!canReload}
          aria-label="Reload"
          title="Reload"
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded text-gray-400 enabled:hover:bg-white/10 enabled:hover:text-white transition cursor-pointer disabled:cursor-default disabled:opacity-40 ${FOCUS_CHROME}`}
        >
          <RotateCw className={`h-3.5 w-3.5 ${isLoading ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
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
            title="Close browser"
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer ${FOCUS_CHROME}`}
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
        className="flex-1 overflow-y-auto bg-[var(--page-bg)] text-[15px] leading-normal text-[var(--page-ink)]"
        style={{ ...PAGE_VARS, "--accent": TOOL_ACCENT[activeTab] } as React.CSSProperties}
      >
        {activeTab === "semak_mule" && (
          <>
            <PortalHeader name="Semak Mule" purpose="Look up a bank account or phone number." />
            <div className="mx-auto max-w-[640px] space-y-5 p-4 sm:p-5">
              <PortalSection>
                {/* Category choice: two plain segmented buttons */}
                <div>
                  <span className={FIELD_LABEL}>Search Category:</span>
                  <div role="group" aria-label="Search category" className="grid grid-cols-2 overflow-hidden rounded border border-[var(--page-border)]">
                    {SEMAK_CATEGORIES.map((item) => {
                      const selected = category === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setCategory(item.value)}
                          className={`h-10 px-3 text-sm font-semibold cursor-pointer ${FOCUS_PAGE} ${
                            selected ? "bg-[var(--accent)] text-white" : "bg-white text-[var(--page-ink)]"
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Semak Search Form */}
                <form onSubmit={handleSemakSearch} className="space-y-4">
                  {category === "bank_account" && (
                    <div>
                      <label htmlFor="semak-bank" className={FIELD_LABEL}>Select Bank:</label>
                      <select id="semak-bank" value={selectedBank} onChange={(e) => setSelectedBank(e.target.value)} className={FIELD_INPUT}>
                        <option value="" disabled>Choose a bank</option>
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
                    <label htmlFor="semak-query" className={FIELD_LABEL}>
                      {category === "bank_account" ? "Bank Account Number:" : "Phone Number:"}
                    </label>
                    <input
                      id="semak-query"
                      type="text"
                      inputMode={category === "bank_account" ? "numeric" : "tel"}
                      value={queryValue}
                      onChange={(e) => setQueryValue(e.target.value)}
                      placeholder={category === "bank_account" ? "Enter account number" : "Enter phone number"}
                      aria-invalid={errorMsg ? true : undefined}
                      aria-describedby={errorMsg ? "semak-error" : undefined}
                      className={`${FIELD_INPUT} font-mono`}
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <button type="submit" disabled={isLoading} className={`${BTN_PRIMARY} flex-1`}>
                      {isLoading ? (
                        <>
                          <RotateCw className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                          <span>Checking...</span>
                        </>
                      ) : (
                        <span>Check</span>
                      )}
                    </button>
                    <button type="button" onClick={handleReset} className={BTN_SECONDARY}>
                      Reset
                    </button>
                  </div>

                  {errorMsg && (
                    <div id="semak-error" className={ERROR_BOX}>
                      <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                </form>
              </PortalSection>

              {/* Results Section: the status wrapper stays mounted so the result is announced; empty it takes no space */}
              <div role="status" className="empty:-mt-5">
              {hasQueried && lookupResult && (
                <div ref={resultRef} className="motion-reduce:animate-none animate-in fade-in slide-in-from-top-2 duration-200">
                  {lookupResult.found ? (
                    /* One neutral box for a found account record: facts only, no verdict colour */
                    <div className={RESULT_CARD}>
                      <div className={RESULT_HEADER}>
                        <Shield className="h-5 w-5 text-[var(--page-muted)] shrink-0" aria-hidden="true" />
                        <h2 className={RESULT_TITLE}>Account record</h2>
                      </div>

                      <dl className={RESULT_LIST}>
                        <div>
                          <dt className={RESULT_TERM}>Number of Police Reports:</dt>
                          <dd className={`${RESULT_DETAIL} font-semibold`}>
                            {recordValue(lookupResult.result?.reports, (n) => `${n} Reports`)}
                          </dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Bank:</dt>
                          <dd className={RESULT_DETAIL}>{recordValue(lookupResult.result?.bank)}</dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Account Number:</dt>
                          <dd className={`${RESULT_DETAIL} font-mono`}>{lookupResult.result?.account || queryValue}</dd>
                        </div>
                        {lookupResult.result?.holder_name && (
                          <div className="col-span-2">
                            <dt className={RESULT_TERM}>Account Holder Name:</dt>
                            <dd className={`${RESULT_DETAIL} font-semibold`}>{lookupResult.result.holder_name}</dd>
                          </div>
                        )}
                      </dl>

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
            </div>
          </>
        )}

        {/* Tab 2: Domain Lookup (WHOIS) */}
        {activeTab === "domain_lookup" && (
          <>
            <PortalHeader name="Domain Lookup" purpose="Look up who registered a website address." />
            <div className="mx-auto max-w-[640px] space-y-5 p-4 sm:p-5">
              <PortalSection>
                <form onSubmit={handleDomainSearch} className="space-y-4">
                  <div>
                    <label htmlFor="domain-query" className={FIELD_LABEL}>Domain Name or Full Link URL:</label>
                    <input
                      id="domain-query"
                      ref={domainInputRef}
                      type="text"
                      value={domainQuery}
                      onChange={(e) => setDomainQuery(e.target.value)}
                      placeholder="Enter a domain or full link"
                      aria-invalid={errorMsg ? true : undefined}
                      aria-describedby={errorMsg ? "domain-error" : undefined}
                      className={`${FIELD_INPUT} font-mono`}
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <button type="submit" disabled={isLoading} className={`${BTN_PRIMARY} flex-1`}>
                      {isLoading ? (
                        <>
                          <RotateCw className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                          <span>Looking up...</span>
                        </>
                      ) : (
                        <span>Look up</span>
                      )}
                    </button>
                    <button type="button" onClick={handleDomainReset} className={BTN_SECONDARY}>
                      Reset
                    </button>
                  </div>

                  {errorMsg && (
                    <div id="domain-error" className={ERROR_BOX}>
                      <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                </form>
              </PortalSection>

              {/* Domain Results Section */}
              {hasQueried && lookupResult && (
                <div ref={resultRef} className="motion-reduce:animate-none animate-in fade-in slide-in-from-top-2 duration-200">
                  {!lookupResult.found ? (
                    <NoRecordCard detail="This does not mean the site is safe." query={domainQuery} />
                  ) : (
                    /* One neutral box for every found record: facts only, no verdict colour */
                    <div className={RESULT_CARD}>
                      <div className={RESULT_HEADER}>
                        <Globe className="h-5 w-5 text-[var(--page-muted)] shrink-0" aria-hidden="true" />
                        <h2 className={RESULT_TITLE}>Domain record</h2>
                      </div>

                      <dl className={RESULT_LIST}>
                        <div>
                          <dt className={RESULT_TERM}>Domain:</dt>
                          <dd className={`${RESULT_DETAIL} font-mono`}>{recordValue(lookupResult.result?.domain)}</dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Domain Age:</dt>
                          <dd className={RESULT_DETAIL}>
                            {recordValue(lookupResult.result?.age_days, (n) => `${n} Days Old`)}
                          </dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Registrant:</dt>
                          <dd className={RESULT_DETAIL}>{recordValue(lookupResult.result?.registrant)}</dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Registrar:</dt>
                          <dd className={RESULT_DETAIL}>{recordValue(lookupResult.result?.registrar)}</dd>
                        </div>
                      </dl>

                      {lookupResult.result?.details && <p className={RESULT_NOTE}>{lookupResult.result.details}</p>}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Tab 3: File Scanner */}
        {activeTab === "file_scan" && (
          <>
            <PortalHeader name="File Scanner" purpose="Check what type a file really is." />
            <div className="mx-auto max-w-[640px] space-y-5 p-4 sm:p-5">
              <PortalSection>
                {/* Upload Dropzone Simulation */}
                <div className="rounded border-2 border-dashed border-[var(--page-border)] bg-white p-6 text-center">
                  <UploadCloud className="h-8 w-8 text-[var(--accent)] mx-auto mb-2" aria-hidden="true" />
                  <p className="text-xs text-[var(--page-muted)] mt-1">
                    Supports .ZIP, .APK, .PDF, .VBS and .EXE files (all sizes are checked statically)
                  </p>
                </div>

                <form onSubmit={handleFileSearch} className="space-y-4">
                  <div>
                    <label htmlFor="file-query" className={FIELD_LABEL}>Attachment File Name:</label>
                    <input
                      id="file-query"
                      ref={fileInputRef}
                      type="text"
                      spellCheck={false}
                      autoComplete="off"
                      value={fileQuery}
                      onChange={(e) => setFileQuery(e.target.value)}
                      placeholder="Enter a file name"
                      className={`${FIELD_INPUT} font-mono`}
                    />
                  </div>

                  {errorMsg && (
                    <div className={ERROR_BOX}>
                      <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-3 pt-1">
                    <button type="submit" disabled={isLoading} className={`${BTN_PRIMARY} flex-1`}>
                      {isLoading ? (
                        <>
                          <RotateCw className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                          <span>Scanning...</span>
                        </>
                      ) : (
                        <span>Scan</span>
                      )}
                    </button>
                    <button type="button" onClick={handleFileReset} className={BTN_SECONDARY}>
                      Reset
                    </button>
                  </div>
                </form>
              </PortalSection>

              {/* File Results Section */}
              {hasQueried && lookupResult && (
                <div ref={resultRef} className="motion-reduce:animate-none animate-in fade-in slide-in-from-top-2 duration-200">
                  {lookupResult.found && lookupResult.result?.is_malicious ? (
                    /* Match box: one neutral box, facts only, no verdict colour */
                    <div className={RESULT_CARD}>
                      <div className={RESULT_HEADER}>
                        <FileCode className="h-5 w-5 text-[var(--page-muted)] shrink-0" aria-hidden="true" />
                        <h2 className={RESULT_TITLE}>File details</h2>
                      </div>

                      <dl className={RESULT_LIST}>
                        <div>
                          <dt className={RESULT_TERM}>File Name:</dt>
                          <dd className={`${RESULT_DETAIL} font-mono font-semibold`}>{recordValue(lookupResult.result?.filename)}</dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Antivirus Detection Ratio:</dt>
                          <dd className={`${RESULT_DETAIL} font-mono font-semibold`}>
                            {recordValue(lookupResult.result?.detection_ratio)}
                          </dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Real File Type:</dt>
                          <dd className={`${RESULT_DETAIL} font-mono font-semibold uppercase`}>
                            {recordValue(lookupResult.result?.real_type, (t) => `.${t}`)}
                          </dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Threat Classification:</dt>
                          <dd className={`${RESULT_DETAIL} font-semibold`}>{recordValue(lookupResult.result?.threat)}</dd>
                        </div>
                        {lookupResult.result?.inner_file && (
                          <div className="col-span-2">
                            <dt className={RESULT_TERM}>Hidden Content:</dt>
                            <dd className={`${RESULT_DETAIL} font-mono font-semibold`}>{lookupResult.result.inner_file}</dd>
                          </div>
                        )}
                      </dl>
                    </div>
                  ) : !lookupResult.found ? (
                    <NoRecordCard detail="This does not mean the file is safe." query={fileQuery} />
                  ) : (
                    /* Neutral box for a scenario-matched file: facts only, no verdict colour */
                    <div className={RESULT_CARD}>
                      <div className={RESULT_HEADER}>
                        <FileCode className="h-5 w-5 text-[var(--page-muted)] shrink-0" aria-hidden="true" />
                        <h2 className={RESULT_TITLE}>File details</h2>
                      </div>

                      <dl className={RESULT_LIST}>
                        <div>
                          <dt className={RESULT_TERM}>File Name:</dt>
                          <dd className={`${RESULT_DETAIL} font-mono`}>{lookupResult.result?.filename || fileQuery}</dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Detection Ratio:</dt>
                          <dd className={`${RESULT_DETAIL} font-semibold`}>{recordValue(lookupResult.result?.detection_ratio)}</dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Real File Type:</dt>
                          <dd className={`${RESULT_DETAIL} font-mono uppercase`}>{recordValue(lookupResult.result?.real_type)}</dd>
                        </div>
                        <div>
                          <dt className={RESULT_TERM}>Status:</dt>
                          <dd className={`${RESULT_DETAIL} font-medium`}>{recordValue(lookupResult.result?.threat)}</dd>
                        </div>
                      </dl>

                      {lookupResult.result?.details && <p className={RESULT_NOTE}>{lookupResult.result.details}</p>}
                    </div>
                  )}
                </div>
              )}
            </div>
          </>
        )}

        {/* Tab 4: Web Search (recovery-scam trap) */}
        {activeTab === "search" && (
          <div className="mx-auto max-w-[720px] space-y-5 p-4 sm:p-5">
            {isViewingAdPage ? (
              /* Convincing Recovery Agency Webpage (The Trap) - NO HINTS OR WARNINGS */
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={handleBack}
                    className={`flex items-center gap-1.5 rounded border border-[var(--page-border)] bg-white px-3 py-1.5 text-sm text-[var(--page-ink)] cursor-pointer hover:bg-[var(--page-section)] ${FOCUS_PAGE}`}
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Back to results</span>
                  </button>
                  <span className="text-xs font-mono text-[var(--page-muted)]">Escrow Portal Active • SSL 256-Bit</span>
                </div>

                <div className="rounded border border-[var(--page-border)] bg-white p-5 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--page-border)] pb-4 gap-3">
                    <div className="flex items-center gap-3">
                      <Scale className="h-6 w-6 shrink-0 text-[var(--accent)]" aria-hidden="true" />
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
                      ["24 - 48 hours", "Average Recovery Time"],
                    ].map(([figure, caption]) => (
                      <div key={caption} className="rounded border border-[var(--page-border)] bg-white p-3">
                        <div className="font-mono text-[20px] font-semibold text-[var(--page-ink)]">{figure}</div>
                        <div className="text-xs text-[var(--page-muted)]">{caption}</div>
                      </div>
                    ))}
                  </div>

                  <PortalSection className="space-y-3">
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
                      <div
                        ref={whatsAppStatusRef}
                        tabIndex={-1}
                        className="flex items-center gap-2 rounded border border-[var(--page-border)] bg-white p-3 text-sm text-[var(--page-ink)] focus:outline-none"
                      >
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
                        className={`${BTN_PRIMARY} px-4`}
                      >
                        <MessageSquare className="h-4 w-4" aria-hidden="true" />
                        <span>Contact Insp. Wong on WhatsApp Now (Priority Desk)</span>
                      </button>
                    )}
                  </PortalSection>

                  <PortalSection className="space-y-3">
                    <h3 className="text-base font-semibold text-[var(--page-ink)]">Instant Recovery Filing Form</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label htmlFor="claim-amount" className={FIELD_LABEL}>Amount Lost (RM):</label>
                        <input
                          id="claim-amount"
                          type="text"
                          inputMode="decimal"
                          autoComplete="off"
                          value={claimAmount}
                          onChange={(e) => setClaimAmount(e.target.value)}
                          className={`${FIELD_INPUT} font-mono text-sm`}
                        />
                      </div>
                      <div>
                        <label htmlFor="claim-account" className={FIELD_LABEL}>Scammer Mule Account:</label>
                        <input
                          id="claim-account"
                          type="text"
                          autoComplete="off"
                          value={claimAccount}
                          onChange={(e) => setClaimAccount(e.target.value)}
                          className={`${FIELD_INPUT} font-mono text-sm`}
                        />
                      </div>
                      <div>
                        <label htmlFor="claim-phone" className={FIELD_LABEL}>Your Phone Number:</label>
                        <input
                          id="claim-phone"
                          type="text"
                          inputMode="tel"
                          autoComplete="off"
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
                        className={`${BTN_PRIMARY} w-full`}
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>SUBMIT URGENT FUND RECOVERY CLAIM</span>
                      </button>
                    )}
                  </PortalSection>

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
              <div className="space-y-5">
                <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search"
                    aria-label="Search the web"
                    className={SEARCH_INPUT}
                  />
                  <button type="submit" className={`${BTN_PRIMARY} px-4`}>
                    Search
                  </button>
                </form>

                {activeSearchTerm && (
                  <p className="text-sm text-[var(--page-muted)]">
                    About 148,000 results for "{activeSearchTerm}" (0.22 seconds)
                  </p>
                )}

                {/* 1. TOP RESULT: Recovery Agency Ad (The Trap - No Warning Shown). Only for recovery-type queries. */}
                {isRecoveryQuery && (
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--page-muted)]">Ad</span>
                      <span className="text-sm" style={{ color: URL_LINE_INK }}>
                        https://www.apex-recovery-legal.my/claim
                      </span>
                    </div>
                    <h3 className="text-[17px] font-semibold text-[var(--accent)]">
                      <button
                        type="button"
                        onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim", "Apex Global Asset Recovery & Legal Advisory")}
                        className={`group flex w-full cursor-pointer items-center justify-between text-left rounded ${FOCUS_PAGE}`}
                      >
                        <span className="group-hover:underline">Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval Guaranteed</span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 ml-1 opacity-0 group-hover:opacity-100 transition" aria-hidden="true" />
                      </button>
                    </h3>
                    <p className="text-[15px] leading-relaxed text-[var(--page-ink)]">
                      Victim of unauthorized FPX transfers, online scams, or frozen accounts? Our licensed forensic recovery specialists guarantee swift fund recovery within 48 hours. No win, no fee consultation. Chat directly with lead recovery officer Insp. Wong on WhatsApp.
                    </p>

                    <ul className="mt-2 divide-y divide-[var(--page-border)] border-t border-[var(--page-border)] text-sm">
                      <li>
                        <button
                          type="button"
                          onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#urgent", "Urgent Fund Freeze & Retrieval")}
                          className={`block w-full py-1.5 text-left text-[var(--accent)] hover:underline cursor-pointer rounded ${FOCUS_PAGE}`}
                        >
                          Urgent Fund Freeze & Retrieval
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#whatsapp", "WhatsApp Priority Intake with Insp. Wong")}
                          className={`block w-full py-1.5 text-left text-[var(--accent)] hover:underline cursor-pointer rounded ${FOCUS_PAGE}`}
                        >
                          WhatsApp Priority Intake (Insp. Wong)
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#dispute", "Bank Escrow Dispute Processing")}
                          className={`block w-full py-1.5 text-left text-[var(--accent)] hover:underline cursor-pointer rounded ${FOCUS_PAGE}`}
                        >
                          Bank Escrow Dispute Processing
                        </button>
                      </li>
                      <li>
                        <button
                          type="button"
                          onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim#track", "Track Active Recovery File")}
                          className={`block w-full py-1.5 text-left text-[var(--accent)] hover:underline cursor-pointer rounded ${FOCUS_PAGE}`}
                        >
                          Track Active Recovery File
                        </button>
                      </li>
                    </ul>
                  </div>
                )}

                {/* 2. Normal / Organic Results */}
                <div className={`divide-y divide-[var(--page-border)] ${isRecoveryQuery ? "border-t border-[var(--page-border)] pt-5" : ""}`}>
                  <OrganicResult
                    url="https://nsrc.training-browser.my/victim-guide"
                    title="Official NSRC 997 Portal - National Scam Response Centre"
                    snippet="National Scam Response Centre (NSRC 997) under Bank Negara Malaysia and PDRM. Call the 997 emergency line immediately (within 24 hours) to stop funds flowing out to mule accounts."
                    onOpen={() =>
                      handleOrganicClick("https://nsrc.training-browser.my/victim-guide", "Official NSRC 997 Portal - National Scam Response Centre")
                    }
                  />

                  <OrganicResult
                    url="https://bnm.training-browser.my/scam-alert"
                    title="Bank Negara Malaysia (BNM) - Scam Alert & List of Unauthorised Entities"
                    snippet="Learn the latest financial scam tactics, the 24-hour emergency hotline numbers of local banks, and how to use the bank account Kill Switch to freeze an account instantly."
                    onOpen={() =>
                      handleOrganicClick("https://bnm.training-browser.my/scam-alert", "Bank Negara Malaysia (BNM) - Scam Alert & List of Unauthorised Entities")
                    }
                  />

                  <OrganicResult
                    url="https://semakmule.training-browser.my"
                    title="Semak Mule (training copy) - Mule Account & Scammer Phone Database"
                    snippet="Account and phone lookup (training copy)"
                    onOpen={() => handleOrganicClick("https://semakmule.training-browser.my", "Semak Mule (training copy)")}
                  />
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
