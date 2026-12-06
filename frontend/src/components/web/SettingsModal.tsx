import React from "react";
import {
  X,
  Server,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Radio,
  Square,
  Volume2,
  Lock,
} from "lucide-react";
import {
  API_BASE,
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
const DEFAULT_VOICE_ID = "EXAVITQu4vr4xnSDxMaL";

// Quick voice presets shown as chips under the Voice ID field.
const VOICE_PRESETS = [
  { id: DEFAULT_VOICE_ID, name: "Bella", tone: "Mother tone" },
  { id: "XrExE9yKIg1WjnnlVkGX", name: "Matilda", tone: "Panicked, urgent" },
  { id: "cgSgspJ2msm6clMCkdW9", name: "Jessica", tone: "Steady female" },
] as const;

const maskTypeCountLabel = (n: number): string =>
  n === 1 ? "1 type masked" : `${n} types masked`;

const isRedactedApiKey = (value: string | null | undefined): boolean => {
  if (!value) return false;
  return /^\[?\s*redacted\s*\]?$/i.test(value.trim());
};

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
  const testingLLMRef = React.useRef(false);
  const isMountedRef = React.useRef(true);
  const [llmTestResult, setLlmTestResult] = React.useState<LLMTestResponse | null>(null);

  // ElevenLabs Voice Engine State
  const [elevenLabsKey, setElevenLabsKey] = React.useState("");
  const [hasStoredElevenKey, setHasStoredElevenKey] = React.useState(false);
  const [elevenLabsVoiceId, setElevenLabsVoiceId] = React.useState(DEFAULT_VOICE_ID);
  // The Voice ID last written to storage; the field may differ until Save.
  const [savedVoiceId, setSavedVoiceId] = React.useState(DEFAULT_VOICE_ID);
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
  const [maskFailed, setMaskFailed] = React.useState(false);

  React.useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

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
        if (!isMountedRef.current) return;
        if (res && res.status === "healthy") {
          setBackendStatus(res);
        } else {
          setBackendStatus(null);
        }
      });

      const rawStoredElevenKey = localStorage.getItem("elevenlabs_api_key");
      if (isRedactedApiKey(rawStoredElevenKey)) {
        localStorage.removeItem("elevenlabs_api_key");
        setHasStoredElevenKey(false);
      } else {
        setHasStoredElevenKey(Boolean(rawStoredElevenKey?.trim()));
      }
      setElevenLabsKey("");
      const storedVoiceId = localStorage.getItem("elevenlabs_voice_id") || DEFAULT_VOICE_ID;
      setElevenLabsVoiceId(storedVoiceId);
      setSavedVoiceId(storedVoiceId);
    }
  }, [isOpen]);

  const handleTestLLM = async () => {
    if (testingLLMRef.current) return;
    testingLLMRef.current = true;
    setTestingLLM(true);
    setLlmTestResult(null);
    try {
      const res = await testLLMConnection();
      if (isMountedRef.current) {
        setLlmTestResult(res);
      }
    } catch (err: any) {
      if (isMountedRef.current) {
        setLlmTestResult({
          success: false,
          provider: "unknown",
          model: "unknown",
          error: err?.message || "Failed to reach backend",
        });
      }
    } finally {
      testingLLMRef.current = false;
      if (isMountedRef.current) {
        setTestingLLM(false);
      }
    }
  };

  const handleLoadDemoSample = async () => {
    setMaskResponse(null);
    setMaskFailed(false);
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
    setMaskFailed(false);
    try {
      const res = await maskPrivacyText(privacyInputText);
      setMaskResponse(res);
    } catch (e) {
      console.error("Masking failed", e);
      setMaskResponse(null);
      setMaskFailed(true);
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
    const trimmedKey = elevenLabsKey.trim();
    if (isRedactedApiKey(trimmedKey)) {
      setElevenLabsKey("");
      if (isRedactedApiKey(localStorage.getItem("elevenlabs_api_key"))) {
        localStorage.removeItem("elevenlabs_api_key");
        setHasStoredElevenKey(false);
      }
    } else if (trimmedKey) {
      localStorage.setItem("elevenlabs_api_key", trimmedKey);
      setHasStoredElevenKey(true);
      setElevenLabsKey("");
    } else if (!hasStoredElevenKey) {
      localStorage.removeItem("elevenlabs_api_key");
    }
    if (elevenLabsVoiceId.trim()) {
      localStorage.setItem("elevenlabs_voice_id", elevenLabsVoiceId.trim());
      setSavedVoiceId(elevenLabsVoiceId.trim());
    }
    setSavedVoiceSuccess(true);
    setTimeout(() => setSavedVoiceSuccess(false), 2000);
  };

  const handleClearElevenLabsKey = () => {
    localStorage.removeItem("elevenlabs_api_key");
    setHasStoredElevenKey(false);
    setElevenLabsKey("");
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

  const isVoiceUnsaved = elevenLabsVoiceId.trim() !== savedVoiceId;

  if (!isOpen) return null;

  const activeProvider = backendStatus?.llm?.provider || "gemini";
  const callModel = backendStatus?.llm?.call_model || backendStatus?.llm?.model || "gemini-3.5-flash-lite";
  const authoringModel = backendStatus?.llm?.authoring_model || "gemini-3.5-flash";
  const activeBaseUrl = backendStatus?.llm?.base_url;
  const hasValidKey = backendStatus?.llm?.has_key;
  const hasValidElevenLabsKey = Boolean(
    (elevenLabsKey.trim() && !isRedactedApiKey(elevenLabsKey)) ||
      hasStoredElevenKey ||
      backendStatus?.has_elevenlabs_key
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        className="relative w-full max-w-lg rounded-2xl border border-white/10 bg-[#1f2c34] text-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2a3942] px-6 pt-5 pb-4">
          <h2 id="settings-modal-title" className="text-lg font-semibold text-gray-100">Simulator Settings & AI Brain</h2>
          <button
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-2.5 text-gray-400 hover:bg-white/10 hover:text-white cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="overflow-y-auto p-6 space-y-8">
          {/* Active AI Brain & Model Status Panel (.env Single Source of Truth) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-100">AI model</h3>
              <span className="text-xs text-gray-400">Set in backend/.env</span>
            </div>

            {/* Model Card */}
            <div className="rounded-xl border border-white/10 divide-y divide-white/10 [&>div]:px-3.5 [&>div]:py-2.5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-400">Provider</span>
                <span className="text-sm font-medium text-gray-100">
                  {activeProvider === "gemini"
                    ? "Google Gemini API"
                    : "OpenAI-Compatible Gateway"}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm text-gray-200 font-medium block">
                    <span>Live Call Model</span>
                  </span>
                  <span className="text-xs text-gray-400 block">Low latency for conversational phone turn</span>
                </div>
                <span className="text-xs font-mono text-gray-200">
                  {callModel}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm text-gray-200 font-medium block">
                    <span>Authoring Model</span>
                  </span>
                  <span className="text-xs text-gray-400 block">3.x Flash smart reasoning for scam scenarios</span>
                </div>
                <span className="text-xs font-mono text-gray-200">
                  {authoringModel}
                </span>
              </div>

              {activeBaseUrl && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-400">Gateway Endpoint</span>
                  <span className="text-xs font-mono text-gray-300 break-all text-right" title={activeBaseUrl}>
                    {activeBaseUrl}
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-400">API Key Status</span>
                {hasValidKey ? (
                  <span className="inline-flex items-center space-x-1 text-[11px] text-[#8cc7ad] font-medium">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Loaded from backend/.env</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center space-x-1 text-[11px] text-[#d8bd86] font-medium">
                    <AlertCircle className="h-3.5 w-3.5" />
                    <span>Key Missing in backend/.env</span>
                  </span>
                )}
              </div>
            </div>

            {/* Test Connection Button & Result */}
            <div className="pt-0.5">
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleTestLLM}
                  disabled={testingLLM}
                  className="py-2 px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-gray-200 hover:text-white flex items-center justify-center space-x-2 transition cursor-pointer disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
                >
                  <span>{testingLLM ? "Testing..." : "Test connection"}</span>
                </button>
              </div>

              {/* Live region stays mounted so the result is announced when it appears */}
              <div role="status" aria-live="polite">
                {llmTestResult && (
                  <div
                    className={`mt-2 p-2.5 rounded-lg border text-xs leading-relaxed animate-in fade-in ${
                      llmTestResult.success
                        ? "bg-white/[0.04] border-white/10 text-[#8cc7ad]"
                        : "bg-white/[0.04] border-white/10 text-[#d8bd86]"
                    }`}
                  >
                    <div className="flex items-center space-x-1.5 font-semibold">
                      {llmTestResult.success ? (
                        <>
                          <CheckCircle2 className="h-4 w-4 text-[#8cc7ad] shrink-0" />
                          <span>Connected to live model</span>
                        </>
                      ) : (
                        <>
                          <AlertCircle className="h-4 w-4 text-[#d8bd86] shrink-0" />
                          <span>API Unavailable • Heuristic Mock Fallback Active</span>
                        </>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] opacity-90 break-all font-mono">
                      {llmTestResult.success
                        ? `${llmTestResult.latency_ms} ms · Model response: "${llmTestResult.reply}"`
                        : `${llmTestResult.error}`}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Hot-Reload Explanatory Pill */}
            <div className="text-xs text-gray-400 leading-relaxed">
              <div> Edit <code>backend/.env</code> anytime to change models or providers (e.g. <code>GEMINI_MODEL=gemini-3.5-flash-lite</code> or <code>LLM_PROVIDER=openai</code>). Changes apply on save, without a server restart.
              </div>
            </div>
          </section>

          {/* Privacy & DLP Gateway Masking Demo (Ticket 17) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-100">Privacy masking</h3>
              <span className="inline-flex items-center gap-1 text-xs text-[#8cc7ad]">
                <Lock className="h-3 w-3" />
                <span>On</span>
              </span>
            </div>

            <p className="text-sm text-gray-400 leading-relaxed">
              All text sent to cloud LLM passes through the DLP gateway / built-in regex masker first.
              Malaysian IC (NRIC), phone numbers, bank accounts, and emails are permanently masked before the cloud AI receives the text.
            </p>

            {/* Before / After Demo Box */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-200">
                  Interactive Masking Demo
                </span>
                <button
                  type="button"
                  onClick={handleLoadDemoSample}
                  className="rounded text-xs text-[#8cc7ad] hover:text-gray-100 underline underline-offset-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884]"
                >
                  Load sample
                </button>
              </div>

              {/* Raw Input */}
              <div className="space-y-1">
                <label htmlFor="privacy-raw-input" className="text-xs text-gray-400">Before (text with personal details):</label>
                <textarea
                  id="privacy-raw-input"
                  value={privacyInputText}
                  onChange={(e) => setPrivacyInputText(e.target.value)}
                  rows={3}
                  placeholder="Type or paste text to mask"
                  className="w-full rounded-lg border border-white/10 bg-[#202c33] p-2 text-xs text-white placeholder-gray-500 outline-none focus:border-[#00a884] font-mono resize-none"
                />
              </div>

              {/* Action Button */}
              <div className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  onClick={handleRunMasking}
                  disabled={isMasking || !privacyInputText.trim()}
                  className="min-w-[6rem] py-1 px-3 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-xs font-semibold text-gray-200 transition cursor-pointer disabled:opacity-50"
                >
                  {isMasking ? "Masking..." : "Mask text"}
                </button>
                {maskFailed && (
                  <p className="text-[11px] text-[#e2a0a0]">Could not mask this text.</p>
                )}
              </div>

              {/* Masked Output: only after a Simulate run */}
              {maskResponse && (
                <div className="space-y-1 pt-1 animate-in fade-in">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-gray-300 font-medium">
                      After (What the Cloud AI receives):
                    </span>
                    <span className="text-[10px] text-gray-400 font-medium">
                      {maskTypeCountLabel(maskResponse.entities_detected.length)}
                    </span>
                  </div>
                  <div className="p-2.5 rounded-lg border border-white/10 bg-white/[0.04] text-xs text-[#8cc7ad] font-mono leading-relaxed break-words">
                    {maskResponse.masked_text}
                  </div>
                  {maskChips.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {maskChips.map(([type, count]) => (
                        <span
                          key={type}
                          className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-mono text-[#8cc7ad]"
                        >
                          {type} {count}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className="text-[11px] text-gray-400 pt-1">
                    {maskedByLabel(maskResponse)}
                  </p>
                </div>
              )}
            </div>
          </section>

          {/* Voice Speech Engine (ElevenLabs & Web Speech) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-gray-100">Speech Engine Mode (TTS)</h3>
              {enginePreference === "elevenlabs" && hasValidElevenLabsKey ? (
                <span className="inline-flex items-center space-x-1 rounded-full bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#a8bccb] border border-white/10">
                  <Sparkles className="h-3 w-3" />
                  <span>ElevenLabs Active</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1 rounded-full bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-[#8cc7ad] border border-white/10">
                  <Radio className="h-3 w-3" />
                  <span>Web Speech (Free Browser TTS)</span>
                </span>
              )}
            </div>

            <p className="text-[11px] text-gray-400 leading-relaxed">
              {enginePreference === "elevenlabs" && hasValidElevenLabsKey ? (
                <span className="text-[#a8bccb]">
                  ElevenLabs Multilingual neural voice is active. Mum features lifelike breath pauses and anxious tremor inflections.
                </span>
              ) : (
                <span className="text-[#8cc7ad]">
                  Using built-in Web Speech API. Completely free with zero quota consumption and instant latency.
                </span>
              )}
            </p>

            {/* Preferred Speech Engine Toggle */}
            <div className="pt-1">
              <label className="text-[11px] font-medium text-gray-300 block mb-1.5">
                Active Engine Mode
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    audioManager.setEnginePreference("webspeech");
                    setEnginePreference("webspeech");
                  }}
                  className={`p-2.5 rounded-xl border text-left font-semibold transition cursor-pointer ${
                    enginePreference === "webspeech"
                      ? "border-[#00a884] bg-[#00a884]/10 text-white"
                      : "border-white/10 bg-[#202c33] text-gray-400 hover:text-white"
                  }`}
                >
                  <div className="flex items-center space-x-1.5 text-xs">
                    <Radio className="h-3.5 w-3.5 text-gray-300" />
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
                  className={`p-2.5 rounded-xl border text-left font-semibold transition cursor-pointer ${
                    enginePreference === "elevenlabs"
                      ? "border-[#00a884] bg-[#00a884]/10 text-white"
                      : "border-white/10 bg-[#202c33] text-gray-400 hover:text-white"
                  }`}
                >
                  <div className="flex items-center space-x-1.5 text-xs">
                    <Sparkles className="h-3.5 w-3.5 text-gray-300" />
                    <span>ElevenLabs</span>
                  </div>
                  <p className="text-[10px] text-gray-400 mt-1 font-normal">
                    Neural voice
                  </p>
                </button>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              <div>
                <label htmlFor="elevenlabs-api-key" className="text-[11px] font-medium text-gray-300">
                  ElevenLabs API Key (xi-...)
                </label>
                <div className="flex space-x-2 mt-1">
                  <input
                    id="elevenlabs-api-key"
                    type="password"
                    autoComplete="off"
                    value={elevenLabsKey}
                    onChange={(e) => setElevenLabsKey(e.target.value)}
                    placeholder={
                      hasStoredElevenKey
                        ? "Saved in browser (leave blank to keep)"
                        : "Blank uses the backend key"
                    }
                    className="flex-1 rounded-lg border border-white/10 bg-[#202c33] px-3 py-1.5 text-xs text-white placeholder-gray-500 outline-none focus:border-[#00a884]"
                  />
                  {hasStoredElevenKey && (
                    <button
                      type="button"
                      onClick={handleClearElevenLabsKey}
                      className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-gray-300 hover:bg-white/10 hover:text-white transition shrink-0 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSaveElevenLabs}
                    className="rounded-lg bg-[#00a884] px-3 py-1.5 text-xs font-medium text-black hover:bg-[#06cf9c] transition shrink-0 cursor-pointer"
                  >
                    Save
                  </button>
                  {savedVoiceSuccess && (
                    <span className="inline-flex items-center self-center shrink-0 text-[11px] text-[#8cc7ad]">
                      <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                      Saved
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[10px] font-medium text-gray-400">
                    Voice ID
                  </label>
                  <span className="text-[10px] text-[#8cc7ad] font-mono">
                    Default: Bella
                  </span>
                </div>
                <input
                  type="text"
                  value={elevenLabsVoiceId}
                  onChange={(e) => setElevenLabsVoiceId(e.target.value)}
                  placeholder="Paste a voice ID"
                  className="w-full rounded-lg border border-white/10 bg-[#202c33] px-3 py-1.5 text-xs text-white placeholder-gray-500 outline-none focus:border-[#00a884] font-mono"
                />

                {/* Quick voice preset chips */}
                <div role="group" aria-label="Voice preset" className="flex flex-wrap gap-1.5 mt-2">
                  {VOICE_PRESETS.map((preset) => {
                    const selected = elevenLabsVoiceId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setElevenLabsVoiceId(preset.id)}
                        className={`inline-flex items-center gap-1.5 text-xs px-2 py-1 rounded border transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884] ${
                          selected
                            ? "border-[#00a884] bg-[#00a884]/20 text-white"
                            : "border-white/10 bg-white/5 text-gray-200 hover:text-white hover:border-white/20"
                        }`}
                      >
                        {selected && <CheckCircle2 className="h-3 w-3 shrink-0" />}
                        <span className="font-medium">{preset.name}</span>
                        <span className="text-gray-300">{preset.tone}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleTestVoice}
                  className={`inline-flex items-center space-x-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00a884] ${
                    isTestingAudio
                      ? "border-[#00a884] bg-[#00a884]/10 text-white"
                      : "border-white/10 bg-white/5 text-gray-200 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  {isTestingAudio ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                  <span>{isTestingAudio ? "Stop voice sample" : "Test voice sample"}</span>
                </button>
              </div>
            </div>
          </section>

          {/* Backend Connection Status */}
          <div className="rounded-xl border border-white/10 bg-[#111b21] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Server className="h-4 w-4 text-[#00a884]" />
                <span className="text-xs font-medium text-gray-200">
                  FastAPI Backend Server
                </span>
              </div>
              {backendStatus ? (
                <span className="inline-flex items-center space-x-1 rounded-full bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#8cc7ad]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#5fae8c]"></span>
                  <span>{API_BASE.includes("127.0.0.1") || API_BASE.includes("localhost") ? "Connected (Port 8000)" : "Connected"}</span>
                </span>
              ) : (
                <span className="inline-flex items-center space-x-1 rounded-full bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-[#d8bd86]">
                  <AlertCircle className="h-3 w-3" />
                  <span>Connecting to backend...</span>
                </span>
              )}
            </div>
            <p className="mt-2 text-[11px] text-gray-400">
              Stateless Zero-DB API active at{" "}
              <code className="text-[#00a884]">{API_BASE}</code>.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-[#2a3942] px-6 py-3 bg-[#202c33] flex items-center justify-end gap-3">
          {isVoiceUnsaved && (
            <span className="text-[11px] text-[#d8bd86]">Voice ID not saved</span>
          )}
          <button
            onClick={onClose}
            className="rounded-lg bg-[#00a884] px-4 py-1.5 text-xs font-medium text-black hover:bg-[#06cf9c] transition cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
