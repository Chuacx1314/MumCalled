import React from "react";
import { AlertTriangle } from "lucide-react";

export interface EmergencyAlertBannerProps {
  loss: string | number;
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

function normalizeLoss(loss?: string | number): string {
  if (loss === undefined || loss === null || loss === "") return "RM 0.00";
  if (typeof loss === "number") {
    return `RM ${loss.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
  const trimmed = loss.trim();
  if (!trimmed) return "RM 0.00";
  return trimmed.startsWith("RM") ? trimmed : `RM ${trimmed}`;
}

export const EmergencyAlertBanner: React.FC<EmergencyAlertBannerProps> = ({
  loss,
  countdownSeconds,
}) => {
  const urgency = getAlertUrgency(countdownSeconds);
  const urgencyColor = URGENCY_COLORS[urgency];
  const formattedCountdown = formatGoldenCountdown(countdownSeconds);

  const displayLoss = normalizeLoss(loss);

  return (
    <div
      role="alert"
      className="alert-enter w-full min-h-[64px] bg-[#3b0d11] border-b border-[#ff4d4f66] border-l-4 border-l-[#ff4d4f] px-4 py-3 flex items-center justify-between shrink-0 text-white select-none gap-4"
    >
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
  );
};
