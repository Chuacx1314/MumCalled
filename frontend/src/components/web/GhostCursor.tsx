import { useState, useEffect, memo } from "react";

export interface GhostCursorProps {
  x: number;
  y: number;
  clicking?: boolean;
}

export const GhostCursor = memo(function GhostCursor({
  x,
  y,
  clicking = false,
}: GhostCursorProps) {
  const [isReducedMotion, setIsReducedMotion] = useState(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return false;
    try {
      return Boolean(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    try {
      const mql = window.matchMedia("(prefers-reduced-motion: reduce)");
      setIsReducedMotion(Boolean(mql.matches));
      const onChange = (e: MediaQueryListEvent | MediaQueryList) => {
        setIsReducedMotion(Boolean(e.matches));
      };
      if (mql.addEventListener) {
        mql.addEventListener("change", onChange);
        return () => mql.removeEventListener("change", onChange);
      } else if (mql.addListener) {
        mql.addListener(onChange);
        return () => mql.removeListener(onChange);
      }
    } catch {
      // Ignore environments without matchMedia listener support
    }
  }, []);

  const safeX = Number.isFinite(x) ? x : 0;
  const safeY = Number.isFinite(y) ? y : 0;

  return (
    <div
      data-testid="ghost-cursor"
      aria-hidden="true"
      className="pointer-events-none absolute top-0 left-0 z-[9999] select-none"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        zIndex: 9999,
        pointerEvents: "none",
        willChange: isReducedMotion ? "auto" : "transform",
        transform: `translate(${safeX}px, ${safeY}px)`,
        transition: isReducedMotion ? "none" : "transform 600ms ease",
      }}
    >
      {clicking && (
        <span
          data-testid="ghost-click"
          className={`pointer-events-none absolute -top-3 -left-3 h-6 w-6 rounded-full border-2 border-blue-400 bg-blue-400/30 ${
            isReducedMotion ? "" : "animate-ping"
          }`}
          style={{
            position: "absolute",
            top: -12,
            left: -12,
            width: 24,
            height: 24,
            borderRadius: "9999px",
            boxSizing: "border-box",
            transformOrigin: "center",
            border: "2px solid #60a5fa",
            backgroundColor: "rgba(96, 165, 250, 0.3)",
            pointerEvents: "none",
          }}
        />
      )}
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="pointer-events-none drop-shadow-[0_2px_4px_rgba(0,0,0,0.35)]"
        style={{
          display: "block",
          overflow: "visible",
          pointerEvents: "none",
        }}
      >
        <path
          d="M0 0L0 16L4.5 12L8.5 20L11 19L7 11L12.5 11L0 0Z"
          fill="#2563EB"
          stroke="#FFFFFF"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
});

export default GhostCursor;
