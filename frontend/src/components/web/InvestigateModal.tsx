import React from "react";
import {
  ShieldAlert,
  AlertTriangle,
  X,
  Globe,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  HelpCircle,
  Sparkles,
  ArrowRight,
  Send,
  Fingerprint,
  Cpu,
  Search,
  ScanLine,
  Radio,
  FileCode2,
  Binary,
  Info,
  AlertCircle,
} from "lucide-react";
import {
  fetchInvestigation,
  evaluateSandboxVerdict,
  type InvestigateResponse,
  type EvaluateVerdictResponse,
  type WebSearchItem,
} from "../../services/api";

interface InvestigateModalProps {
  isOpen: boolean;
  onClose: () => void;
  scenarioId: string;
  targetArtifact?: string;
  language?: string;
  onApplyAdviceToCall?: (advice: string) => void;
}

export const InvestigateModal: React.FC<InvestigateModalProps> = ({
  isOpen,
  onClose,
  scenarioId,
  targetArtifact,
  language = "chinese",
  onApplyAdviceToCall,
}) => {
  const isZh = language === "chinese" || language === "zh";

  const [data, setData] = React.useState<InvestigateResponse | null>(null);
  const [isLoading, setIsLoading] = React.useState<boolean>(false);
  const [error, setError] = React.useState<string | null>(null);
  const [activeTab, setActiveTab] = React.useState<"evidence" | "triage" | "remedies">("evidence");

  // Progressive scan states
  const [isScanning, setIsScanning] = React.useState<boolean>(false);
  const [hasScanned, setHasScanned] = React.useState<boolean>(false);
  const [scanStepIndex, setScanStepIndex] = React.useState<number>(0);

  // Search states
  const [searchQuery, setSearchQuery] = React.useState<string>("");
  const [selectedTag, setSelectedTag] = React.useState<string | null>(null);

  // User interactive triage states
  const [userVerdict, setUserVerdict] = React.useState<"safe" | "suspicious" | "malicious" | null>(null);
  const [selectedFlags, setSelectedFlags] = React.useState<string[]>([]);
  const [isSubmittingTriage, setIsSubmittingTriage] = React.useState<boolean>(false);
  const [triageResult, setTriageResult] = React.useState<EvaluateVerdictResponse | null>(null);

  const loadData = React.useCallback(async () => {
    if (!scenarioId) return;
    setIsLoading(true);
    setError(null);
    setTriageResult(null);
    setUserVerdict(null);
    setSelectedFlags([]);
    setHasScanned(false);
    setIsScanning(false);
    setSearchQuery("");
    setSelectedTag(null);
    setActiveTab("evidence");

    try {
      const res = await fetchInvestigation(scenarioId, targetArtifact, language);
      setData(res);
    } catch (err: any) {
      console.warn("Failed to fetch live threat intel:", err);
      setError(err?.message || (isZh ? "无法从后端加载威胁情报" : "Failed to load threat intel from backend"));
    } finally {
      setIsLoading(false);
    }
  }, [scenarioId, targetArtifact, language, isZh]);

  React.useEffect(() => {
    if (isOpen) {
      loadData();
    }
  }, [isOpen, loadData]);

  // Filter web search items based on search query or tag with smart multi-token & semantic scoring
  const filteredSearchItems: WebSearchItem[] = React.useMemo(() => {
    if (!data?.web_search_results) return [];
    let items = data.web_search_results;
    if (selectedTag) {
      items = items.filter((item) => item.tag === selectedTag);
    }

    const rawQuery = searchQuery.trim().toLowerCase();
    if (!rawQuery) return items;

    // Split search query by whitespace, commas, etc. into tokens
    const rawTerms = rawQuery
      .split(/[\s,，+]+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0);

    if (rawTerms.length === 0) return items;

    // Score items based on relevance
    const scored = items.map((item) => {
      const titleLower = (item.title || "").toLowerCase();
      const snippetLower = (item.snippet || "").toLowerCase();
      const sourceLower = (item.source || "").toLowerCase();
      const tagLower = (item.tag || "").toLowerCase();
      const fullText = `${titleLower} ${snippetLower} ${sourceLower} ${tagLower}`;

      let score = 0;

      // Full phrase exact match
      if (fullText.includes(rawQuery)) {
        score += 100;
      }

      // Token matches
      for (const term of rawTerms) {
        if (titleLower.includes(term)) {
          score += 25;
        } else if (snippetLower.includes(term)) {
          score += 15;
        } else if (sourceLower.includes(term)) {
          score += 15;
        } else if (tagLower.includes(term)) {
          score += 10;
        } else {
          // If term has length >= 3, check prefix and suffix sub-substrings
          if (term.length >= 3) {
            const subFront = term.slice(0, 2);
            const subBack = term.slice(-2);
            if (fullText.includes(subFront) || fullText.includes(subBack)) {
              score += 8;
            }
          }
        }
      }

      return { item, score };
    });

    return scored
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((s) => s.item);
  }, [data?.web_search_results, searchQuery, selectedTag]);

  const handleRunScan = () => {
    setIsScanning(true);
    setScanStepIndex(0);

    const steps = [
      isZh ? "正在解包归档与反汇编字节码..." : "Decompressing archive & disassembling bytecode...",
      isZh ? "正在提取 AndroidManifest.xml 权限与广播声明..." : "Extracting AndroidManifest.xml permissions...",
      isZh ? "正在匹配 70 家云端杀毒引擎特征与 YARA 规则..." : "Querying 70 AV cloud engines & matching YARA rules...",
      isZh ? "扫描完成！已提取深度恶意行为特征。" : "Scan completed! High-risk routines captured.",
    ];

    let current = 0;
    const interval = setInterval(() => {
      current += 1;
      if (current < steps.length) {
        setScanStepIndex(current);
      } else {
        clearInterval(interval);
        setIsScanning(false);
        setHasScanned(true);
      }
    }, 400);
  };

  const toggleFlag = (flagId: string) => {
    setSelectedFlags((prev) =>
      prev.includes(flagId) ? prev.filter((id) => id !== flagId) : [...prev, flagId]
    );
  };

  const handleEvaluateVerdict = async () => {
    if (!userVerdict) return;
    setIsSubmittingTriage(true);
    try {
      const res = await evaluateSandboxVerdict({
        scenario_id: scenarioId,
        user_verdict: userVerdict,
        selected_indicators: selectedFlags,
        language: language,
      });
      setTriageResult(res);
    } catch (e: any) {
      console.warn("Failed to evaluate verdict:", e);
    } finally {
      setIsSubmittingTriage(false);
    }
  };

  const handleSyncToCall = () => {
    if (triageResult?.suggested_call_advice && onApplyAdviceToCall) {
      onApplyAdviceToCall(triageResult.suggested_call_advice);
    }
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-sm animate-in fade-in select-none">
      <div className="relative flex flex-col max-h-[94vh] w-full max-w-2xl rounded-3xl border border-red-500/30 bg-[#121b22] text-white shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4 bg-[#182229]">
          <div className="flex items-center space-x-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/20 text-red-400 ring-1 ring-red-500/30">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <h3 className="text-base font-bold text-gray-100">
                  {isZh ? "威胁沙盒分析仪" : "Threat Sandbox Inspector"}
                </h3>
                <span className="rounded-full bg-red-500/20 px-2 py-0.5 text-[10px] font-bold text-red-400">
                  {isZh ? "Track 3 AI 法医排查" : "Track 3 AI Forensics"}
                </span>
              </div>
              <p className="text-xs text-gray-400">
                {isZh
                  ? "表面信息审查 • 线上深度扫描 • 全网情报检索 • 自主研判"
                  : "Surface Metadata • Deep Cloud Scan • Threat Search • User Triage"}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-gray-400 hover:bg-white/10 hover:text-white transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-white/10 bg-[#141e26] px-6 pt-3 space-x-2">
          <button
            onClick={() => setActiveTab("evidence")}
            className={`flex items-center space-x-1.5 rounded-t-xl px-4 py-2 text-xs font-bold transition border-t border-x ${
              activeTab === "evidence"
                ? "bg-[#121b22] text-white border-white/15"
                : "border-transparent text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <Fingerprint className="h-3.5 w-3.5 text-cyan-400" />
            <span>{isZh ? "1. 证据线索与情报审查" : "1. Evidence & Intelligence"}</span>
          </button>
          <button
            onClick={() => setActiveTab("triage")}
            className={`flex items-center space-x-1.5 rounded-t-xl px-4 py-2 text-xs font-bold transition border-t border-x relative ${
              activeTab === "triage"
                ? "bg-[#121b22] text-white border-white/15"
                : "border-transparent text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <Cpu className="h-3.5 w-3.5 text-amber-400" />
            <span>{isZh ? "2. 自主安全研判" : "2. User Forensic Triage"}</span>
            {!triageResult && (
              <span className="flex h-2 w-2 rounded-full bg-amber-400 animate-pulse ml-1" />
            )}
          </button>
          <button
            onClick={() => setActiveTab("remedies")}
            className={`flex items-center space-x-1.5 rounded-t-xl px-4 py-2 text-xs font-bold transition border-t border-x ${
              activeTab === "remedies"
                ? "bg-[#121b22] text-white border-white/15"
                : "border-transparent text-gray-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>{isZh ? "3. 官方防范指南" : "3. Actionable Remedies"}</span>
          </button>
        </div>

        {/* Body Content */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-20 space-y-3">
              <Loader2 className="h-8 w-8 animate-spin text-red-400" />
              <p className="text-xs text-gray-400">
                {isZh
                  ? "正在载入大马威胁情报与排查样本档案..."
                  : "Loading Malaysian threat intelligence & artifact profile..."}
              </p>
            </div>
          ) : error && !data ? (
            <div className="rounded-2xl border border-red-500/30 bg-red-950/20 p-4 text-center">
              <AlertTriangle className="h-6 w-6 text-red-400 mx-auto mb-2" />
              <p className="text-xs text-red-300 font-semibold mb-2">{error}</p>
              <button
                onClick={loadData}
                className="inline-flex items-center space-x-1.5 rounded-lg bg-red-500/20 px-3 py-1.5 text-xs text-red-300 hover:bg-red-500/30 transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{isZh ? "重新排查" : "Retry Inspection"}</span>
              </button>
            </div>
          ) : (
            <>
              {/* TAB 1: Progressive Evidence Inspection */}
              {activeTab === "evidence" && (
                <div className="space-y-4 animate-in fade-in">
                  {/* --- SECTION 1: SURFACE METADATA (What is visible immediately) --- */}
                  <div className="rounded-2xl border border-white/10 bg-[#182229] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 text-xs font-bold text-gray-200">
                        <Binary className="h-4 w-4 text-cyan-400" />
                        <span>{isZh ? "表面线索看板" : "Surface Artifact Metadata"}</span>
                      </div>
                      <span className="rounded bg-white/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300 uppercase">
                        {data?.artifact_type}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                      {/* File Name */}
                      <div className="rounded-xl bg-black/40 p-2.5 border border-white/5 space-y-0.5">
                        <span className="text-[10px] text-gray-400 uppercase font-mono">
                          {isZh ? "文件名 / 目标" : "File / Target"}
                        </span>
                        <div className="font-mono text-xs text-rose-300 font-bold truncate">
                          {data?.surface_metadata?.file_name || data?.target}
                        </div>
                      </div>

                      {/* Package Name / Obfuscated Host */}
                      <div className="rounded-xl bg-black/40 p-2.5 border border-white/5 space-y-0.5">
                        <span className="text-[10px] text-gray-400 uppercase font-mono flex items-center justify-between">
                          <span>{isZh ? "内部包名 / 域名" : "Package ID / Host"}</span>
                          <span className="text-amber-400 font-bold text-[9px]">{isZh ? "可疑混淆" : "Suspicious"}</span>
                        </span>
                        <div className="font-mono text-xs text-yellow-300 font-bold truncate">
                          {data?.surface_metadata?.package_id_or_host || "com.sec.app.x982f_v2"}
                        </div>
                      </div>

                      {/* Source Channel */}
                      <div className="rounded-xl bg-black/40 p-2.5 border border-white/5 space-y-0.5">
                        <span className="text-[10px] text-gray-400 uppercase font-mono">
                          {isZh ? "分发来源与渠道" : "Distribution Source"}
                        </span>
                        <div className="text-xs text-gray-200 font-medium">
                          {data?.surface_metadata?.distribution_source || (isZh ? "WhatsApp 私聊私发未知来源" : "WhatsApp Chat Sideload")}
                        </div>
                      </div>

                      {/* File Size / Format */}
                      <div className="rounded-xl bg-black/40 p-2.5 border border-white/5 space-y-0.5">
                        <span className="text-[10px] text-gray-400 uppercase font-mono">
                          {isZh ? "文件格式与大小" : "Format & Size"}
                        </span>
                        <div className="font-mono text-xs text-gray-300">
                          {data?.surface_metadata?.file_size_or_format || "4.2 MB (APK)"}
                        </div>
                      </div>
                    </div>

                    {/* Social Engineering Anomaly Pill */}
                    {data?.surface_metadata?.social_anomaly_hint && (
                      <div className="rounded-xl border border-amber-500/40 bg-amber-950/20 p-2.5 flex items-start space-x-2 text-xs text-amber-200">
                        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-amber-300 mr-1.5">
                            {isZh ? "社交工程破绽:" : "Social Anomaly:"}
                          </span>
                          <span className="text-[11px] leading-relaxed text-amber-100">
                            {data.surface_metadata.social_anomaly_hint}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Investigation Reality Alert */}
                    <div className="rounded-xl bg-blue-950/25 border border-blue-500/30 p-2.5 text-[11px] text-blue-200 leading-relaxed flex items-start space-x-2">
                      <Info className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
                      <span>
                        {isZh
                          ? "法医排查建议：仅凭表面信息无法看清内部高危行为。关于其申请的系统敏感权限与后台代码，需运行下方沙盒安全扫描；亦可在下方全网情报检索核对大马媒体曝光。"
                          : "Forensic Note: Surface metadata cannot reveal concealed routines. Run the Sandbox Scan below to extract permissions, or verify via Malaysian advisories."}
                      </span>
                    </div>
                  </div>

                  {/* --- SECTION 2: ONLINE CLOUD SANDBOX SCANNER --- */}
                  <div className="rounded-2xl border border-white/10 bg-[#182229] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 text-xs font-bold text-gray-200">
                        <ScanLine className="h-4 w-4 text-emerald-400" />
                        <span>{isZh ? "线上深度沙盒安全扫描" : "Online Cloud Sandbox Scanner"}</span>
                      </div>
                      {hasScanned && (
                        <span className="rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300 border border-rose-500/30">
                          {data?.scan_engine_result?.scan_ratio || "59/70 引擎报毒"}
                        </span>
                      )}
                    </div>

                    {!hasScanned && !isScanning ? (
                      /* Not Scanned Yet CTA */
                      <div className="rounded-xl border border-dashed border-white/20 bg-black/30 p-5 text-center space-y-2.5">
                        <FileCode2 className="h-8 w-8 text-emerald-400/80 mx-auto" />
                        <div className="text-xs font-bold text-gray-200">
                          {isZh ? "尚未执行深度代码解包与云端查杀" : "Deep Code Decompilation Pending"}
                        </div>
                        <p className="text-[11px] text-gray-400 max-w-md mx-auto">
                          {isZh
                            ? "点击启动沙盒，系统将自动解包 AndroidManifest、反编译 DEX 逻辑，并比对 70 家反病毒引擎威胁情报库。"
                            : "Launch cloud sandbox to decompile AndroidManifest, parse DEX routines, and query 70 multi-engine threat databases."}
                        </p>
                        <button
                          type="button"
                          onClick={handleRunScan}
                          className="inline-flex items-center space-x-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 px-5 py-2 text-xs font-bold text-black shadow-lg hover:brightness-110 active:scale-95 transition cursor-pointer"
                        >
                          <Radio className="h-4 w-4 text-black animate-pulse" />
                          <span>{isZh ? "运行线上深度沙盒安全扫描" : "Run Deep Sandbox Scan"}</span>
                        </button>
                      </div>
                    ) : isScanning ? (
                      /* Scanning Progress Animation */
                      <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-6 text-center space-y-3">
                        <Loader2 className="h-8 w-8 animate-spin text-emerald-400 mx-auto" />
                        <div className="text-xs font-bold text-emerald-200">
                          {scanStepIndex === 0 && (isZh ? "正在解包归档与反汇编字节码..." : "Decompressing archive & disassembling...")}
                          {scanStepIndex === 1 && (isZh ? "正在提取 AndroidManifest 权限与广播声明..." : "Extracting AndroidManifest permissions...")}
                          {scanStepIndex === 2 && (isZh ? "正在匹配 70 家云端杀毒引擎特征码..." : "Matching 70 AV engine signatures...")}
                          {scanStepIndex === 3 && (isZh ? "扫描完成！正在生成取证报告..." : "Finalizing forensic report...")}
                        </div>
                        <div className="w-48 h-1.5 bg-black/40 rounded-full mx-auto overflow-hidden">
                          <div
                            className="h-full bg-emerald-400 transition-all duration-300 rounded-full"
                            style={{ width: `${(scanStepIndex + 1) * 25}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      /* Decompiled Results Revealed */
                      <div className="space-y-3 animate-in zoom-in-95">
                        {/* Multi-Engine Discrepancy Alert */}
                        {data?.scan_engine_result?.has_heuristic_discrepancy && (
                          <div className="rounded-xl bg-amber-950/30 border border-amber-500/30 p-2.5 text-[11px] text-amber-200 leading-relaxed">
                            {isZh
                              ? data.scan_engine_result.discrepancy_note_zh
                              : data.scan_engine_result.discrepancy_note_en}
                          </div>
                        )}

                        {/* Decompiled Dangerous Permissions */}
                        <div className="rounded-xl bg-black/40 p-3 border border-white/5 space-y-2">
                          <span className="text-[11px] text-gray-300 font-bold block">
                            {isZh ? "反编译提取的敏感系统权限:" : "Decompiled System Permissions:"}
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {data?.scan_engine_result?.decompiled_permissions?.map((perm, idx) => (
                              <span
                                key={idx}
                                className="rounded-md bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 font-mono text-[10px] text-rose-300"
                              >
                                {perm}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Network C2 Callbacks */}
                        {data?.scan_engine_result?.decompiled_network_c2 &&
                          data.scan_engine_result.decompiled_network_c2.length > 0 && (
                            <div className="rounded-xl bg-black/40 p-2.5 border border-white/5 space-y-1">
                              <span className="text-[10px] text-gray-400 font-mono block">
                                {isZh ? "外联 C2 服务器回传地址:" : "Extracted C2 Server:"}
                              </span>
                              <div className="font-mono text-[11px] text-rose-300 break-all">
                                {data.scan_engine_result.decompiled_network_c2.join(", ")}
                              </div>
                            </div>
                          )}

                        {/* Behavior Summary */}
                        <p className="text-[11px] text-gray-300 leading-relaxed bg-[#141e26] p-2.5 rounded-xl border border-white/5">
                          {isZh
                            ? data?.scan_engine_result?.behavior_summary_zh
                            : data?.scan_engine_result?.behavior_summary_en}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* --- SECTION 3: SIMULATED WEB & SCAM FORUM SEARCH --- */}
                  <div className="rounded-2xl border border-white/10 bg-[#182229] p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-2 text-xs font-bold text-gray-200">
                        <Globe className="h-4 w-4 text-cyan-400" />
                        <span>{isZh ? "全网情报与社群反诈检索" : "Threat Intelligence Search"}</span>
                      </div>
                      <span className="text-[10px] text-gray-400">
                        {isZh ? "实时验证常见骗术" : "Cross-verify Modus Operandi"}
                      </span>
                    </div>

                    {/* Search Bar */}
                    <div className="relative">
                      <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-gray-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder={isZh ? "输入包名、文件名或诈骗关键词搜索..." : "Search package name or scam keywords..."}
                        className="w-full rounded-xl bg-black/40 pl-8 pr-3 py-1.5 text-xs text-white placeholder-gray-500 border border-white/10 focus:outline-none focus:border-cyan-400"
                      />
                      {searchQuery && (
                        <button
                          onClick={() => setSearchQuery("")}
                          className="absolute right-2.5 top-2 text-gray-400 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Recommended Search Query Chips */}
                    {data?.recommended_search_queries && (
                      <div className="flex items-center space-x-1.5 overflow-x-auto no-scrollbar pb-0.5">
                        <span className="text-[10px] text-gray-400 shrink-0 font-mono">
                          {isZh ? "推荐检索:" : "Suggested:"}
                        </span>
                        {data.recommended_search_queries.map((q, idx) => (
                          <button
                            key={idx}
                            onClick={() => setSearchQuery((prev) => (prev === q ? "" : q))}
                            className={`rounded-full px-2.5 py-0.5 text-[10px] shrink-0 transition border cursor-pointer inline-flex items-center space-x-1 ${
                              searchQuery === q
                                ? "bg-cyan-500/20 text-cyan-300 border-cyan-500/40 shadow-sm shadow-cyan-500/20 font-medium"
                                : "bg-white/5 text-gray-300 border-white/10 hover:border-cyan-400/40 hover:text-white"
                            }`}
                          >
                            <Search className="h-2.5 w-2.5 text-cyan-400" />
                            <span>{q}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {/* Search Results Cards */}
                    <div className="space-y-2 pt-1">
                      {filteredSearchItems.length > 0 ? (
                        filteredSearchItems.map((item, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-white/10 bg-black/30 p-3 space-y-1 hover:border-cyan-500/30 transition"
                          >
                            <div className="flex items-center justify-between text-[11px]">
                              <span className="font-bold text-cyan-300 truncate max-w-[70%]">
                                {item.source}
                              </span>
                              <span className="text-[10px] text-gray-500 font-mono">{item.date}</span>
                            </div>
                            <h5 className="text-xs font-bold text-gray-100 leading-snug">
                              {item.title}
                            </h5>
                            <p className="text-[11px] text-gray-400 leading-relaxed">
                              {item.snippet}
                            </p>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-xl border border-dashed border-white/10 bg-black/20 p-6 text-center space-y-2">
                          <p className="text-xs text-gray-400">
                            {isZh ? "未找到相关搜索结果，请尝试清除搜索词" : "No results match query."}
                          </p>
                          <button
                            type="button"
                            onClick={() => setSearchQuery("")}
                            className="inline-flex items-center space-x-1.5 rounded-lg bg-cyan-500/20 px-3 py-1 text-xs font-semibold text-cyan-300 border border-cyan-500/30 hover:bg-cyan-500/30 transition cursor-pointer"
                          >
                            <span>{isZh ? "清空搜索词，查看全部大马情报" : "Clear search query"}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Proceed to Triage CTA */}
                  <div className="rounded-2xl border border-[#25D366]/30 bg-[#25D366]/10 p-4 flex items-center justify-between">
                    <div className="text-xs text-emerald-200 font-medium">
                      {isZh
                        ? "你已查验表面线索、完成线上扫描并核实全网情报！"
                        : "You've reviewed surface facts, run deep scan, and cross-verified threat intel!"}
                    </div>
                    <button
                      onClick={() => setActiveTab("triage")}
                      className="flex items-center space-x-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-bold text-black hover:bg-[#128C7E] transition shadow active:scale-95 shrink-0"
                    >
                      <span>{isZh ? "前往自主安全研判" : "Proceed to Triage"}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: User Forensic Triage (Interactive Assessment) */}
              {activeTab === "triage" && (
                <div className="space-y-4 animate-in fade-in">
                  {!triageResult ? (
                    <>
                      {/* Step 1: Safety Verdict Selection */}
                      <div className="rounded-2xl border border-white/10 bg-[#182229] p-4 space-y-3">
                        <div className="flex items-center space-x-2 text-xs font-bold text-gray-200">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 text-[11px]">
                            1
                          </span>
                          <span>{isZh ? "第一步：请判定该目标的安全性质" : "Step 1: Determine the Security Verdict"}</span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                          {/* Safe */}
                          <button
                            type="button"
                            onClick={() => setUserVerdict("safe")}
                            className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition ${
                              userVerdict === "safe"
                                ? "border-emerald-500 bg-emerald-950/40 text-emerald-200 ring-2 ring-emerald-500/30"
                                : "border-white/10 bg-black/20 text-gray-400 hover:border-white/20 hover:text-gray-200"
                            }`}
                          >
                            <ShieldCheck className="h-6 w-6 text-emerald-400 mb-1.5" />
                            <span className="text-xs font-bold">{isZh ? "安全无害" : "Safe / Benign"}</span>
                            <span className="text-[10px] text-gray-400 mt-1">
                              {isZh ? "正常合法文件，可正常打开" : "Legitimate normal file"}
                            </span>
                          </button>

                          {/* Suspicious */}
                          <button
                            type="button"
                            onClick={() => setUserVerdict("suspicious")}
                            className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition ${
                              userVerdict === "suspicious"
                                ? "border-amber-500 bg-amber-950/40 text-amber-200 ring-2 ring-amber-500/30"
                                : "border-white/10 bg-black/20 text-gray-400 hover:border-white/20 hover:text-gray-200"
                            }`}
                          >
                            <HelpCircle className="h-6 w-6 text-amber-400 mb-1.5" />
                            <span className="text-xs font-bold">{isZh ? "存疑需核实" : "Suspicious"}</span>
                            <span className="text-[10px] text-gray-400 mt-1">
                              {isZh ? "存在异常疑点，切勿盲目授权" : "Unverified anomalies"}
                            </span>
                          </button>

                          {/* Malicious */}
                          <button
                            type="button"
                            onClick={() => setUserVerdict("malicious")}
                            className={`flex flex-col items-center justify-center p-3 rounded-xl border text-center transition ${
                              userVerdict === "malicious"
                                ? "border-rose-500 bg-rose-950/40 text-rose-200 ring-2 ring-rose-500/30"
                                : "border-white/10 bg-black/20 text-gray-400 hover:border-white/20 hover:text-gray-200"
                            }`}
                          >
                            <AlertTriangle className="h-6 w-6 text-rose-400 mb-1.5" />
                            <span className="text-xs font-bold">{isZh ? "恶意木马/钓鱼" : "Malicious Weapon"}</span>
                            <span className="text-[10px] text-gray-400 mt-1">
                              {isZh ? "窃取密码验证码，立即阻断" : "Steals TAC/creds, halt now"}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Step 2: Red Flags Checklist */}
                      <div className="rounded-2xl border border-white/10 bg-[#182229] p-4 space-y-3">
                        <div className="flex items-center justify-between text-xs font-bold text-gray-200">
                          <div className="flex items-center space-x-2">
                            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-500/20 text-amber-400 text-[11px]">
                              2
                            </span>
                            <span>{isZh ? "第二步：勾选你在排查中发现的风险特征" : "Step 2: Check All Red Flags You Identified"}</span>
                          </div>
                          <span className="text-[11px] text-gray-400 font-normal">
                            {isZh ? `已选中 ${selectedFlags.length} 项` : `${selectedFlags.length} selected`}
                          </span>
                        </div>

                        <div className="space-y-2 pt-1">
                          {data?.candidate_red_flags?.map((flag) => {
                            const isChecked = selectedFlags.includes(flag.id);
                            return (
                              <div
                                key={flag.id}
                                onClick={() => toggleFlag(flag.id)}
                                className={`flex items-start space-x-3 rounded-xl border p-3 cursor-pointer transition ${
                                  isChecked
                                    ? "border-amber-500/50 bg-amber-950/20 text-amber-100"
                                    : "border-white/10 bg-black/20 text-gray-300 hover:border-white/20 hover:bg-white/5"
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => {}}
                                  className="mt-1 h-4 w-4 rounded border-gray-600 text-amber-500 focus:ring-amber-400 shrink-0 cursor-pointer"
                                />
                                <div className="text-xs space-y-0.5">
                                  <div className="font-semibold leading-relaxed">
                                    {isZh ? flag.label_zh : flag.label_en}
                                  </div>
                                  <div className="text-[11px] text-gray-400">
                                    {isZh ? flag.explanation_zh : flag.explanation_en}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Submit CTA */}
                      <div className="flex justify-end pt-1">
                        <button
                          type="button"
                          disabled={!userVerdict || isSubmittingTriage}
                          onClick={handleEvaluateVerdict}
                          className="flex items-center space-x-2 rounded-xl bg-gradient-to-r from-red-500 to-amber-500 px-6 py-2.5 text-xs font-bold text-white shadow-lg transition hover:brightness-110 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          {isSubmittingTriage ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>{isZh ? "系统正在核验研判结果..." : "Evaluating forensic triage..."}</span>
                            </>
                          ) : (
                            <>
                              <Sparkles className="h-4 w-4" />
                              <span>{isZh ? "提交安全研判报告" : "Submit Forensic Verdict"}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </>
                  ) : (
                    /* Step 3: Triage Results & Sync to Call */
                    <div className="space-y-4 animate-in zoom-in-95">
                      {/* Evaluation Score Card */}
                      <div
                        className={`rounded-2xl border p-5 ${
                          triageResult.is_accurate
                            ? "border-emerald-500/50 bg-emerald-950/30"
                            : "border-rose-500/50 bg-rose-950/30"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-2.5">
                            {triageResult.is_accurate ? (
                              <CheckCircle2 className="h-7 w-7 text-emerald-400 shrink-0" />
                            ) : (
                              <XCircle className="h-7 w-7 text-rose-400 shrink-0" />
                            )}
                            <div>
                              <h4 className="text-base font-extrabold text-white">
                                {triageResult.feedback_title}
                              </h4>
                              <p className="text-xs text-gray-300 font-medium">
                                {triageResult.official_verdict}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-sm font-extrabold text-amber-300 border border-white/10">
                              {isZh ? "研判吻合度" : "Accuracy"}: {triageResult.accuracy_score}%
                            </span>
                          </div>
                        </div>

                        <p className="mt-3 text-xs leading-relaxed text-gray-200 border-t border-white/10 pt-3">
                          {triageResult.feedback_details}
                        </p>

                        {/* Breakdown of matched and missed */}
                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                          <div className="rounded-xl bg-black/40 p-2.5 border border-emerald-500/20">
                            <span className="text-[11px] text-emerald-300 font-bold flex items-center mb-1">
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                              {isZh ? `精准识别的核心风险 (${triageResult.matched_threats.length})` : `Correctly Identified Threats (${triageResult.matched_threats.length})`}
                            </span>
                            <span className="text-[11px] text-gray-300 font-mono">
                              {triageResult.matched_threats.length > 0
                                ? triageResult.matched_threats.join(", ")
                                : isZh ? "无" : "None"}
                            </span>
                          </div>

                          <div className="rounded-xl bg-black/40 p-2.5 border border-rose-500/20">
                            <span className="text-[11px] text-rose-300 font-bold flex items-center mb-1">
                              <AlertCircle className="h-3.5 w-3.5 mr-1" />
                              {isZh ? `遗漏的隐蔽威胁 (${triageResult.missed_threats.length})` : `Missed Concealed Vectors (${triageResult.missed_threats.length})`}
                            </span>
                            <span className="text-[11px] text-gray-300 font-mono">
                              {triageResult.missed_threats.length > 0
                                ? triageResult.missed_threats.join(", ")
                                : isZh ? "全部命中" : "All Captured"}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Generated Call Advice Box */}
                      <div className="rounded-2xl border border-cyan-500/40 bg-cyan-950/20 p-4 space-y-2">
                        <div className="flex items-center space-x-2 text-xs font-bold text-cyan-300">
                          <Send className="h-4 w-4" />
                          <span>{isZh ? "已生成通话战术建议" : "Generated Crisis Guidance"}</span>
                        </div>
                        <div className="rounded-xl bg-black/50 p-3 font-medium text-xs leading-relaxed text-cyan-100 border border-cyan-500/20">
                          "{triageResult.suggested_call_advice}"
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center justify-between pt-2">
                        <button
                          type="button"
                          onClick={() => setTriageResult(null)}
                          className="rounded-xl border border-white/10 px-4 py-2 text-xs text-gray-300 hover:bg-white/10 transition"
                        >
                          {isZh ? "重新研判" : "Re-evaluate"}
                        </button>

                        <button
                          type="button"
                          onClick={handleSyncToCall}
                          className="flex items-center space-x-2 rounded-xl bg-[#25D366] px-5 py-2.5 text-xs font-bold text-black shadow-lg hover:bg-[#128C7E] transition active:scale-95"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>{isZh ? "将排查结果同步至通话并指导 Mum" : "Sync Advice to Call & Advise Mum"}</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: Actionable Remedies */}
              {activeTab === "remedies" && (
                <div className="space-y-3 animate-in fade-in">
                  <div className="rounded-xl bg-emerald-950/20 border border-emerald-500/30 p-3">
                    <p className="text-xs text-emerald-300 font-medium">
                      {isZh
                        ? "马来西亚国家诈骗应对中心 (NSRC 997) 与警方商业罪案调查局 (PDRM CCID) 官方防范与阻断指南："
                        : "Official containment protocol recommended by Malaysian National Scam Response Centre (NSRC) and Bank Negara Malaysia:"}
                    </p>
                  </div>

                  <div className="space-y-2">
                    {data?.actionable_remedies?.map((remedy, idx) => (
                      <div
                        key={idx}
                        className="flex items-start space-x-3 rounded-xl border border-white/10 bg-[#182229] p-3 transition hover:border-[#25D366]/40"
                      >
                        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#25D366]/20 text-[#25D366] shrink-0 font-bold text-xs">
                          {idx + 1}
                        </div>
                        <div className="text-xs text-gray-200 leading-relaxed font-medium">
                          {remedy}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-white/10 bg-[#182229] px-6 py-3.5">
          <div className="flex items-center space-x-1.5 text-[11px] text-gray-400">
            <ExternalLink className="h-3.5 w-3.5" />
            <span>{isZh ? "大马官方投诉渠道: aduan.mcmc.gov.my / NSRC 997" : "MCMC Scam Registry: aduan.mcmc.gov.my"}</span>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-semibold text-gray-300 transition hover:bg-white/10 hover:text-white"
          >
            {isZh ? "返回通话" : "Return to Call"}
          </button>
        </div>
      </div>
    </div>
  );
};
