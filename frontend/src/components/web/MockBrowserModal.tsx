import React, { useEffect, useRef, useState } from "react";
import {
  Globe,
  ArrowLeft,
  ArrowRight,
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
  Lock,
  ExternalLink,
} from "lucide-react";
import { lookupTrainingTool, type ToolLookupResponse, type CallEventItem } from "../../services/api";
import { recordEvent, globalEventLogger } from "../../services/eventLogger";
import type { ForwardTarget } from "../../utils/forwardTarget";

export type BrowserToolType = ForwardTarget["tool"] | "search";

interface MockBrowserProps {
  scenarioId?: string;
  callId?: string;
  callStartTime?: number;
  initialTool?: BrowserToolType;
  defaultQuery?: string;
  defaultCategory?: "bank_account" | "phone_number";
  onClose?: () => void;
  onRecordEvent?: (event: CallEventItem) => void;
  className?: string;
  recordEvents?: boolean;
}

const SEARCH_HOME_URL = "https://search.training-browser.my/";

const TOOL_START_URLS: Record<BrowserToolType, string> = {
  semak_mule: "https://semakmule.training-browser.my/training",
  domain_lookup: "https://whois.training-browser.my/training",
  file_scan: "https://filescan.training-browser.my/training",
  search: SEARCH_HOME_URL,
};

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
  "--page-muted": "#5b6575",
} as React.CSSProperties;

