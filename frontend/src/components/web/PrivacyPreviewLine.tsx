import type { PrivacyPreview } from "../../services/api";

// The privacy preview for the helper's latest typed message: the index of that
// message in the transcript, the text as typed, and what the AI received.
export interface PendingPrivacyPreview extends PrivacyPreview {
  index: number;
  typed: string;
}

// Returns the preview only when it belongs to the helper's most recent sent message
// and the masked text differs from what was typed. Otherwise returns null.
export function getVisiblePrivacyPreview(
  pending: PendingPrivacyPreview | null,
  transcript: ReadonlyArray<{ sender: string }>
): PendingPrivacyPreview | null {
  // Reason 1: no preview was received for the latest send (none sent, or cleared on send).
  if (!pending) return null;
  let latestUser = -1;
  for (let i = transcript.length - 1; i >= 0; i--) {
    if (transcript[i].sender === "user") {
      latestUser = i;
      break;
    }
  }
  // Reason 2: the preview is for an earlier message, so a newer send has superseded it.
  if (pending.index !== latestUser) return null;
  // Reason 3: nothing was masked, so the AI received exactly what was typed.
  if (pending.masked_text === pending.typed) return null;
  return pending;
}

interface PrivacyPreviewLineProps {
  maskedText: string;
  maskedBy?: string | null;
}

export function PrivacyPreviewLine({ maskedText, maskedBy }: PrivacyPreviewLineProps) {
  return (
    <div
      data-testid="privacy-preview"
      className="max-w-[85%] text-[11px] text-gray-400 leading-snug"
    >
      <span>Sent to AI as: </span>
      <span className="font-mono text-gray-100 break-all">{maskedText}</span>
      {maskedBy && (
        <span className="ml-1 inline-block rounded bg-black/30 border border-white/10 px-1 py-px text-[10px] text-gray-400">
          masked by {maskedBy}
        </span>
      )}
    </div>
  );
}
