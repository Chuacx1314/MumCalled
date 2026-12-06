import React, { useEffect, useRef } from "react";

export type WaveState =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "interrupted";

export interface GeminiWaveformBarProps {
  state?: WaveState;
  analyser?: AnalyserNode | null;
  muted?: boolean;
  interrupted?: boolean;
  interimTranscript?: string;
  onInterrupt?: () => void;
  onToggleMic?: () => void;
  onOrbClick?: () => void;
  isContinuousVoice?: boolean;
  height?: number;
  size?: number;
  className?: string;
}

/* ---------- Pure math constants & helpers (matching Gemini telemetry) ---------- */
export const PITCH = 7; // Exactly 7px spacing between bar centers
export const BAR_WIDTH = 3; // 3px bar width with rounded pill ends
export const Y_PAD = 3;
export const IDLE_H = 4; // Minimal dot/pill height when idle

export function barCountForWidth(width: number): number {
  return Math.max(1, Math.floor((width - Y_PAD * 2 + (PITCH - BAR_WIDTH)) / PITCH));
}

export function binForBar(j: number, n: number, len: number): number {
  const t = n > 1 ? j / (n - 1) : 0;
  const lo = 2;
  const hi = Math.max(3, Math.min(len - 1, 128));
  return Math.min(len - 1, Math.max(0, Math.round(lo * Math.pow(hi / lo, t))));
}

export function harmonicWave(j: number, t: number): number {
  return (
    0.34 * Math.sin(j * 0.55 - t * 6.0) +
    0.24 * Math.sin(j * 0.23 + t * 9.0) +
    0.16 * Math.sin(j * 1.13 - t * 13.0)
  );
}

export function barHeight(
  energy: number,
  j: number,
  t: number,
  maxH: number,
  shock = 0
): number {
  const w = harmonicWave(j, t) * 0.5 + 0.5; // 0..1
  const breathe = 0.06 + 0.94 * w;
  let e = energy * breathe + shock * (0.5 + 0.5 * Math.sin(j * 0.8 - t * 20));
  e = Math.max(0, Math.min(1.4, e));
  return IDLE_H + (maxH - IDLE_H) * e;
}

/* ---------- State Color Palettes (RGB) ---------- */
export const WAVE_COLORS: Record<WaveState, [number, number, number]> = {
  idle: [150, 170, 190], // Silver/slate
  listening: [0, 168, 132], // WhatsApp Emerald Green / Gemini Active
  thinking: [230, 180, 80], // Amber gold (fallback)
  speaking: [59, 130, 246], // Blue (fallback)
  interrupted: [248, 113, 113], // Coral Red shockwave
};