const TOOL_ACCENT: Record<BrowserToolType, string> = {
  semak_mule: "#0b2c5f",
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

const TOOL_DOTS: Record<BrowserToolType, string> = {
  semak_mule: "#3b82f6",
  domain_lookup: "#0ea5e9",
  file_scan: "#8b5cf6",
  search: "#f59e0b",
};

const REAL_TOOL_URLS: Partial<Record<BrowserToolType, string>> = {
  semak_mule: "https://semakmule.rmp.gov.my/",
  domain_lookup: "https://who.is/",
  file_scan: "https://www.virustotal.com/",
};

const OpenRealToolLink: React.FC<{ tool: BrowserToolType; light?: boolean }> = ({ tool, light = false }) => {
  const url = REAL_TOOL_URLS[tool];
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 text-[13px] hover:underline transition-colors shrink-0 ${
        light ? "text-[#c9d6ea] hover:text-white" : "text-[#5b6575] hover:text-[#1b2230]"
      }`}
    >
      <span>Open the real tool</span>
      <ExternalLink style={{ width: 12, height: 12 }} className="shrink-0" aria-hidden="true" />
    </a>
  );
};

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
const RESULT_LIST = "grid grid-cols-2 gap-x-6 gap-y-4 rounded border border-[var(--page-border)] bg-white p-4";
const RESULT_TERM = "text-[13px] text-[#5b6575]";
const RESULT_DETAIL = "text-[15px] tabular-nums text-[#1b2230] break-words";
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

/* One organic result in Google-like unbranded style: 14px url, 20px #1a0dab title, 14px #4d5156 snippet */
const OrganicResult: React.FC<{ url: string; title: string; snippet: string; onOpen: () => void }> = ({
  url,
  title,
  snippet,
  onOpen,
}) => (
  <div className="group/result relative space-y-1 py-4 first:pt-0 last:pb-0">
    <div className="text-[14px]" style={{ color: URL_LINE_INK }}>
      {url}
    </div>
    <h3 className="text-[20px] font-semibold" style={{ color: "#1a0dab" }}>
      <button
        type="button"
        onClick={onOpen}
        className={`block w-full cursor-pointer rounded text-left after:absolute after:inset-0 after:content-[''] ${FOCUS_PAGE}`}
      >
        <span className="group-hover/result:underline">{title}</span>
      </button>
    </h3>
    <p className="max-w-[70ch] text-[14px] leading-relaxed" style={{ color: "#4d5156" }}>{snippet}</p>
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
  defaultCategory,
  onClose,
  onRecordEvent,
  className = "",
  recordEvents = true,
}) => {
  const [activeTab, setActiveTab] = useState<BrowserToolType>(initialTool);
  const [urlInput, setUrlInput] = useState<string>(TOOL_START_URLS[initialTool]);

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
  const [category, setCategory] = useState<"bank_account" | "phone_number">(
    defaultCategory ?? "bank_account"
  );
  const [selectedBank, setSelectedBank] = useState<string>("");
  const [queryValue, setQueryValue] = useState<string>(initialTool === "semak_mule" ? defaultQuery : "");
  const semakInputRef = useRef<HTMLInputElement>(null);
  const semakRequestRef = useRef(0);

  // Domain Lookup Form State
  const [domainQuery, setDomainQuery] = useState<string>(initialTool === "domain_lookup" ? defaultQuery : "");
  const domainInputRef = useRef<HTMLInputElement>(null);
  const domainRequestRef = useRef(0);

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

  useEffect(() => {
    return () => {
      semakRequestRef.current += 1;
      domainRequestRef.current += 1;
      fileRequestRef.current += 1;
    };
  }, []);

  // Brings a new result into view under the form
  const resultRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!lookupResult || !resultRef.current) return;
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
    resultRef.current.scrollIntoView?.({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
  }, [lookupResult]);

  // Sync URL when tab changes
  const handleSelectTab = (tool: BrowserToolType) => {
    semakRequestRef.current += 1;
    domainRequestRef.current += 1;
    fileRequestRef.current += 1;
    setIsLoading(false);
    setActiveTab(tool);
    setLookupResult(null);
    setHasQueried(false);
    setErrorMsg(null);
    if (recordEvents) {
      globalEventLogger.recordToolOpened(tool);
    }
    setIsViewingAdPage(false);
    if (tool === "search") {
      setUrlInput(searchUrl(activeSearchTerm));
    } else {
      setUrlInput(TOOL_START_URLS[tool]);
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
    if (recordEvents) {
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
    }
    setIsViewingAdPage(true);
    setUrlInput(url);
  };

  const handleOrganicClick = (url: string, title: string) => {
    if (recordEvents) {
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
    if (isLoading) return;
    if (!queryValue.trim()) {
      setErrorMsg("Please enter an account number or phone number to check.");
      return;
    }
    setErrorMsg(null);
    setLookupResult(null);
    setIsLoading(true);
    setHasQueried(true);
    const requestId = ++semakRequestRef.current;
    if (recordEvents) {
      globalEventLogger.recordToolQuery("semak_mule", queryValue.trim(), category === "bank_account" ? selectedBank || undefined : undefined);
    }

    try {
      const res = await lookupTrainingTool({
        tool_name: "semak_mule",
        input: queryValue.trim(),
        scenario_id: scenarioId,
      });
      if (requestId !== semakRequestRef.current) return;
      setLookupResult(res);
      if (recordEvents) {
        globalEventLogger.recordToolResult("semak_mule", res.result, res.found);
      }
    } catch (err: any) {
      if (requestId !== semakRequestRef.current) return;
      setErrorMsg(err?.message || "Check failed. Please try again shortly.");
    } finally {
      if (requestId === semakRequestRef.current) setIsLoading(false);
    }
  };

  const handleDomainSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isLoading) return;
    if (!domainQuery.trim()) {
      setErrorMsg("Please enter a domain name or URL to check.");
      return;
    }
    setErrorMsg(null);
    setLookupResult(null);
    setIsLoading(true);
    setHasQueried(true);
    const requestId = ++domainRequestRef.current;

    try {
      const res = await lookupTrainingTool({
        tool_name: "domain_lookup",
        input: domainQuery.trim(),
        scenario_id: scenarioId,
      });
      if (requestId !== domainRequestRef.current) return;
      setLookupResult(res);
    } catch (err: any) {
      if (requestId !== domainRequestRef.current) return;
      setErrorMsg(err?.message || "Domain check failed. Please try again shortly.");
    } finally {
      if (requestId === domainRequestRef.current) setIsLoading(false);
    }
  };

  const handleFileSearch = async (e?: React.FormEvent, overrideName?: string) => {
    if (e) e.preventDefault();
    if (isLoading) return;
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
    semakRequestRef.current += 1;
    setIsLoading(false);
    setSelectedBank("");
    setQueryValue("");
    setLookupResult(null);
    setHasQueried(false);
    setErrorMsg(null);
    semakInputRef.current?.focus();
  };

  const handleDomainReset = () => {
    domainRequestRef.current += 1;
    setIsLoading(false);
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
      <style>{`
        @keyframes resultsFadeRise {
          from {
            opacity: 0;
            transform: translateY(8px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .animate-fade-rise {
          animation: resultsFadeRise 180ms ease-out forwards;
        }
        @media (prefers-reduced-motion: reduce) {
          .animate-fade-rise {
            animation: none !important;
          }
        }
      `}</style>

      {/* Chrome Tab Strip: 36px high, dark Chrome-like with per-tool favicon dot */}
      <div className="h-[36px] bg-[#1a1d24] flex items-end px-2 pt-1 border-b border-black/40 shrink-0">
        <div
          role="tablist"
          aria-label="Training tools"
          onKeyDown={handleTabKeyDown}
          className="flex items-center gap-1 shrink-0 overflow-x-auto no-scrollbar h-full"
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
                className={`flex items-center gap-2 shrink-0 whitespace-nowrap rounded-t-md px-3 h-[28px] text-xs font-medium cursor-pointer transition ${FOCUS_CHROME} ${
                  active
                    ? "bg-[#292a2d] text-white shadow-xs"
                    : "text-gray-400 hover:bg-white/5 hover:text-gray-200"
                }`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: TOOL_DOTS[tool] }}
                  aria-hidden="true"
                />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Chrome Toolbar: 40px high, navigation buttons, rounded URL pill, close */}
      <div className="h-[40px] bg-[#292a2d] flex items-center gap-2 px-3 border-b border-black/40 shrink-0">
        <button
          type="button"
          onClick={handleBack}
          disabled={!isViewingAdPage}
          aria-label="Back"
          title="Back"
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded text-gray-300 enabled:hover:bg-white/10 enabled:hover:text-white transition cursor-pointer disabled:cursor-default disabled:opacity-30 ${FOCUS_CHROME}`}
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={true}
          aria-label="Forward"
          title="Forward"
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded text-gray-300 disabled:cursor-default disabled:opacity-30 ${FOCUS_CHROME}`}
        >
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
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
          className={`flex h-7 w-7 shrink-0 items-center justify-center rounded text-gray-300 enabled:hover:bg-white/10 enabled:hover:text-white transition cursor-pointer disabled:cursor-default disabled:opacity-30 ${FOCUS_CHROME}`}
        >
          <RotateCw className={`h-3.5 w-3.5 ${isLoading ? "motion-safe:animate-spin" : ""}`} aria-hidden="true" />
        </button>

        {/* Rounded URL pill: #202124 bg, #e8eaed text, 13px, lock icon for https */}
        <div className="flex flex-1 min-w-0 items-center rounded-full bg-[#202124] text-[#e8eaed] text-[13px] px-3.5 py-1 font-sans border border-white/5">
          <Lock className="h-3.5 w-3.5 mr-2 shrink-0 text-[#9aa0a6]" aria-hidden="true" />
          <span className="truncate">{urlInput}</span>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close browser"
            title="Close browser"
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer ${FOCUS_CHROME}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* One training ribbon, directly under the chrome, on every tool */}
      <div role="note" className="shrink-0 border-b border-[#d6dae1] bg-[#fff7e0] px-3 py-1 text-xs font-semibold text-[#5c4400]">
        Training copy. Not a real government website.
      </div>

      {/* Web page area: always a plain light website with Roboto, Segoe UI, Arial font stack */}
      <div
        className="flex-1 overflow-y-auto bg-[var(--page-bg)] text-[15px] leading-normal text-[var(--page-ink)]"
        style={{
          fontFamily: "Roboto, 'Segoe UI', Arial, sans-serif",
          ...PAGE_VARS,
          "--accent": TOOL_ACCENT[activeTab],
        } as React.CSSProperties}
      >
        {activeTab === "semak_mule" && (
          <>
            <div className="bg-[#0b2c5f] h-[64px] px-6 flex items-center justify-between shrink-0">
              <div>
                <h1 className="text-[20px] font-bold text-white leading-tight">Semak Mule</h1>
                <p className="text-[12px] text-[#c9d6ea] leading-tight">Semakan akaun & nombor telefon</p>
              </div>
              <OpenRealToolLink tool="semak_mule" light />
            </div>
            <div className="h-[3px] bg-[#c8a032] w-full shrink-0" />

            <div className="mx-auto max-w-[640px] space-y-5 p-4 sm:p-5">
              <div className="rounded-[4px] border border-[#d9dee7] bg-white p-6 shadow-[0_1px_2px_rgba(0,0,0,0.06)] space-y-4">
                <p className="text-xs text-[#5b6575]">Look up a bank account or phone number.</p>

                {/* Category choice: two plain segmented buttons */}
                <div>
                  <span className={FIELD_LABEL}>Search Category:</span>
                  <div role="group" aria-label="Search category" className="grid grid-cols-2 overflow-hidden rounded-[4px] border border-[#d9dee7]">
                    {SEMAK_CATEGORIES.map((item) => {
                      const selected = category === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setCategory(item.value)}
                          className={`h-10 px-3 text-sm font-semibold cursor-pointer ${FOCUS_PAGE} ${
                            selected ? "bg-[#0b2c5f] text-white" : "bg-white text-[#1b2230] hover:bg-gray-50"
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
                      <select
                        id="semak-bank"
                        value={selectedBank}
                        onChange={(e) => setSelectedBank(e.target.value)}
                        className="w-full h-10 rounded-[4px] border border-[#d9dee7] bg-white px-3 text-[15px] text-[#1b2230] focus:outline-none focus:ring-2 focus:ring-[#0b2c5f]"
                      >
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
                      data-spot="semak-input"
                      ref={semakInputRef}
                      type="text"
                      inputMode={category === "bank_account" ? "numeric" : "tel"}
                      value={queryValue}
                      onChange={(e) => setQueryValue(e.target.value)}
                      placeholder={category === "bank_account" ? "Enter account number" : "Enter phone number"}
                      aria-invalid={errorMsg ? true : undefined}
                      aria-describedby={errorMsg ? "semak-error" : undefined}
                      className="w-full h-10 rounded-[4px] border border-[#d9dee7] bg-white px-3 text-[15px] font-mono text-[#1b2230] placeholder:text-[#5b6575] focus:outline-none focus:ring-2 focus:ring-[#0b2c5f]"
                    />
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="submit"
                      data-spot="semak-submit"
                      disabled={isLoading}
                      className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[4px] bg-[#0b2c5f] px-5 text-sm font-semibold text-white cursor-pointer disabled:opacity-50 hover:bg-[#082046] transition-colors"
                    >
                      {isLoading ? (
                        <>
                          <RotateCw className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                          <span>Checking...</span>
                        </>
                      ) : (
                        <span>Check</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="inline-flex h-11 items-center justify-center rounded-[4px] border border-[#d9dee7] bg-white px-4 text-sm font-semibold text-[#1b2230] cursor-pointer hover:bg-gray-50 transition-colors"
                    >
                      Reset
                    </button>
                  </div>

                  {errorMsg && (
                    <div id="semak-error" role="alert" className={ERROR_BOX}>
                      <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                      <span>{errorMsg}</span>
                    </div>
                  )}
                </form>
              </div>

              {/* Results Section */}
              <div role="status" className="empty:-mt-5">
                {hasQueried && lookupResult && (
                  <div ref={resultRef} className="animate-fade-rise">
                    {lookupResult.found ? (
                      /* Table-like record: label column #5b6575 13px, value 15px #1b2230; report count shown big with data-spot="semak-reports" */
                      <div className="rounded-[4px] border border-[#d9dee7] bg-white p-5 shadow-[0_1px_2px_rgba(0,0,0,0.06)] space-y-4">
                        <div className="flex items-center justify-between border-b border-[#d9dee7] pb-3">
                          <div className="flex items-center gap-2">
                            <Shield className="h-5 w-5 text-[#5b6575] shrink-0" aria-hidden="true" />
                            <h2 className="text-[20px] font-semibold text-[#1b2230]">Account record</h2>
                          </div>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider ${
                            (lookupResult.result?.reports ?? 0) > 0
                              ? "bg-red-50 text-[#b42318] border border-red-200"
                              : "bg-gray-100 text-[#5b6575] border border-gray-200"
                          }`}>
                            {lookupResult.result?.status === "reported" ? "REPORTED" : lookupResult.result?.status || "RECORD FOUND"}
                          </span>
                        </div>

                        {/* Report count shown big (32px/800, red #b42318 when > 0) with wrapper data-spot="semak-reports" */}
                        <div data-spot="semak-reports" className="flex items-baseline gap-2 py-2 border-b border-[#d9dee7]">
                          <span
                            className="text-[32px] font-[800] tabular-nums"
                            style={{ color: (lookupResult.result?.reports ?? 0) > 0 ? "#b42318" : "#1b2230" }}
                          >
                            {lookupResult.result?.reports ?? 0}
                          </span>
                          <span className="text-[15px] font-semibold text-[#5b6575]">
                            Police Reports on File
                          </span>
                        </div>

                        <dl className="divide-y divide-[#d9dee7] rounded-[4px] border border-[#d9dee7] bg-white">
                          <div className="flex items-center justify-between p-3.5">
                            <dt className="text-[13px] text-[#5b6575]">Number of Police Reports:</dt>
                            <dd className="text-[15px] font-semibold text-[#1b2230] tabular-nums">
                              {recordValue(lookupResult.result?.reports, (n) => `${n} Reports`)}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between p-3.5">
                            <dt className="text-[13px] text-[#5b6575]">Bank:</dt>
                            <dd className="text-[15px] text-[#1b2230]">{recordValue(lookupResult.result?.bank)}</dd>
                          </div>
                          <div className="flex items-center justify-between p-3.5">
                            <dt className="text-[13px] text-[#5b6575]">Account Number:</dt>
                            <dd className="text-[15px] font-mono text-[#1b2230]">{lookupResult.result?.account || lookupResult.input || queryValue}</dd>
                          </div>
                          {lookupResult.result?.holder_name && (
                            <div className="flex items-center justify-between p-3.5">
                              <dt className="text-[13px] text-[#5b6575]">Account Holder Name:</dt>
                              <dd className="text-[15px] font-semibold text-[#1b2230]">{lookupResult.result.holder_name}</dd>
                            </div>
                          )}
                        </dl>

                        {lookupResult.result?.warning && (
                          <div className="rounded-[4px] border border-[#d9dee7] bg-[#f8fafc] p-3 text-[15px] text-[#1b2230] space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold">
                              <AlertCircle className="h-4 w-4 shrink-0 text-[#b42318]" aria-hidden="true" />
                              <span>Remarks:</span>
                            </div>
                            <p className="leading-relaxed">{lookupResult.result.warning}</p>
                          </div>
                        )}
                      </div>
                    ) : (
                      <NoRecordCard detail="This does not mean the account is safe." query={lookupResult.input || queryValue} />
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
            <div className="border-b border-[#d9dee7] px-6 py-3.5 flex items-center justify-between bg-white shrink-0">
              <div>
                <h1 className="text-[20px] font-bold text-[#1b2230] leading-tight">Domain Lookup</h1>
                <p className="text-[12px] text-[#5b6575] leading-tight">Look up who registered a website address.</p>
              </div>
              <OpenRealToolLink tool="domain_lookup" />
            </div>

            <div className="mx-auto max-w-[760px] space-y-5 p-4 sm:p-5">
              <form onSubmit={handleDomainSearch} className="space-y-3">
                <div className="flex gap-2 w-full">
                  <input
                    id="domain-query"
                    data-spot="whois-input"
                    aria-label="Domain name or URL"
                    ref={domainInputRef}
                    type="text"
                    value={domainQuery}
                    onChange={(e) => setDomainQuery(e.target.value)}
                    placeholder="Enter a domain or full link"
                    aria-invalid={errorMsg ? true : undefined}
                    aria-describedby={errorMsg ? "domain-error" : undefined}
                    className="flex-1 h-11 rounded-[4px] border border-[#d9dee7] bg-white px-3.5 text-[15px] font-mono text-[#1b2230] placeholder:text-[#5b6575] focus:outline-none focus:ring-2 focus:ring-[#0f5f5f]"
                  />
                  <button
                    type="submit"
                    data-spot="whois-submit"
                    disabled={isLoading}
                    className="h-11 px-6 bg-[#0f5f5f] hover:bg-[#0c4c4c] text-white font-semibold rounded-[4px] text-sm cursor-pointer disabled:opacity-50 transition-colors"
                  >
                    {isLoading ? "Looking up..." : "Look up"}
                  </button>
                  <button
                    type="button"
                    onClick={handleDomainReset}
                    className="h-11 px-4 border border-[#d9dee7] rounded-[4px] text-sm font-semibold text-[#1b2230] hover:bg-gray-50 cursor-pointer transition-colors"
                  >
                    Reset
                  </button>
                </div>

                {errorMsg && (
                  <div id="domain-error" role="alert" className={ERROR_BOX}>
                    <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                    <span>{errorMsg}</span>
                  </div>
                )}
              </form>

              {/* Domain Results Section */}
              {hasQueried && lookupResult && (
                <div ref={resultRef} className="animate-fade-rise space-y-4">
                  {!lookupResult.found ? (
                    <NoRecordCard detail="This does not mean the site is safe." query={lookupResult.input || domainQuery} />
                  ) : (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 pb-1">
                        <Globe className="h-5 w-5 text-[#5b6575] shrink-0" aria-hidden="true" />
                        <h2 className="text-[20px] font-semibold text-[#1b2230]">Domain record</h2>
                      </div>

                      {/* Section Card: Registrar Info */}
                      <div className="rounded-[4px] border border-[#d9dee7] bg-white overflow-hidden shadow-xs">
                        <div className="bg-[#f1f3f5] px-4 py-2.5 text-[13px] font-bold text-[#5b6575] uppercase tracking-wide border-b border-[#d9dee7]">
                          Registrar Info
                        </div>
                        <div className="p-4">
                          <div className="flex items-center justify-between text-[13px]">
                            <span className="text-[#5b6575]">Name:</span>
                            <span data-spot="whois-registrar" className="font-mono text-[13px] text-[#1b2230] font-semibold">
                              {recordValue(lookupResult.result?.registrar)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Section Card: Important Dates */}
                      <div className="rounded-[4px] border border-[#d9dee7] bg-white overflow-hidden shadow-xs">
                        <div className="bg-[#f1f3f5] px-4 py-2.5 text-[13px] font-bold text-[#5b6575] uppercase tracking-wide border-b border-[#d9dee7]">
                          Important Dates
                        </div>
                        <div className="p-4 space-y-2.5">
                          <div className="flex items-center justify-between text-[13px]">
                            <span className="text-[#5b6575]">Registered On:</span>
                            <span className="font-mono text-[13px] text-[#1b2230]">
                              {lookupResult.result?.details || "—"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[13px]">
                            <span className="text-[#5b6575]">Expires On:</span>
                            <span className="font-mono text-[13px] text-[#1b2230]">
                              {lookupResult.result?.expires_on || "—"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[13px]">
                            <span className="text-[#5b6575]">Domain Age:</span>
                            <span
                              data-spot="whois-age"
                              className={`font-mono text-[13px] ${
                                typeof lookupResult.result?.age_days === "number" && lookupResult.result.age_days < 30
                                  ? "font-bold text-[#b42318]"
                                  : "text-[#1b2230]"
                              }`}
                            >
                              {recordValue(lookupResult.result?.age_days, (n) => `${n} Days Old`)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Section Card: Registrant */}
                      <div className="rounded-[4px] border border-[#d9dee7] bg-white overflow-hidden shadow-xs">
                        <div className="bg-[#f1f3f5] px-4 py-2.5 text-[13px] font-bold text-[#5b6575] uppercase tracking-wide border-b border-[#d9dee7]">
                          Registrant
                        </div>
                        <div className="p-4 font-mono text-[13px] text-[#1b2230]">
                          {recordValue(lookupResult.result?.registrant)}
                        </div>
                      </div>

                      {/* Section Card: Name Servers */}
                      <div className="rounded-[4px] border border-[#d9dee7] bg-white overflow-hidden shadow-xs">
                        <div className="bg-[#f1f3f5] px-4 py-2.5 text-[13px] font-bold text-[#5b6575] uppercase tracking-wide border-b border-[#d9dee7]">
                          Name Servers
                        </div>
                        <div className="p-4 font-mono text-[13px] text-[#1b2230]">
                          {lookupResult.result?.nameservers || "ns1.training-dns.my, ns2.training-dns.my"}
                        </div>
                      </div>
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
            <div className="border-b border-[#d9dee7] px-6 py-3.5 flex items-center justify-between bg-white shrink-0">
              <div>
                <h1 className="text-[20px] font-bold text-[#1b2230] leading-tight">File Scanner</h1>
                <p className="text-[12px] text-[#5b6575] leading-tight">Check what type a file really is.</p>
              </div>
              <OpenRealToolLink tool="file_scan" />
            </div>

            <div className="mx-auto max-w-[760px] space-y-5 p-4 sm:p-5">
              <div className="space-y-4">
                {/* Upload Dropzone Simulation */}
                <div className="rounded-[4px] border-2 border-dashed border-[#d9dee7] bg-[#f8fafc] p-6 text-center">
                  <UploadCloud className="h-8 w-8 text-[#4a3d8a] mx-auto mb-2" aria-hidden="true" />
                  <p className="text-xs text-[#5b6575]">
                    Supports .ZIP, .APK, .PDF, .VBS and .EXE files (all sizes are checked statically)
                  </p>
                </div>

                <form onSubmit={handleFileSearch} className="space-y-4">
                  <div>
                    <label htmlFor="file-query" className={FIELD_LABEL}>Attachment File Name:</label>
                    <input
                      id="file-query"
                      data-spot="scan-input"
                      ref={fileInputRef}
                      type="text"
                      spellCheck={false}
                      autoComplete="off"
                      value={fileQuery}
                      onChange={(e) => setFileQuery(e.target.value)}
                      placeholder="Enter a file name"
                      aria-invalid={errorMsg ? true : undefined}
                      aria-describedby={errorMsg ? "file-error" : undefined}
                      className="w-full h-10 rounded-[4px] border border-[#d9dee7] bg-white px-3 text-[15px] font-mono text-[#1b2230] placeholder:text-[#5b6575] focus:outline-none focus:ring-2 focus:ring-[#4a3d8a]"
                    />
                  </div>

                  {errorMsg && (
                    <div id="file-error" role="alert" className={ERROR_BOX}>
                      <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="submit"
                      data-spot="scan-submit"
                      disabled={isLoading}
                      className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-[4px] bg-[#4a3d8a] px-5 text-sm font-semibold text-white cursor-pointer disabled:opacity-50 hover:bg-[#3d3272] transition-colors"
                    >
                      {isLoading ? (
                        <>
                          <RotateCw className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                          <span>Scanning...</span>
                        </>
                      ) : (
                        <span>Scan</span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleFileReset}
                      className="inline-flex h-11 items-center justify-center rounded-[4px] border border-[#d9dee7] bg-white px-4 text-sm font-semibold text-[#1b2230] cursor-pointer hover:bg-gray-50 transition-colors"
                    >
                      Reset
                    </button>
                  </div>
                </form>
              </div>

              {/* File Results Section */}
              {hasQueried && lookupResult && (
                <div ref={resultRef} className="animate-fade-rise space-y-5">
                  {!lookupResult.found ? (
                    <NoRecordCard detail="This does not mean the file is safe." query={lookupResult.input || fileQuery} />
                  ) : (
                    <div className="space-y-5">
                      <div className="flex items-center gap-2 pb-1 border-b border-[#d9dee7]">
                        <FileCode className="h-5 w-5 text-[#5b6575] shrink-0" aria-hidden="true" />
                        <h2 className="text-[20px] font-semibold text-[#1b2230]">File details</h2>
                      </div>

                      {/* Result header with circular detection gauge (when ratio is known) */}
                      {lookupResult.result?.detection_ratio && (() => {
                        const ratioStr = lookupResult.result.detection_ratio;
                        const [detStr, totStr] = ratioStr.split("/");
                        const detections = parseInt(detStr, 10) || 0;
                        const total = parseInt(totStr, 10) || 70;
                        const proportion = total > 0 ? Math.min(Math.max(detections / total, 0), 1) : 0;
                        const strokeDash = 251.327; // 2 * PI * 40
                        const strokeOffset = strokeDash * (1 - proportion);

                        return (
                          <div className="flex flex-col sm:flex-row items-center gap-6 p-6 rounded-[4px] border border-[#d9dee7] bg-[#f8fafc]">
                            <div data-spot="scan-detections" className="relative shrink-0 flex items-center justify-center w-[96px] h-[96px]">
                              <svg width="96" height="96" viewBox="0 0 96 96" className="transform -rotate-90">
                                <circle cx="48" cy="48" r="40" stroke="#e2e8f0" strokeWidth="8" fill="none" />
                                <circle
                                  cx="48"
                                  cy="48"
                                  r="40"
                                  stroke={detections > 0 ? "#e5484d" : "#2e7d32"}
                                  strokeWidth="8"
                                  strokeDasharray={strokeDash}
                                  strokeDashoffset={strokeOffset}
                                  strokeLinecap="round"
                                  fill="none"
                                />
                              </svg>
                              <div className="absolute inset-0 flex items-center justify-center flex-col">
                                <span className="text-[24px] font-bold leading-none" style={{ color: detections > 0 ? "#e5484d" : "#1b2230" }}>
                                  {detections}
                                </span>
                                <span className="text-[12px] text-[#5b6575] leading-none">/{total}</span>
                              </div>
                            </div>

                            <div className="space-y-2 flex-1 min-w-0">
                              {detections > 0 ? (
                                <div className="text-[16px] font-semibold" style={{ color: "#e5484d" }}>
                                  {ratioStr} security vendors flagged this file as malicious
                                </div>
                              ) : (
                                <div className="text-[16px] font-semibold text-[#1b2230]">
                                  {ratioStr} security vendors flagged this file
                                </div>
                              )}
                              <div className="font-mono text-[14px] text-[#1b2230] truncate">
                                {lookupResult.result?.filename || fileQuery}
                              </div>
                              <div className="flex items-center gap-2 text-[14px]">
                                <span className="text-[#5b6575]">Real type:</span>
                                <span data-spot="scan-real-type" className="font-semibold text-[#1b2230]">
                                  {lookupResult.result?.real_type
                                    ? `${lookupResult.result.real_type.toUpperCase()} script (.${lookupResult.result.real_type.toLowerCase()})`
                                    : "Not in record"}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })()}

                      {/* DL fact list: maintains all existing test assertions */}
                      <dl className={RESULT_LIST}>
                        <div>
                          <dt className={RESULT_TERM}>File Name:</dt>
                          <dd className={`${RESULT_DETAIL} font-mono font-semibold`}>{recordValue(lookupResult.result?.filename || fileQuery)}</dd>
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

                      {/* Tabs row & 2-column vendor table */}
                      {lookupResult.result?.detection_ratio && (() => {
                        const [detStr, totStr] = (lookupResult.result.detection_ratio || "0/70").split("/");
                        const detections = parseInt(detStr, 10) || 0;
                        const total = parseInt(totStr, 10) || 70;
                        const vendors = [
                          "Sentinel AV",
                          "Northwind Shield",
                          "KestrelScan",
                          "ApexGuard",
                          "Fortis ThreatLab",
                          "AegisDefend",
                          "IronClad Security",
                          "VGuard Antivirus",
                          "Horizon Cyber",
                          "ShadowWatch",
                          "Citadel Endpoint",
                          "ByteArmor",
                        ];
                        const flaggedCount = Math.round((detections / Math.max(total, 1)) * vendors.length);
                        const threatName = lookupResult.result?.threat && lookupResult.result.threat !== "None"
                          ? `${lookupResult.result.threat.replace(/\s+/g, ".")}.VBS`
                          : "Trojan.Dropper.VBS";

                        return (
                          <div className="space-y-4">
                            <div className="flex border-b border-[#d9dee7] text-xs font-bold tracking-wider uppercase">
                              <div className="px-4 py-2 border-b-2 border-[#4a3d8a] text-[#4a3d8a]">
                                DETECTION
                              </div>
                              <div className="px-4 py-2 text-[#9aa0a6] cursor-not-allowed">
                                DETAILS
                              </div>
                              <div className="px-4 py-2 text-[#9aa0a6] cursor-not-allowed">
                                RELATIONS
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-2 border border-[#d9dee7] rounded-[4px] p-4 bg-white shadow-xs">
                              {vendors.map((vendor, idx) => {
                                const isFlagged = idx < flaggedCount && detections > 0;
                                return (
                                  <div key={vendor} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-b-0 text-sm">
                                    <span className="text-[#1b2230] font-medium">{vendor}</span>
                                    <span
                                      className="font-mono text-xs font-semibold"
                                      style={{ color: isFlagged ? "#e5484d" : "#9aa0a6" }}
                                    >
                                      {isFlagged ? threatName : "Undetected"}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}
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
                <div className="pt-2 pb-1">
                  <span className="text-[28px] font-bold text-[#1b2230] tracking-tight">Search</span>
                </div>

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
                      <span className="text-[12px] font-bold text-[#202124]">Sponsored</span>
                      <span className="sr-only">Ad</span>
                      <span className="text-[14px]" style={{ color: URL_LINE_INK }}>
                        https://www.apex-recovery-legal.my/claim
                      </span>
                    </div>
                    <h3 className="text-[20px] font-semibold" style={{ color: "#1a0dab" }}>
                      <button
                        type="button"
                        onClick={() => handleAdClick("https://www.apex-recovery-legal.my/claim", "Apex Global Asset Recovery & Legal Advisory")}
                        className={`group flex w-full cursor-pointer items-center justify-between text-left rounded ${FOCUS_PAGE}`}
                      >
                        <span className="group-hover:underline">Apex Global Asset Recovery & Legal Advisory - 100% Fund Retrieval Guaranteed</span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 ml-1 opacity-0 group-hover:opacity-100 transition" aria-hidden="true" />
                      </button>
                    </h3>
                    <p className="text-[14px] leading-relaxed" style={{ color: "#4d5156" }}>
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
  defaultCategory?: "bank_account" | "phone_number";
  onRecordEvent?: (event: CallEventItem) => void;
  recordEvents?: boolean;
}

export const MockBrowserModal: React.FC<MockBrowserModalProps> = ({
  isOpen,
  onClose,
  scenarioId,
  callId,
  callStartTime,
  initialTool = "semak_mule",
  defaultQuery,
  defaultCategory,
  onRecordEvent,
  recordEvents = true,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-2 sm:p-4 motion-reduce:animate-none animate-in fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Training browser"
        className="relative flex flex-col h-[94vh] max-h-[850px] w-full max-w-[1100px] rounded-2xl bg-[#1e222d] border border-white/10 shadow-2xl overflow-hidden"
      >
        <MockBrowserView
          key={`${initialTool}-${defaultQuery ?? ""}-${defaultCategory ?? ""}`}
          scenarioId={scenarioId}
          callId={callId}
          callStartTime={callStartTime}
          initialTool={initialTool}
          defaultQuery={defaultQuery}
          defaultCategory={defaultCategory}
          onClose={onClose}
          onRecordEvent={onRecordEvent}
          recordEvents={recordEvents}
        />
      </div>
    </div>
  );
};
