import React from "react";
import {
  X,
  Settings,
  Server,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Sparkles,
  Radio,
  Play,
  Zap,
  Cpu,
  ShieldCheck,
  Lock,
} from "lucide-react";
import {
  checkBackendHealth,
  testLLMConnection,
  fetchPrivacyDemo,
  maskPrivacyText,
  type BackendHealthResponse,
  type LLMTestResponse,
  type PrivacyMaskResponse,
} from "../../services/api";
import { audioManager } from "../../utils/audioEffects";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// The backend reports each PII type once, so the count is a number of types.
const maskTypeCountLabel = (n: number): string =>
  n === 1 ? "1 type masked" : `${n} types masked`;

const maskedByLabel = (r: PrivacyMaskResponse): string => {
  if (r.masked_by === "gateway") {
    return "Masked by: DLP gateway";
  }
  if (r.masked_by === "regex") {
    return r.gateway_url
      ? "Masked by: built-in regex (gateway unavailable)"
      : "Masked by: built-in regex (gateway not set)";
  }
  // Older backend without masked_by: keep the original gateway_url logic.
  return r.gateway_url
    ? "Masked by: DLP gateway"
    : "Masked by: built-in regex (gateway not set)";
};

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [backendStatus, setBackendStatus] = React.useState<BackendHealthResponse | null>(null);
  const [testingLLM, setTestingLLM] = React.useState(false);
  const [llmTestResult, setLlmTestResult] = React.useState<LLMTestResponse | null>(null);

  // ElevenLabs Voice Engine State
  const [elevenLabsKey, setElevenLabsKey] = React.useState("");
  const [elevenLabsVoiceId, setElevenLabsVoiceId] = React.useState("EXAVITQu4vr4xnSDxMaL");
  const [enginePreference, setEnginePreference] = React.useState<"webspeech" | "elevenlabs">("webspeech");
  const [savedVoiceSuccess, setSavedVoiceSuccess] = React.useState(false);
  const [isTestingAudio, setIsTestingAudio] = React.useState(false);

  // Privacy & DLP Masking Demo State
  const [privacyInputText, setPrivacyInputText] = React.useState(
    "Hi Mum, my IC is 850102-14-5566 and phone is 012-3456789. Please pay the fine of RM 300 to Maybank account 114012345678 or email confirmation to officer@pdrm-saman.my"
  );
  // Set only by a Simulate run; null means no run yet, so the After box stays hidden.
  const [maskResponse, setMaskResponse] = React.useState<PrivacyMaskResponse | null>(null);
  const [isMasking, setIsMasking] = React.useState(false);

  React.useEffect(() => {
    if (isOpen) {
      // Clear legacy browser overrides to ensure backend/.env is 100% single source of truth
      localStorage.removeItem("mum_called_api_key");
      localStorage.removeItem("mum_called_provider");
      localStorage.removeItem("mum_called_model");
      localStorage.removeItem("mum_called_base_url");

      setEnginePreference(audioManager.getEnginePreference());

      // Fetch live backend health and hot-reloaded AI status
      checkBackendHealth().then((res) => {
        if (res && res.status === "healthy") {
          setBackendStatus(res);
        } else {
          setBackendStatus(null);
        }
      });

      const storedElevenKey = localStorage.getItem("elevenlabs_api_key") || "";
      const storedVoiceId = localStorage.getItem("elevenlabs_voice_id") || "EXAVITQu4vr4xnSDxMaL";
      setElevenLabsKey(storedElevenKey);
      setElevenLabsVoiceId(storedVoiceId);
    }
  }, [isOpen]);

  const handleTestLLM = async () => {
    setTestingLLM(true);
    setLlmTestResult(null);
    const res = await testLLMConnection();
    setLlmTestResult(res);
    setTestingLLM(false);
  };

  const handleLoadDemoSample = async () => {
    setMaskResponse(null);
    try {
      const demo = await fetchPrivacyDemo();
      setPrivacyInputText(demo.original_text);
    } catch {
      setPrivacyInputText(
        "Hi Mum, my IC is 850102-14-5566 and phone is 012-3456789. Please pay the fine of RM 300 to Maybank account 114012345678 or email confirmation to officer@pdrm-saman.my"
      );
    }
  };

  const handleRunMasking = async () => {
    if (!privacyInputText.trim()) return;
    setIsMasking(true);
    try {
      const res = await maskPrivacyText(privacyInputText);
      setMaskResponse(res);
    } catch (e) {
      console.error("Masking failed", e);
      setMaskResponse(null);
    } finally {
      setIsMasking(false);
    }
  };

  // Count each entity type the backend reported (keys upper-cased for display).
  const maskChips = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const entity of maskResponse?.entities_detected ?? []) {
      const key = entity.toUpperCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries());
  }, [maskResponse]);

  const handleSaveElevenLabs = () => {
    if (elevenLabsKey.trim()) {
      localStorage.setItem("elevenlabs_api_key", elevenLabsKey.trim());
    } else {
      localStorage.removeItem("elevenlabs_api_key");
    }
    if (elevenLabsVoiceId.trim()) {
      localStorage.setItem("elevenlabs_voice_id", elevenLabsVoiceId.trim());
    }
    setSavedVoiceSuccess(true);
    setTimeout(() => setSavedVoiceSuccess(false), 2000);
  };

  const handleTestVoice = () => {
    if (isTestingAudio) {
      audioManager.stopSpeaking();
      setIsTestingAudio(false);
      return;
    }

    setIsTestingAudio(true);
    const testPhrase =
      "Hello? Ah boy ah! Mum received an urgent message with a file claiming my license is suspended, what should I do?!";

    audioManager.speak(
      testPhrase,
      { emotionalState: "PANIC_ANXIOUS" },
      () => setIsTestingAudio(true),
      () => setIsTestingAudio(false)
    );
  };

  if (!isOpen) return null;

  const activeProvider = backendStatus?.llm?.provider || "gemini";
  const callModel = backendStatus?.llm?.call_model || backendStatus?.llm?.model || "gemini-3.5-flash-lite";
  const authoringModel = backendStatus?.llm?.authoring_model || "gemini-3.5-flash";
  const activeBaseUrl = backendStatus?.llm?.base_url;
  const hasValidKey = backendStatus?.llm?.has_key;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in select-none">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-[#1f2c34] text-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2a3942] px-6 py-4 bg-[#202c33]">
          <div className="flex items-center space-x-2.5">
            <Settings className="h-5 w-5 text-[#25D366]" />
            <h2 className="text-base font-semibold">Simulator Settings & AI Brain</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-6 space-y-5">
          {/* Active AI Brain & Model Status Panel (.env Single Source of Truth) */}
          <div className="rounded-xl border border-white/10 bg-[#111b21] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Cpu className="h-4 w-4 text-[#25D366]" />
                <span className="text-xs font-semibold text-gray-200">
                  Active AI Brain Engine (.env Configured)
                </span>
              </div>
              <span className="inline-flex items-center space-x-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400 border border-emerald-500/20">
                <Zap className="h-3 w-3 animate-pulse" />
                <span>Hot-Reload Active</span>
              </span>
            </div>

            {/* Model Card */}
            <div className="rounded-lg bg-[#1c272e] border border-white/5 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] text-gray-400 uppercase tracking-wider font-medium">Provider</span>
                <span className="text-xs font-bold text-emerald-400 uppercase tracking-wide">
                  {activeProvider === "gemini"
                    ? "Google Gemini API"
                    : "OpenAI-Compatible Gateway"}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-gray-300 font-medium flex items-center space-x-1">
                    <span className="text-emerald-400 font-bold">⚡</span>
                    <span>Live Call Model</span>
                  </span>
                  <span className="text-[10px] text-gray-400 block">Low latency for conversational phone turn</span>
                </div>
                <span className="text-xs font-mono font-semibold text-emerald-300 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
                  {callModel}
                </span>
              </div>

              <div className="flex items-center justify-between pt-1 border-t border-white/5">
                <div>
                  <span className="text-[11px] text-gray-300 font-medium flex items-center space-x-1">
                    <span className="text-sky-400 font-bold">🧠</span>
                    <span>Authoring Model</span>
                  </span>
                  <span className="text-[10px] text-gray-400 block">3.x Flash smart reasoning for scam scenarios</span>
                </div>
                <span className="text-xs font-mono font-semibold text-sky-300 bg-sky-500/10 border border-sky-500/20 px-2 py-0.5 rounded">
                  {authoringModel}
                </span>
              </div>

              {activeBaseUrl && (
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-gray-400 uppercase tracking-wider font-medium">Gateway Endpoint</span>
                  <span className="text-[10px] font-mono text-gray-300 truncate max-w-[220px]" title={activeBaseUrl}>
                    {activeBaseUrl}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between pt-1 border-t border-white/5">
                <span className="text-[11px] text-gray-400 uppercase tracking-wider font-medium">API Key Status</span>
                {hasValidKey ? (
                  <span className="inline-flex items-center space-x-1 text-[11px] text-emerald-400 font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Loaded from backend/.env</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 text-[11px] text-amber-400 font-medium">
                    <AlertCircle className="h-3.5 w-3.5" />
                    <span>Key Missing in backend/.env</span>
                  </span>
                )}
              </div>
            </div>

            {/* Test Connection Button & Result */}
            <div className="pt-0.5">
              <button
                type="button"
                onClick={handleTestLLM}
                disabled={testingLLM}
                className="w-full py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-gray-200 hover:text-white flex items-center justify-center space-x-2 transition cursor-pointer disabled:opacity-50"
              >
                <Zap className={`h-3.5 w-3.5 text-[#25D366] ${testingLLM ? "animate-spin" : ""}`} />
                <span>{testingLLM ? "Pinging Model Gateway..." : "Test Active API Connection"}</span>
              </button>

              {llmTestResult && (
                <div
                  className={`mt-2 p-2.5 rounded-lg border text-xs leading-relaxed animate-in fade-in ${
                    llmTestResult.success
                      ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                      : "bg-amber-500/10 border-amber-500/30 text-amber-200"
                  }`}
                >
                  <div className="flex items-center space-x-1.5 font-semibold">
                    {llmTestResult.success ? (
                      <>
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        <span>Connected to Live Model ({llmTestResult.latency_ms}ms)</span>
                      </>
                    ) : (
                      <>
                        <AlertCircle className="h-4 w-4 text-amber-400 shrink-0" />
                        <span>API Unavailable • Heuristic Mock Fallback Active</span>
                      </>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] opacity-90 break-all font-mono">
                    {llmTestResult.success
                      ? `Model response: "${llmTestResult.reply}"`
                      : `${llmTestResult.error}`}
                  </p>
                </div>
              )}
            </div>

            {/* Hot-Reload Explanatory Pill */}
            <div className="flex items-start space-x-2 rounded-lg bg-[#25D366]/10 border border-[#25D366]/20 p-2.5 text-[11px] text-gray-300 leading-relaxed">
              <Zap className="h-4 w-4 text-[#25D366] shrink-0 mt-0.5" />
              <div>
                <strong className="text-white">Seamless Hot-Reloading:</strong> Edit <code>backend/.env</code> anytime to change models or providers (e.g. <code>GEMINI_MODEL=gemini-3.5-flash-lite</code> or <code>LLM_PROVIDER=openai</code>). Changes take effect instantly upon file save — no server restart required!
              </div>
            </div>
          </div>

          {/* Privacy & DLP Gateway Masking Demo (Ticket 17) */}
          <div className="rounded-xl border border-emerald-500/30 bg-[#111b21] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <ShieldCheck className="h-4 w-4 text-[#25D366]" />
                <span className="text-xs font-semibold text-gray-200">
                  Privacy Protection & DLP Gateway Masking
                </span>
              </div>
              <span className="inline-flex items-center space-x-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400 border border-emerald-500/20">
                <Lock className="h-3 w-3" />
                <span>Malaysian PII Redaction Active</span>
              </span>
            </div>

            <p className="text-[11px] text-gray-400 leading-relaxed">
              All text sent to cloud LLM passes through the DLP gateway / built-in regex masker first.
              Malaysian IC (NRIC), phone numbers, bank accounts, and emails are permanently masked before the cloud AI receives the text.
            </p>

            {/* Before / After Demo Box */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
                  Interactive Masking Demo
                </label>
                <button
                  type="button"
                  onClick={handleLoadDemoSample}
                  className="text-[10px] text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
                >
                  Load Malaysian Scam Evidence Sample
                </button>
              </div>

              {/* Raw Input */}
              <div className="space-y-1">
                <span className="text-[10px] text-gray-400 font-mono">Before (Raw helper input containing PII):</span>
                <textarea
                  value={privacyInputText}
                  onChange={(e) => setPrivacyInputText(e.target.value)}
                  rows={2}
                  placeholder="Type or paste text with phone (012-3456789), IC (850102-14-5566), account (114012345678), email..."
                  className="w-full rounded-lg border border-white/10 bg-[#202c33] p-2 text-xs text-white placeholder-gray-500 outline-none focus:border-[#25D366] font-mono resize-none"
                />
              </div>

              {/* Action Button */}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleRunMasking}
                  disabled={isMasking || !privacyInputText.trim()}
                  className="py-1 px-3 rounded-lg bg-[#25D366] hover:bg-[#20bd5a] text-xs font-semibold text-black transition cursor-pointer disabled:opacity-50"
                >
                  {isMasking ? "Masking..." : "Simulate DLP Masking"}
                </button>
              </div>

              {/* Masked Output: only after a Simulate run */}
              {maskResponse && (
                <div className="space-y-1 pt-1 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-emerald-400 font-mono font-semibold">
                      After (What the Cloud AI receives):
                    </span>
                    <span className="text-[10px] text-gray-400 font-medium">
                      {maskTypeCountLabel(maskResponse.entities_detected.length)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-emerald-500/30 bg-emerald-950/20 text-xs text-emerald-200 font-mono leading-relaxed break-words">
                    {maskResponse.masked_text}
                  </div>
                  {maskChips.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {maskChips.map(([type, count]) => (
                        <span
                          key={type}
                          className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono text-emerald-300"
                        >
                          {type} {count}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-[10px] text-gray-400 font-mono pt-1">
                    {maskedByLabel(maskResponse)}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Voice Speech Engine (ElevenLabs & Web Speech) */}
          <div className="rounded-xl border border-white/10 bg-[#111b21] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Volume2 className="h-4 w-4 text-[#25D366]" />
                <span className="text-xs font-semibold text-gray-200">
                  Speech Engine Mode (TTS)
                </span>
              </div>
              {enginePreference === "elevenlabs" && (elevenLabsKey.trim() || backendStatus?.has_elevenlabs_key) ? (
                <span className="inline-flex items-center space-x-1 rounded-full bg-purple-500/10 px-2 py-0.5 text-[10px] font-medium text-purple-400 border border-purple-500/20">
                  <Sparkles className="h-3 w-3" />
                  <span>ElevenLabs Active</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400 border border-emerald-500/20">
                  <Radio className="h-3 w-3" />
                  <span>Web Speech (Free Browser TTS)</span>
                </span>
              )}
            </div>

            <p className="text-[11px] text-gray-400 leading-relaxed">
              {enginePreference === "elevenlabs" && (elevenLabsKey.trim() || backendStatus?.has_elevenlabs_key) ? (
                <span className="text-purple-300">
                  ElevenLabs Multilingual neural voice is active. Mum features lifelike breath pauses and anxious tremor inflections.
                </span>
              ) : (
                <span className="text-emerald-300">
                  Using built-in Web Speech API. Completely free with zero quota consumption and instant latency.
                </span>
              )}
            </p>

            {/* Preferred Speech Engine Toggle */}
            <div className="pt-1">
              <label className="text-[10px] font-medium uppercase tracking-wider text-gray-400 block mb-1.5">
                Active Engine Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    audioManager.setEnginePreference("webspeech");
                    setEnginePreference("webspeech");
                  }}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    enginePreference === "webspeech"
                      ? "border-[#25D366] bg-[#25D366]/10 text-white font-bold"
                      : "border-white/10 bg-[#202c33] text-gray-400 hover:text-white"
                  }`}
                >
                  <div className="flex items-center space-x-1.5 text-xs">
                    <Radio className="h-3.5 w-3.5 text-[#25D366]" />
                    <span>Web Speech</span>
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1 font-normal">
                    Free, instant voice synthesis
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    audioManager.setEnginePreference("elevenlabs");
                    setEnginePreference("elevenlabs");
                  }}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    enginePreference === "elevenlabs"
                      ? "border-purple-400 bg-purple-500/15 text-white font-bold"
                      : "border-white/10 bg-[#202c33] text-gray-400 hover:text-white"
                  }`}
                >
                  <div className="flex items-center space-x-1.5 text-xs">
                    <Sparkles className="h-3.5 w-3.5 text-purple-400" />
                    <span>ElevenLabs</span>
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1 font-normal">
                    Cinema-grade neural voice
                  </p>
                </button>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <label className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
                  ElevenLabs API Key (xi-...)
                </label>
                <div className="flex space-x-2 mt-1">
                  <input
                    type="password"
                    value={elevenLabsKey}
                    onChange={(e) => setElevenLabsKey(e.target.value)}
                    placeholder="Leave blank to use backend/.env key"
                    className="flex-1 rounded-lg border border-white/10 bg-[#202c33] px-3 py-1.5 text-xs text-white placeholder-gray-500 outline-none focus:border-[#25D366]"
                  />
                  <button
                    onClick={handleSaveElevenLabs}
                    className="rounded-lg bg-[#25D366] px-3 py-1.5 text-xs font-medium text-black hover:bg-[#20bd5a] transition shrink-0 cursor-pointer"
                  >
                    Save
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-medium uppercase tracking-wider text-gray-400">
                    Voice ID
                  </label>
                  <span className="text-[10px] text-emerald-400 font-mono">
                    Default: Bella
                  </span>
                </div>
                <input
                  type="text"
                  value={elevenLabsVoiceId}
                  onChange={(e) => setElevenLabsVoiceId(e.target.value)}
                  placeholder="EXAVITQu4vr4xnSDxMaL"
                  className="w-full rounded-lg border border-white/10 bg-[#202c33] px-3 py-1.5 text-xs text-white placeholder-gray-500 outline-none focus:border-[#25D366] font-mono"
                />

                {/* Quick voice preset chips */}
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <button
                    type="button"
                    onClick={() => setElevenLabsVoiceId("EXAVITQu4vr4xnSDxMaL")}
                    className={`text-[10px] px-2 py-0.5 rounded border transition cursor-pointer ${
                      elevenLabsVoiceId === "EXAVITQu4vr4xnSDxMaL"
                        ? "border-[#25D366] bg-[#25D366]/20 text-[#25D366]"
                        : "border-white/10 bg-white/5 text-gray-300 hover:text-white"
                    }`}
                  >
                    ★ Bella • Mother Tone
                  </button>
                  <button
                    type="button"
                    onClick={() => setElevenLabsVoiceId("XrExE9yKIg1WjnnlVkGX")}
                    className={`text-[10px] px-2 py-0.5 rounded border transition cursor-pointer ${
                      elevenLabsVoiceId === "XrExE9yKIg1WjnnlVkGX"
                        ? "border-[#25D366] bg-[#25D366]/20 text-[#25D366]"
                        : "border-white/10 bg-white/5 text-gray-300 hover:text-white"
                    }`}
                  >
                    Matilda • Panicked & Urgent
                  </button>
                  <button
                    type="button"
                    onClick={() => setElevenLabsVoiceId("cgSgspJ2msm6clMCkdW9")}
                    className={`text-[10px] px-2 py-0.5 rounded border transition cursor-pointer ${
                      elevenLabsVoiceId === "cgSgspJ2msm6clMCkdW9"
                        ? "border-[#25D366] bg-[#25D366]/20 text-[#25D366]"
                        : "border-white/10 bg-white/5 text-gray-300 hover:text-white"
                    }`}
                  >
                    Jessica • Steady Female
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleTestVoice}
                  className={`inline-flex items-center space-x-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    isTestingAudio
                      ? "border-amber-500 bg-amber-500/20 text-amber-300 animate-pulse"
                      : "border-white/10 bg-white/5 text-gray-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Play className={`h-3.5 w-3.5 ${isTestingAudio ? "animate-spin" : ""}`} />
                  <span>{isTestingAudio ? "Playing Voice Sample..." : "🔊 Test Mum Voice Audio"}</span>
                </button>

                {savedVoiceSuccess && (
                  <p className="text-[11px] text-emerald-400 flex items-center">
                    <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                    Voice settings saved!
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Backend Connection Status */}
          <div className="rounded-xl border border-white/10 bg-[#111b21] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Server className="h-4 w-4 text-[#25D366]" />
                <span className="text-xs font-medium text-gray-200">
                  FastAPI Backend Server
                </span>
              </div>
              {backendStatus ? (
                <span className="inline-flex items-center space-x-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>Connected (Port 8000)</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-400">
                  <AlertCircle className="h-3 w-3" />
                  <span>Connecting to backend...</span>
                </span>
              )}
            </div>
            <p className="mt-2 text-[11px] text-gray-400">
              Stateless Zero-DB API active at{" "}
              <code className="text-[#25D366]">http://127.0.0.1:8000</code>.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-[#2a3942] px-6 py-3 bg-[#202c33] flex justify-end">
          <button
            onClick={onClose}
            className="rounded-lg bg-white/10 px-4 py-1.5 text-xs font-medium text-white hover:bg-white/20 transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
