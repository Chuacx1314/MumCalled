import React from "react";
import { toastService, type ToastItem } from "../../services/notificationService";
import { AlertTriangle, AlertCircle, Info, CheckCircle2, X } from "lucide-react";

export const ToastNotificationContainer: React.FC = () => {
  const [toasts, setToasts] = React.useState<ToastItem[]>([]);

  React.useEffect(() => {
    return toastService.subscribe((list) => {
      setToasts(list);
    });
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      role="region"
      aria-label="Notifications"
      className="fixed top-4 right-4 z-[9999] flex flex-col gap-2.5 max-w-sm pointer-events-none"
    >
      {toasts.map((toast) => {
        const isWarn = toast.type === "warning";
        const isErr = toast.type === "error";
        const isInfo = toast.type === "info";

        const borderClass = isWarn
          ? "border-amber-500/50 bg-slate-900/95 shadow-amber-950/30 text-slate-100"
          : isErr
          ? "border-red-500/50 bg-slate-900/95 shadow-red-950/30 text-slate-100"
          : isInfo
          ? "border-cyan-500/50 bg-slate-900/95 shadow-cyan-950/30 text-slate-100"
          : "border-emerald-500/50 bg-slate-900/95 shadow-emerald-950/30 text-slate-100";

        const textAccent = isWarn
          ? "text-amber-400"
          : isErr
          ? "text-red-400"
          : isInfo
          ? "text-cyan-400"
          : "text-emerald-400";

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-xl backdrop-blur-md transition-all duration-300 animate-in fade-in slide-in-from-top-3 ${borderClass}`}
          >
            <div className={`mt-0.5 shrink-0 ${textAccent}`}>
              {isWarn && <AlertTriangle className="w-5 h-5" />}
              {isErr && <AlertCircle className="w-5 h-5" />}
              {isInfo && <Info className="w-5 h-5" />}
              {!isWarn && !isErr && !isInfo && <CheckCircle2 className="w-5 h-5" />}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-semibold tracking-wide uppercase ${textAccent}`}>
                  {toast.title}
                </span>
                <button
                  type="button"
                  onClick={() => toastService.dismiss(toast.id)}
                  className="text-slate-400 hover:text-white transition-colors p-0.5 -mr-1"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-xs text-slate-200 mt-1 leading-relaxed">
                {toast.message}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
};
