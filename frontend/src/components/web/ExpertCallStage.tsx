import React, { useEffect, useRef, useState } from "react";
import { User, Phone } from "lucide-react";
import { GhostCursor } from "./GhostCursor";
import { SpotlightOverlay } from "./SpotlightOverlay";
import {
  toCameraTransformStyle,
  type CameraTransform,
} from "../../utils/cameraTransform";

export interface ExpertCallMessage {
  from: "expert" | "mum";
  text: string;
}

export interface ExpertCallCursor {
  x: number;
  y: number;
  clicking?: boolean;
}

export interface ExpertCallStageProps {
  phase: "ringing" | "connected";
  elapsedSec?: number;
  messages?: ExpertCallMessage[];
  camera?: CameraTransform;
  cursor?: ExpertCallCursor;
  spot?: string | null;
  caption?: string;
  onAccept?: () => void;
  stageRef?: React.Ref<HTMLDivElement>;
  children?: React.ReactNode;
}

function formatElapsed(elapsedSec: number): string {
  const safe = Number.isFinite(elapsedSec) && elapsedSec > 0 ? Math.floor(elapsedSec) : 0;
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

export function ExpertCallStage({
  phase,
  elapsedSec = 0,
  messages = [],
  camera = { scale: 1, x: 0, y: 0 },
  cursor = { x: 0, y: 0, clicking: false },
  spot = null,
  caption = "",
  onAccept,
  stageRef,
  children,
}: ExpertCallStageProps) {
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
      // Ignore
    }
  }, []);

  const logContainerRef = useRef<HTMLDivElement | null>(null);
  const isInitialMount = useRef(true);
  const isReducedMotionRef = useRef(isReducedMotion);

  useEffect(() => {
    isReducedMotionRef.current = isReducedMotion;
  }, [isReducedMotion]);

  useEffect(() => {
    if (logContainerRef.current && messages && messages.length > 0) {
      const behavior = isInitialMount.current || isReducedMotionRef.current ? "auto" : "smooth";
      isInitialMount.current = false;
      if (typeof logContainerRef.current.scrollTo === "function") {
        logContainerRef.current.scrollTo({
          top: logContainerRef.current.scrollHeight,
          behavior,
        });
      } else {
        logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
      }
    }
  }, [messages?.length, messages?.[messages.length - 1]?.text]);

  const cameraStyle: React.CSSProperties = {
    ...toCameraTransformStyle(camera),
    transition: isReducedMotion ? "none" : "transform 900ms cubic-bezier(.2,.8,.2,1)",
    willChange: isReducedMotion ? "auto" : "transform",
  };

  return (
    <div
      ref={stageRef}
      className="relative w-full h-full overflow-hidden bg-[#111b21] text-white flex flex-col md:flex-row"
      style={{ position: "relative", overflow: "hidden" }}
    >
      {/* 1. Camera Layer */}
      <div
        data-testid="camera-layer"
        className="flex-1 min-w-0 min-h-0 md:h-full flex flex-col overflow-hidden"
        style={cameraStyle}
      >
        {/* Call Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-[#111b21] border-b border-[#202c33] shrink-0 z-10">
          <div className="flex items-center space-x-3 min-w-0">
            <div className="relative flex shrink-0 items-center justify-center">
              {phase === "ringing" && !isReducedMotion && (
                <span
                  className="absolute -inset-1 rounded-full border-2 border-[#00a884] animate-ping motion-reduce:animate-none opacity-75"
                  aria-hidden="true"
                />
              )}
              <div
                className={`relative flex h-10 w-10 items-center justify-center rounded-full bg-[#128C7E] text-white shadow ${
                  phase === "ringing" ? `ring-2 ring-[#00a884]/60 ${isReducedMotion ? "" : "animate-pulse"}` : ""
                }`}
              >
                <User className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm font-semibold text-white truncate">Mum</span>
              <span className="text-xs text-[#8696a0] truncate">
                {phase === "ringing"
                  ? "Incoming WhatsApp voice call…"
                  : `Connected · ${formatElapsed(elapsedSec)}`}
              </span>
            </div>
          </div>

          {phase === "ringing" && (
            <button
              type="button"
              onClick={onAccept}
              aria-label="Accept call"
              data-spot="call-accept"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#00a884] text-white shadow-md transition hover:bg-[#02906f] active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <Phone className="h-5 w-5 fill-current" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Work Area (Children) */}
        <div className="flex-1 w-full min-h-0 relative overflow-auto">
          {children}
        </div>
      </div>

      {/* 2. Overlay Layer (Outside camera layer, screen coordinates, pointer-events none) */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden z-40">
        {spot ? <SpotlightOverlay spot={spot} caption={caption} /> : null}
        <div
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            zIndex: 10000,
          }}
        >
          <GhostCursor x={cursor.x} y={cursor.y} clicking={cursor.clicking} />
        </div>
      </div>

      {/* 3. Call Log */}
      <div
        ref={logContainerRef}
        role="log"
        aria-label="Call messages"
        aria-live="polite"
        className="w-full md:w-80 md:h-full h-44 shrink-0 border-t md:border-t-0 md:border-l border-[#202c33] bg-[#111b21] p-3 overflow-y-auto flex flex-col gap-2 z-20"
      >
        <div className="text-[11px] font-semibold tracking-wider text-[#8696a0] uppercase mb-1">
          Call messages
        </div>
        {messages && messages.length > 0 ? (
          messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex flex-col max-w-[85%] rounded-lg px-3 py-1.5 text-xs shadow-sm ${
                msg.from === "expert"
                  ? "ml-auto bg-[#005c4b] text-white items-start text-left"
                  : "mr-auto bg-[#202c33] text-gray-200 items-start text-left"
              }`}
            >
              <span
                className={`text-[10px] font-bold mb-0.5 ${
                  msg.from === "expert" ? "text-[#25d366]" : "text-[#8696a0]"
                }`}
              >
                {msg.from === "expert" ? "Expert" : "Mum"}
              </span>
              <p className="whitespace-pre-wrap break-words">{msg.text}</p>
            </div>
          ))
        ) : null}
      </div>
    </div>
  );
}

export default ExpertCallStage;