export const GeminiWaveformBar: React.FC<GeminiWaveformBarProps> = ({
  state = "listening",
  analyser,
  muted = false,
  interrupted = false,
  onInterrupt,
  onToggleMic,
  onOrbClick,
  height = 28,
  size,
  className = "",
}) => {
  const effectiveHeight = Math.min(36, size ? Math.min(size, 30) : height);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef(state);
  const analyserRef = useRef(analyser);
  const mutedRef = useRef(muted);
  const interruptedRef = useRef(interrupted);
  const shockRef = useRef(0);
  const energyRef = useRef<Float32Array>(new Float32Array(0));
  const dataRef = useRef<Uint8Array<ArrayBuffer>>(new Uint8Array(0));
  const timeRef = useRef<Uint8Array<ArrayBuffer>>(new Uint8Array(0));
  const envRef = useRef(0);
  const colorRef = useRef<[number, number, number]>([...WAVE_COLORS.listening]);
  const dimsRef = useRef({ w: 0, h: effectiveHeight });

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    analyserRef.current = analyser;
  }, [analyser]);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    interruptedRef.current = interrupted;
    if (interrupted || state === "interrupted") {
      shockRef.current = 1.0;
    }
  }, [interrupted, state]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let last = performance.now();
    const t0 = last;

    const ro = new ResizeObserver(() => {
      const w = wrap.clientWidth;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      dimsRef.current = { w, h: effectiveHeight };
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.round(effectiveHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    });
    ro.observe(wrap);

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - t0) / 1000;
      const { w, h } = dimsRef.current;
      if (w < 1) return;

      const n = barCountForWidth(w);
      if (energyRef.current.length !== n) {
        energyRef.current = new Float32Array(n);
      }
      const eArr = energyRef.current;
      const st = stateRef.current;

      let data: Uint8Array | null = null;
      let time: Uint8Array | null = null;
      const ana = analyserRef.current;
      if (ana) {
        const len = ana.frequencyBinCount;
        const tLen = ana.fftSize;
        if (dataRef.current.length !== len) {
          dataRef.current = new Uint8Array(len);
        }
        if (timeRef.current.length !== tLen) {
          timeRef.current = new Uint8Array(tLen);
        }
        ana.getByteFrequencyData(dataRef.current);
        ana.getByteTimeDomainData(timeRef.current);
        data = dataRef.current;
        time = timeRef.current;
      }

      shockRef.current *= Math.pow(0.02, dt);

      // Strictly User Color Palette:
      // - Emerald green: active user voice station / listening / speaking
      // - Coral red: barge-in shockwave
      // - Slate silver: muted / idle
      const isUserMuted = mutedRef.current || st === "idle";
      const isUserInterrupted = interruptedRef.current || st === "interrupted";
      const tgt = isUserInterrupted
        ? WAVE_COLORS.interrupted
        : isUserMuted
        ? WAVE_COLORS.idle
        : (st === "speaking" ? WAVE_COLORS.speaking : st === "thinking" ? WAVE_COLORS.thinking : WAVE_COLORS.listening);
      const c = colorRef.current;
      const k = 1 - Math.pow(0.001, dt);
      c[0] += (tgt[0] - c[0]) * k;
      c[1] += (tgt[1] - c[1]) * k;
      c[2] += (tgt[2] - c[2]) * k;
      const rgb = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0}`;

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, `${rgb},0.45)`);
      grad.addColorStop(0.5, `${rgb},1.0)`);
      grad.addColorStop(1, `${rgb},0.45)`);
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = grad;

      // 1. Compute RMS & non-linear level from real microphone time-domain audio
      let level = 0;
      if (ana && !isUserMuted && time && time.length > 0) {
        let sum = 0;
        for (let i = 0; i < time.length; i++) {
          const v = (time[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / time.length);
        // DeepSeek Vocal Model: GATE = 0.012 (speech RMS floor), CEIL = 0.20 (loud speech RMS)
        const GATE = 0.012;
        const CEIL = 0.20;
        const EXP = 0.6; // Non-linear expansion boosts quiet speech into vivid bars
        const rawLevel = Math.min(1, Math.max(0, (rms - GATE) / (CEIL - GATE)));
        level = Math.pow(rawLevel, EXP);
      }

      // Smooth attack/release envelope follower
      const envAttack = 1 - Math.pow(0.0001, dt);
      const envRelease = 1 - Math.pow(0.04, dt);
      envRef.current = level > envRef.current
        ? envRef.current + (level - envRef.current) * envAttack
        : envRef.current + (level - envRef.current) * envRelease;
      const env = envRef.current;

      const maxH = h - 4;
      const shock = shockRef.current;
      const top = ana && data ? Math.min(data.length, 96) : 0;
      const attack = 1 - Math.pow(0.0001, dt);
      const release = 1 - Math.pow(0.02, dt);
      const synth =
        st === "thinking"
          ? 0.22 + 0.18 * (0.5 + 0.5 * Math.sin(t * 3))
          : st === "listening"
          ? 0.16 + 0.08 * (0.5 + 0.5 * Math.sin(t * 5))
          : st === "speaking"
          ? 0.28 + 0.15 * (0.5 + 0.5 * Math.sin(t * 4))
          : 0.05;

      for (let j = 0; j < n; j++) {
        const hump = Math.sin((Math.PI * (j + 0.5)) / n);
        let band = 0;
        if (top > 0 && data) {
          const lo = 1 + Math.floor((j * (top - 1)) / n);
          const hi = 1 + Math.floor(((j + 1) * (top - 1)) / n);
          let acc = 0;
          let cnt = 0;
          for (let k = lo; k < Math.max(hi, lo + 1); k++) {
            acc += data[k];
            cnt++;
          }
          band = cnt ? acc / cnt / 255 : 0;
        }

        let bh = IDLE_H;
        if (ana && !isUserMuted) {
          // Live user microphone reactivity:
          // RMS envelope drives overall height, spectral band + hump shape distinct phonemes
          const voiceEnergy = env * (0.35 * hump + 0.65 * band);
          const shockBonus = shock * (0.5 + 0.5 * Math.sin(j * 0.8 - t * 20));
          const combined = Math.min(1.4, voiceEnergy + shockBonus);
          bh = IDLE_H + (maxH - IDLE_H) * combined;
        } else {
          // Synthetic fallback (for test mocks or disconnected mic)
          const cur = eArr[j];
          const sm = cur + (synth - cur) * (synth > cur ? attack : release);
          eArr[j] = sm;
          bh = barHeight(sm, j, t, maxH, shock);
        }

        const x = Y_PAD + j * PITCH + (PITCH - BAR_WIDTH) / 2;
        const y = (h - bh) / 2;
        const rad = Math.min(BAR_WIDTH, bh) / 2;

        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(x, y, BAR_WIDTH, bh, rad);
        } else {
          ctx.moveTo(x + rad, y);
          ctx.arcTo(x + BAR_WIDTH, y, x + BAR_WIDTH, y + bh, rad);
          ctx.arcTo(x + BAR_WIDTH, y + bh, x, y + bh, rad);
          ctx.arcTo(x, y + bh, x, y, rad);
          ctx.arcTo(x, y, x + BAR_WIDTH, y, rad);
        }
        ctx.fill();
      }
    };

    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [effectiveHeight]);

  const handleClick = () => {
    if (onOrbClick) {
      onOrbClick();
    } else if (state === "speaking" || interruptedRef.current) {
      onInterrupt?.();
    } else {
      onToggleMic?.();
    }
  };

  return (
    <div
      ref={wrapRef}
      className={`butterfly-wave-view-container relative flex items-center justify-center w-full min-w-[300px] max-w-[380px] overflow-hidden select-none cursor-pointer ${className}`}
      style={{ height: effectiveHeight }}
      onClick={handleClick}
      title={
        mutedRef.current || state === "idle"
          ? "Microphone is muted — Click to unmute"
          : "Listening to your voice — Click to mute"
      }
    >
      <canvas
        ref={canvasRef}
        className="wave-canvas block"
        role="img"
        aria-label={`Voice status: ${state}`}
        style={{ width: "100%", height: effectiveHeight, display: "block" }}
      />
    </div>
  );
};
