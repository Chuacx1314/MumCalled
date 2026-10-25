// Web Audio API Synthesizer for WhatsApp Ringtones and Call Tones
import { stripAudioTags } from "./audioTags";

type SpeakOptions = { emotionalState?: string; isMuted?: boolean; role?: "expert" };

class AudioManager {
  private ctx: AudioContext | null = null;
  private ringtoneInterval: number | null = null;
  private isRinging: boolean = false;
  private currentRequestId: number = 0;
  private abortController: AbortController | null = null;

  private getContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return this.ctx;
  }

  // Play a single marimba/chime note
  private playNote(freq: number, startTime: number, duration: number = 0.25, gainValue: number = 0.2) {
    try {
      const ctx = this.getContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, startTime);

      // Soft marimba-like envelope
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(gainValue, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration);
    } catch (e) {
      console.warn("Audio note play failed:", e);
    }
  }

  // Authentic WhatsApp Ringtone melody loop
  startRingtone() {
    if (this.isRinging) return;
    this.isRinging = true;

    const playRingtonePhrase = () => {
      if (!this.isRinging) return;
      try {
        const ctx = this.getContext();
        const now = ctx.currentTime;

        // WhatsApp call ringtone melody sequence
        const notes = [
          { f: 659.25, t: 0.00 }, // E5
          { f: 830.61, t: 0.16 }, // G#5
          { f: 987.77, t: 0.32 }, // B5
          { f: 830.61, t: 0.48 }, // G#5
          { f: 659.25, t: 0.64 }, // E5
          { f: 987.77, t: 0.88 }, // B5
          { f: 830.61, t: 1.08 }, // G#5
        ];

        notes.forEach((n) => {
          this.playNote(n.f, now + n.t, 0.28, 0.18);
        });
      } catch (err) {
        console.warn("Ringtone error:", err);
      }
    };

    playRingtonePhrase();
    this.ringtoneInterval = window.setInterval(playRingtonePhrase, 2400);
  }

  stopRingtone() {
    this.isRinging = false;
    if (this.ringtoneInterval !== null) {
      clearInterval(this.ringtoneInterval);
      this.ringtoneInterval = null;
    }
  }

  // Outgoing ringing tone (user calling out to Mum or others)
  private outgoingInterval: number | null = null;
  private isOutgoingRinging: boolean = false;

  startOutgoingRingtone() {
    if (this.isOutgoingRinging) return;
    this.isOutgoingRinging = true;

    const playBeep = () => {
      if (!this.isOutgoingRinging) return;
      try {
        const ctx = this.getContext();
        const now = ctx.currentTime;
        this.playNote(425, now, 0.35, 0.1);
        this.playNote(425, now + 0.55, 0.35, 0.1);
      } catch (err) {
        console.warn("Outgoing ringtone error:", err);
      }
    };

    playBeep();
    this.outgoingInterval = window.setInterval(playBeep, 2400);
  }

  stopOutgoingRingtone() {
    this.isOutgoingRinging = false;
    if (this.outgoingInterval !== null) {
      clearInterval(this.outgoingInterval);
      this.outgoingInterval = null;
    }
  }

  // Short connection audio chime
  playConnectTone() {
    this.stopRingtone();
    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;
      this.playNote(587.33, now, 0.12, 0.15); // D5
      this.playNote(880.00, now + 0.12, 0.25, 0.2); // A5
    } catch (e) {
      console.warn("Connect tone error:", e);
    }
  }

  // Disconnect call tone (descending 3 tones)
  playDisconnectTone() {
    this.stopRingtone();
    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;
      this.playNote(493.88, now, 0.12, 0.18); // B4
      this.playNote(440.00, now + 0.14, 0.12, 0.18); // A4
      this.playNote(329.63, now + 0.28, 0.35, 0.2); // E4
    } catch (e) {
      console.warn("Disconnect tone error:", e);
    }
  }

  // WhatsApp Incoming Message Notification Tone (Dual-tone "ding-dong" chime)
  playMessageReceived() {
    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;
      this.playNote(784.00, now, 0.09, 0.18); // G5
      this.playNote(1046.50, now + 0.10, 0.22, 0.22); // C6
    } catch (e) {
      console.warn("Message received tone error:", e);
    }
  }

  // DTMF Keypad Tones (Dual-Tone Multi-Frequency)
  private static readonly DTMF_FREQS: Record<string, [number, number]> = {
    "1": [697, 1209],
    "2": [697, 1336],
    "3": [697, 1477],
    "4": [770, 1209],
    "5": [770, 1336],
    "6": [770, 1477],
    "7": [852, 1209],
    "8": [852, 1336],
    "9": [852, 1477],
    "*": [941, 1209],
    "0": [941, 1336],
    "#": [941, 1477],
  };

  playDTMFTone(digit: string, duration: number = 0.14) {
    const pair = AudioManager.DTMF_FREQS[digit];
    if (!pair) return;
    try {
      const ctx = this.getContext();
      const now = ctx.currentTime;
      const [fLow, fHigh] = pair;

      const oscLow = ctx.createOscillator();
      const oscHigh = ctx.createOscillator();
      const gain = ctx.createGain();

      oscLow.frequency.setValueAtTime(fLow, now);
      oscHigh.frequency.setValueAtTime(fHigh, now);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      oscLow.connect(gain);
      oscHigh.connect(gain);
      gain.connect(ctx.destination);

      oscLow.start(now);
      oscHigh.start(now);
      oscLow.stop(now + duration);
      oscHigh.stop(now + duration);
    } catch (e) {
      console.warn("DTMF tone error:", e);
    }
  }

  // NSRC Hotline Queue Hold Chime
  private nsrcChimeInterval: number | null = null;
  private isNSRCChimeActive: boolean = false;

  startNSRCHoldChime() {
    if (this.isNSRCChimeActive) return;
    this.isNSRCChimeActive = true;

    const playChimeSequence = () => {
      if (!this.isNSRCChimeActive) return;
      try {
        const ctx = this.getContext();
        const now = ctx.currentTime;
        const notes = [
          { f: 523.25, t: 0.0, d: 0.28 }, // C5
          { f: 659.25, t: 0.24, d: 0.28 }, // E5
          { f: 783.99, t: 0.48, d: 0.28 }, // G5
          { f: 1046.50, t: 0.72, d: 0.45 }, // C6
        ];
        notes.forEach((n) => {
          this.playNote(n.f, now + n.t, n.d, 0.08);
        });
      } catch (err) {
        console.warn("NSRC Chime error:", err);
      }
    };

    playChimeSequence();
    this.nsrcChimeInterval = window.setInterval(playChimeSequence, 2600);
  }

  stopNSRCHoldChime() {
    this.isNSRCChimeActive = false;
    if (this.nsrcChimeInterval !== null) {
      clearInterval(this.nsrcChimeInterval);
      this.nsrcChimeInterval = null;
    }
  }

  // Text-To-Speech for Mum's voice: Dual-Engine Architecture
  // Engine 1: ElevenLabs Multilingual v2 Neural Voice (Ultra-Realistic Human Speech)
  // Engine 2: Web Speech API (Zero-Config Malaysian Accent Built-In Fallback)
  private voices: SpeechSynthesisVoice[] = [];
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private resumeTimer: number | null = null;
  private activeEngine: "elevenlabs" | "webspeech" = "webspeech";
  // Web Speech progress: characters of the current utterance already reached (from onboundary).
  private webSpeechLength = 0;
  private webSpeechCharIndex = 0;

  constructor() {
    this.initVoices();
  }

  getActiveEngine(): "elevenlabs" | "webspeech" {
    return this.activeEngine;
  }

  getEnginePreference(): "webspeech" | "elevenlabs" {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("tts_engine_preference");
      if (stored === "elevenlabs") return "elevenlabs";
      return "webspeech"; // Default to free Web Speech API for testing to save API credits
    }
    return "webspeech";
  }

  setEnginePreference(pref: "webspeech" | "elevenlabs") {
    if (typeof window !== "undefined") {
      localStorage.setItem("tts_engine_preference", pref);
    }
    this.activeEngine = pref;
  }

  private initVoices() {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      this.voices = window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        this.voices = window.speechSynthesis.getVoices();
      };
    }
  }

  // Pre-process text so Malaysian acronyms and currencies sound natural rather than robotic
  private normalizeTextForSpeech(rawText: string, isZh: boolean): string {
    let t = rawText;
    // Replace URL links with natural speech phrasing
    t = t.replace(/https?:\/\/[^\s]+/gi, isZh ? "那个网址链接" : "the website link");
    t = t.replace(/[a-zA-Z0-9_-]+\.(apk|zip|vbs|exe|html)/gi, (match) => {
      const parts = match.split(".");
      return `${parts[0]} ${parts[1].toUpperCase().split("").join(" ")}`;
    });

    if (isZh) {
      // Currency: RM150 -> 150令吉, RM 2,000 -> 2000令吉
      t = t.replace(/RM\s*([\d,]+(\.\d+)?)/gi, "$1 令吉");
      t = t.replace(/\bAPK\b/gi, "A P K");
      t = t.replace(/\bTAC\b/gi, "T A C");
      t = t.replace(/\bOTP\b/gi, "O T P");
      t = t.replace(/\bPIN\b/gi, "P I N");
      t = t.replace(/\bPDRM\b/gi, "皇家警察");
      t = t.replace(/\bLHDN\b/gi, "内陆税收局");
      t = t.replace(/\bKWSP\b/gi, "公积金局");
      t = t.replace(/\bEPF\b/gi, "公积金局");
      t = t.replace(/\bTNG\b/gi, "Touch and Go");
    } else {
      // English / Manglish
      t = t.replace(/RM\s*([\d,]+(\.\d+)?)/gi, "$1 ringgit");
      t = t.replace(/\bAPK\b/gi, "A P K");
      t = t.replace(/\bTAC\b/gi, "T A C");
      t = t.replace(/\bOTP\b/gi, "O T P");
      t = t.replace(/\bPIN\b/gi, "P I N");
      t = t.replace(/\bPDRM\b/gi, "P D R M police");
      t = t.replace(/\bLHDN\b/gi, "L H D N tax department");
      t = t.replace(/\bKWSP\b/gi, "E P F");
      t = t.replace(/\bTNG\b/gi, "Touch and Go");
      t = t.replace(/\baiyo\b/gi, "I yo");
    }

    return t;
  }

  private speakWebSpeech(
    cleanText: string,
    hasChinese: boolean,
    options: SpeakOptions,
    onStart?: () => void,
    onEnd?: () => void,
    requestId?: number
  ) {
    if (requestId !== undefined && this.currentRequestId !== requestId) {
      return;
    }

    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      if (onEnd) onEnd();
      return;
    }

    // Web Speech would read "gasps" out loud, so audio tags are removed here
    const spokenText = stripAudioTags(cleanText);
    this.activeEngine = "webspeech";
    const utterance = new SpeechSynthesisUtterance(spokenText);
    this.currentUtterance = utterance;
    this.webSpeechLength = spokenText.length;
    this.webSpeechCharIndex = 0;
    utterance.onboundary = (e: SpeechSynthesisEvent) => {
      if (this.currentUtterance === utterance) this.webSpeechCharIndex = e.charIndex;
    };

    // Load voices if not cached
    if (this.voices.length === 0) {
      this.voices = window.speechSynthesis.getVoices();
    }

    if (hasChinese) {
      // Find female Chinese voice (Malaysian / Singapore / Mainland / Taiwan)
      const zhVoice =
        this.voices.find((v) => v.lang.includes("zh-MY") || v.lang.includes("zh-SG")) ||
        this.voices.find(
          (v) =>
            v.lang.includes("zh") &&
            (v.name.includes("Huihui") ||
              v.name.includes("Yaoyao") ||
              v.name.includes("Xiaoxiao") ||
              v.name.toLowerCase().includes("female") ||
              v.name.includes("普通话"))
        ) ||
        this.voices.find((v) => v.lang.includes("zh"));
      if (zhVoice) utterance.voice = zhVoice;
      utterance.lang = zhVoice ? zhVoice.lang : "zh-CN";
    } else {
      // Find female English voice (Malaysian / Singapore / British / US)
      const enVoice =
        this.voices.find((v) => v.lang.includes("en-MY") || v.lang.includes("en-SG")) ||
        this.voices.find(
          (v) =>
            v.lang.includes("en") &&
            (v.name.includes("Zira") ||
              v.name.includes("Jenny") ||
              v.name.toLowerCase().includes("female") ||
              v.name.includes("Natural"))
        ) ||
        this.voices.find((v) => v.lang.includes("en"));
      if (enVoice) utterance.voice = enVoice;
      utterance.lang = enVoice ? enVoice.lang : "en-US";
    }

    // Dynamic pitch & rate based on Mum's emotional panic state
    const state = (options.emotionalState || "").toUpperCase();
    if (state.includes("PANIC") || state.includes("CRITICAL")) {
      utterance.pitch = 1.25;
      utterance.rate = 1.12;
    } else if (state.includes("RELIEVED") || state.includes("RESOLVED")) {
      utterance.pitch = 1.05;
      utterance.rate = 0.95;
    } else {
      utterance.pitch = 1.15;
      utterance.rate = 1.05;
    }

    // Chrome anti-freeze keepalive
    if (this.resumeTimer !== null) {
      clearInterval(this.resumeTimer);
    }
    this.resumeTimer = window.setInterval(() => {
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.pause();
        window.speechSynthesis.resume();
      }
    }, 9000);

    utterance.onstart = () => {
      if (requestId !== undefined && this.currentRequestId !== requestId) {
        try {
          window.speechSynthesis.cancel();
        } catch {}
        return;
      }
      if (onStart) onStart();
    };

    const cleanup = () => {
      if (this.resumeTimer !== null) {
        clearInterval(this.resumeTimer);
        this.resumeTimer = null;
      }
      this.currentUtterance = null;
      if (onEnd) onEnd();
    };

    utterance.onend = cleanup;
    utterance.onerror = (e) => {
      console.warn("Speech synthesis error:", e);
      cleanup();
    };

    if (requestId !== undefined && this.currentRequestId !== requestId) {
      return;
    }
    window.speechSynthesis.speak(utterance);
  }

  async speak(
    text: string,
    optionsOrOnStart?: SpeakOptions | (() => void),
    onStartOrOnEnd?: () => void,
    maybeOnEnd?: () => void
  ) {
    let options: SpeakOptions = {};
    let onStart: (() => void) | undefined;
    let onEnd: (() => void) | undefined;

    if (typeof optionsOrOnStart === "function") {
      onStart = optionsOrOnStart;
      onEnd = onStartOrOnEnd;
    } else {
      if (optionsOrOnStart) options = optionsOrOnStart;
      onStart = onStartOrOnEnd;
      onEnd = maybeOnEnd;
    }

    if (options.isMuted) {
      if (onEnd) onEnd();
      return;
    }

    this.stopSpeaking();

    const requestId = ++this.currentRequestId;
    const controller = new AbortController();
    this.abortController = controller;

    const hasChinese = /[\u4e00-\u9fa5]/.test(text);
    const cleanText = this.normalizeTextForSpeech(text, hasChinese);

    // Check engine preference: if user prefers free webspeech for testing, bypass ElevenLabs
    const enginePref = this.getEnginePreference();
    if (enginePref === "webspeech") {
      if (this.currentRequestId !== requestId || controller.signal.aborted) return;
      this.speakWebSpeech(cleanText, hasChinese, options, onStart, onEnd, requestId);
      return;
    }

    // Check if ElevenLabs key or voice override is configured in browser
    const clientElevenLabsKey = typeof window !== "undefined" ? localStorage.getItem("elevenlabs_api_key") : null;
    const clientVoiceId = typeof window !== "undefined" ? localStorage.getItem("elevenlabs_voice_id") : null;

    // Always attempt high-fidelity neural speech via backend TTS proxy first (supports backend .env & browser overrides)
    try {
      const resp = await fetch("http://127.0.0.1:8000/api/tts/speak", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
          ...(clientElevenLabsKey ? { "x-elevenlabs-key": clientElevenLabsKey.trim() } : {}),
          ...(clientVoiceId ? { "x-elevenlabs-voice-id": clientVoiceId.trim() } : {}),
        },
        body: JSON.stringify({
          text: cleanText,
          voice_id: clientVoiceId || undefined,
          api_key: clientElevenLabsKey ? clientElevenLabsKey.trim() : undefined,
          emotional_state: options.emotionalState,
          role: options.role,
        }),
      });

      if (this.currentRequestId !== requestId || controller.signal.aborted) {
        return;
      }

      const contentType = resp.headers.get("content-type") || "";
      if (resp.ok && contentType.includes("audio/mpeg")) {
        const blob = await resp.blob();
        if (this.currentRequestId !== requestId || controller.signal.aborted) {
          return;
        }

        if (blob.size > 200) {
          const audioUrl = URL.createObjectURL(blob);
          const audio = new Audio(audioUrl);
          this.currentAudio = audio;
          this.activeEngine = "elevenlabs";

          audio.onplay = () => {
            if (this.currentRequestId !== requestId || controller.signal.aborted) {
              try { audio.pause(); } catch {}
              return;
            }
            if (onStart) onStart();
          };

          const cleanupAudio = () => {
            URL.revokeObjectURL(audioUrl);
            this.currentAudio = null;
            if (onEnd) onEnd();
          };

          audio.onended = cleanupAudio;
          audio.onerror = (e) => {
            console.warn("ElevenLabs audio playback failed, falling back to Web Speech API:", e);
            URL.revokeObjectURL(audioUrl);
            this.currentAudio = null;
            if (this.currentRequestId === requestId && !controller.signal.aborted) {
              this.speakWebSpeech(cleanText, hasChinese, options, onStart, onEnd, requestId);
            }
          };

          if (this.currentRequestId !== requestId || controller.signal.aborted) {
            URL.revokeObjectURL(audioUrl);
            return;
          }

          await audio.play();
          return;
        }
      }
    } catch (err: any) {
      if (err?.name === "AbortError" || controller.signal.aborted || this.currentRequestId !== requestId) {
        return;
      }
      console.warn("ElevenLabs TTS request failed, gracefully falling back to Web Speech API:", err);
    }

    if (this.currentRequestId !== requestId || controller.signal.aborted) {
      return;
    }

    // Zero-config Fallback: Web Speech API
    this.speakWebSpeech(cleanText, hasChinese, options, onStart, onEnd, requestId);
  }

  stopSpeaking() {
    this.currentRequestId++;
    if (this.abortController) {
      try {
        this.abortController.abort();
      } catch {}
      this.abortController = null;
    }
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {
        // ignore
      }
      this.currentAudio = null;
    }
    if (this.resumeTimer !== null) {
      clearInterval(this.resumeTimer);
      this.resumeTimer = null;
    }
    this.currentUtterance = null;
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    this.activeEngine = "webspeech";
  }

  // How far through the current line Mum's voice has got, 0..1. Read it before stopSpeaking().
  getSpeechProgress(): number {
    const clamp = (n: number) => Math.min(1, Math.max(0, n));
    if (this.currentAudio) {
      const duration = this.currentAudio.duration;
      if (!Number.isFinite(duration) || duration <= 0) return 0;
      return clamp(this.currentAudio.currentTime / duration);
    }
    if (this.currentUtterance && this.webSpeechLength > 0) {
      return clamp(this.webSpeechCharIndex / this.webSpeechLength);
    }
    return 0;
  }

  isCurrentlySpeaking(): boolean {
    const isAudioPlaying = Boolean(this.currentAudio && !this.currentAudio.paused);
    const isSynthesisPlaying = Boolean(
      this.currentUtterance !== null && typeof window !== "undefined" && window.speechSynthesis.speaking
    );
    return isAudioPlaying || isSynthesisPlaying;
  }
}

export const audioManager = new AudioManager();
