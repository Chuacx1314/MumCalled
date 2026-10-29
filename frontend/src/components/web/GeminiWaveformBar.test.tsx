import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  GeminiWaveformBar,
  barCountForWidth,
  binForBar,
  harmonicWave,
  barHeight,
  IDLE_H,
  PITCH,
} from "./GeminiWaveformBar";

describe("GeminiWaveformBar Math Formulations (DeepSeek v1.1)", () => {
  it("computes accurate bar count based on 7px pitch", () => {
    // (400 - 6 + 4) / 7 = 56.85 -> 56
    expect(barCountForWidth(400)).toBe(56);
    expect(barCountForWidth(0)).toBe(1);
    expect(barCountForWidth(14)).toBeGreaterThanOrEqual(1);
  });

  it("maps frequency bins monotonically with logarithmic distribution", () => {
    const totalBars = 40;
    const fftLen = 1024;
    let prevBin = -1;
    for (let j = 0; j < totalBars; j++) {
      const b = binForBar(j, totalBars, fftLen);
      expect(b).toBeGreaterThanOrEqual(prevBin);
      expect(b).toBeGreaterThanOrEqual(2);
      expect(b).toBeLessThanOrEqual(128);
      prevBin = b;
    }
  });

  it("harmonic wave generates smooth bounded oscillation", () => {
    for (let j = 0; j < 30; j++) {
      const val = harmonicWave(j, 1.25);
      expect(val).toBeGreaterThanOrEqual(-0.8);
      expect(val).toBeLessThanOrEqual(0.8);
    }
  });

  it("barHeight never shrinks below IDLE_H", () => {
    expect(barHeight(0, 0, 0, 28)).toBeGreaterThanOrEqual(IDLE_H);
    expect(barHeight(0, 5, 2.0, 28)).toBeGreaterThanOrEqual(IDLE_H);
  });

  it("barHeight respects max height bounding on loud energy", () => {
    const maxH = 32;
    const h = barHeight(1.0, 10, 1.0, maxH);
    expect(h).toBeLessThanOrEqual(maxH * 1.5);
  });
});

describe("GeminiWaveformBar Component Rendering", () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      setTransform: vi.fn(),
      clearRect: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      beginPath: vi.fn(),
      closePath: vi.fn(),
      arcTo: vi.fn(),
      roundRect: vi.fn(),
      fill: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      createLinearGradient: vi.fn(() => ({
        addColorStop: vi.fn(),
      })),
      fillStyle: "",
    } as any);

    // Mock ResizeObserver
    window.ResizeObserver = class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    } as any;
  });

  it("renders the canvas with accessible role and label", () => {
    render(<GeminiWaveformBar state="listening" height={28} />);
    const canvas = screen.getByRole("img", { name: /voice status: listening/i });
    expect(canvas).toBeDefined();
  });

  it("invokes onInterrupt when clicked while speaking", () => {
    const handleInterrupt = vi.fn();
    const handleToggle = vi.fn();
    render(
      <GeminiWaveformBar
        state="speaking"
        onInterrupt={handleInterrupt}
        onToggleMic={handleToggle}
      />
    );
    const canvas = screen.getByRole("img", { name: /voice status: speaking/i });
    fireEvent.click(canvas);
    expect(handleInterrupt).toHaveBeenCalledTimes(1);
    expect(handleToggle).not.toHaveBeenCalled();
  });

  it("invokes onToggleMic when clicked in idle or listening states", () => {
    const handleInterrupt = vi.fn();
    const handleToggle = vi.fn();
    render(
      <GeminiWaveformBar
        state="listening"
        onInterrupt={handleInterrupt}
        onToggleMic={handleToggle}
      />
    );
    const canvas = screen.getByRole("img", { name: /voice status: listening/i });
    fireEvent.click(canvas);
    expect(handleToggle).toHaveBeenCalledTimes(1);
    expect(handleInterrupt).not.toHaveBeenCalled();
  });

  it("handles live AnalyserNode frequency and time domain data without throwing", () => {
    const mockAnalyser = {
      frequencyBinCount: 512,
      fftSize: 1024,
      getByteFrequencyData: vi.fn((arr: Uint8Array) => {
        arr.fill(120);
      }),
      getByteTimeDomainData: vi.fn((arr: Uint8Array) => {
        for (let i = 0; i < arr.length; i++) {
          arr[i] = Math.round(128 + 40 * Math.sin(i * 0.1));
        }
      }),
    } as unknown as AnalyserNode;

    const { unmount } = render(
      <GeminiWaveformBar state="listening" analyser={mockAnalyser} height={28} />
    );
    expect(screen.getByRole("img", { name: /voice status: listening/i })).toBeDefined();
    unmount();
  });

  it("supports muted and interrupted props cleanly", () => {
    const { rerender } = render(
      <GeminiWaveformBar state="listening" muted={true} height={28} />
    );
    expect(screen.getByRole("img", { name: /voice status: listening/i })).toBeDefined();

    rerender(<GeminiWaveformBar state="interrupted" interrupted={true} height={28} />);
    expect(screen.getByRole("img", { name: /voice status: interrupted/i })).toBeDefined();
  });
});
