import React, { useState, useLayoutEffect, useEffect } from "react";

export interface SpotlightOverlayProps {
  spot: string | null;
  caption: string;
  dim?: "dark" | "light";
}

interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

function getTargetRect(spot: string | null): Rect | null {
  if (!spot || typeof document === "undefined") {
    return null;
  }
  try {
    const el = document.querySelector(`[data-spot="${spot}"]`);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    };
  } catch {
    return null;
  }
}

export function SpotlightOverlay({ spot, caption, dim = "dark" }: SpotlightOverlayProps) {
  const [rect, setRect] = useState<Rect | null>(() => getTargetRect(spot));
  const [, setMediaTick] = useState(0);

  const isReducedMotion =
    typeof window !== "undefined" && window.matchMedia
      ? Boolean(window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      : false;

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setMediaTick((t) => t + 1);
    if (mql.addEventListener) {
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    } else if (mql.addListener) {
      mql.addListener(onChange);
      return () => mql.removeListener(onChange);
    }
  }, []);

  useLayoutEffect(() => {
    if (!spot) {
      setRect(null);
      return;
    }

    const measure = () => {
      setRect(getTargetRect(spot));
    };

    measure();

    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("scroll", measure, { passive: true, capture: true });

    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, { capture: true });
    };
  }, [spot]);

  if (spot === null || spot === undefined) {
    return null;
  }

  const isNearBottom =
    rect !== null &&
    typeof window !== "undefined" &&
    rect.top + rect.height + 8 + 80 > window.innerHeight &&
    rect.top - 8 > 80;

  const captionStyle: React.CSSProperties = rect
    ? {
        position: "fixed",
        left: `${Math.max(16, rect.left - 8)}px`,
        top: isNearBottom
          ? `${Math.max(16, rect.top - 8 - 12)}px`
          : `${rect.top + rect.height + 8 + 12}px`,
        transform: isNearBottom ? "translateY(-100%)" : "none",
        transition: isReducedMotion ? "none" : "left 400ms ease, top 400ms ease",
        pointerEvents: "auto",
      }
    : {
        position: "fixed",
        left: "50%",
        top: "50%",
        transform: "translate(-50%, -50%)",
        pointerEvents: "auto",
      };

  const isLight = dim === "light";
  const overlayBg = rect
    ? "transparent"
    : isLight
    ? "rgba(0,0,0,.3)"
    : "rgba(0,0,0,.65)";
  const holeShadow = isLight
    ? "0 0 0 3px #3b82f6, 0 0 16px rgba(59, 130, 246, 0.5), 0 0 0 9999px rgba(0,0,0,.3)"
    : "0 0 0 9999px rgba(0,0,0,.65)";

  return (
    <div
      className="fixed inset-0 pointer-events-none z-[9999]"
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 9999,
        backgroundColor: overlayBg,
        transition: isReducedMotion ? "none" : "background-color 400ms ease",
      }}
    >
      {rect && (
        <div
          data-testid="spotlight-hole"
          className="fixed rounded-lg pointer-events-none"
          style={{
            position: "fixed",
            left: `${rect.left - 8}px`,
            top: `${rect.top - 8}px`,
            width: `${rect.width + 16}px`,
            height: `${rect.height + 16}px`,
            borderRadius: "8px",
            boxShadow: holeShadow,
            transition: isReducedMotion
              ? "none"
              : "left 400ms ease, top 400ms ease, width 400ms ease, height 400ms ease",
            pointerEvents: "none",
          }}
        />
      )}
      {caption && caption.trim().length > 0 ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed max-w-sm px-4 py-2.5 rounded-xl bg-slate-900/95 text-slate-100 border border-slate-700/80 shadow-2xl backdrop-blur-md text-sm font-medium leading-relaxed pointer-events-auto"
          style={captionStyle}
        >
          {caption}
        </div>
      ) : null}
    </div>
  );
}
