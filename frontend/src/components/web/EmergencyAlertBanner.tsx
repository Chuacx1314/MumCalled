import React from "react";
import { AlertTriangle } from "lucide-react";
import { formatRM } from "../../utils/money";
import {
  GOLDEN_STAGES,
  goldenStageAt,
  TRAINING_CLOCK_NOTE,
} from "../../utils/goldenStages";

export interface EmergencyAlertBannerProps {
  loss: number;
  countdownSeconds: number;
}

type AlertUrgency = "normal" | "high" | "critical";

function getAlertUrgency(seconds: number): AlertUrgency {
  if (seconds >= 1800) return "normal";
  if (seconds >= 600) return "high";
  return "critical";
}

const URGENCY_COLORS: Record<AlertUrgency, string> = {
  normal: "#f5d38a",
  high: "#ffa94d",
  critical: "#ff6b6b",
};

function formatGoldenCountdown(countdownSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(countdownSeconds || 0));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const EmergencyAlertBanner: React.FC<EmergencyAlertBannerProps> = React.memo(
  ({
    loss,
    countdownSeconds,
  }) => {
    const safeCountdown = Number.isFinite(countdownSeconds)
      ? Math.max(0, Math.floor(countdownSeconds))
      : 0;
    const urgency = getAlertUrgency(safeCountdown);
    const urgencyColor = URGENCY_COLORS[urgency];
    const formattedCountdown = formatGoldenCountdown(safeCountdown);
    const currentStage = goldenStageAt(safeCountdown);
    const currentIndex = GOLDEN_STAGES.findIndex((s) => s.id === currentStage.id);

    const safeLoss = Number.isFinite(loss) ? Math.max(0, loss) : 0;
    const displayLoss = formatRM(safeLoss);

    return (
      <div
        role="alert"
        aria-atomic="false"
        className="alert-enter w-full bg-[#3b0d11] border-b border-[#ff4d4f66] border-l-4 border-l-[#ff4d4f] px-4 py-3 flex flex-col gap-2 shrink-0 text-white select-none"
      >
        <div className="flex items-center justify-between gap-4">
          {/* Left side */}
          <div className="flex items-center space-x-3 min-w-0">
            <AlertTriangle
              className="h-5 w-5 text-[#ff6b6b] shrink-0"
              style={{ width: "20px", height: "20px" }}
              aria-hidden="true"
            />
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-bold tracking-[0.12em] text-[#ff9b9b] leading-tight uppercase">
                FRAUDULENT TRANSFER
              </span>
              <span
                data-testid="alert-loss"
                title={displayLoss}
                className="text-[24px] font-[800] tabular-nums text-[#ffffff] leading-tight truncate"
              >
                {displayLoss}
              </span>
            </div>
          </div>

          {/* Right side */}
          <div className="flex flex-col items-end shrink-0">
            <span className="text-[11px] font-bold uppercase text-[#ff9b9b] leading-tight">
              Golden window
            </span>
            <span
              data-testid="alert-countdown"
              data-urgency={urgency}
              aria-live="off"
              aria-label={`${formattedCountdown} remaining`}
              className="font-mono text-[22px] font-bold tabular-nums leading-tight"
              style={{
                color: urgencyColor,
                transition: "color 600ms ease",
              }}
            >
              {formattedCountdown}
            </span>
          </div>
        </div>

        {/* Training clock note and progress markers */}
        <div className="flex flex-col gap-1.5 pt-1.5 border-t border-[#ff4d4f33]">
          <div className="flex items-center justify-end">
            <span className="text-[10px] text-[#ff9b9b]/70 text-right">
              {TRAINING_CLOCK_NOTE}
            </span>
          </div>

          {/* Row of markers */}
          <div
            role="group"
            aria-label="Golden window stage progress"
            className="flex items-center gap-1.5 w-full"
          >
            {GOLDEN_STAGES.map((stage, idx) => {
              const isCurrent = stage.id === currentStage.id;
              const isPast = idx < currentIndex;
              return (
                <div
                  key={stage.id}
                  data-testid="golden-stage-marker"
                  aria-label={`Stage ${idx + 1} of ${GOLDEN_STAGES.length}`}
                  aria-current={isCurrent ? "step" : undefined}
                  className={`h-1.5 flex-1 rounded-full transition-colors duration-300 ${
                    isCurrent
                      ? "bg-[#ffa94d]"
                      : isPast
                      ? "bg-[#ff6b6b]/50"
                      : "bg-white/15"
                  }`}
                />
              );
            })}
          </div>
        </div>
      </div>
    );
  }
);

EmergencyAlertBanner.displayName = "EmergencyAlertBanner";
