export type NotificationType = "warning" | "error" | "info" | "success";

export interface ToastItem {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  timestamp: number;
}

type NotificationListener = (toasts: ToastItem[]) => void;

class NotificationService {
  private toasts: ToastItem[] = [];
  private listeners: Set<NotificationListener> = new Set();
  private lastNotifiedKey: string = "";
  private lastNotifiedTime: number = 0;

  public subscribe(listener: NotificationListener): () => void {
    this.listeners.add(listener);
    listener([...this.toasts]);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const copy = [...this.toasts];
    this.listeners.forEach((fn) => fn(copy));
  }

  public notify(type: NotificationType, title: string, message: string, durationMs: number = 6000): void {
    // Deduplicate identical notifications within 3 seconds to avoid UI spam
    const key = `${type}:${title}:${message}`;
    const now = Date.now();
    if (key === this.lastNotifiedKey && now - this.lastNotifiedTime < 3000) {
      return;
    }
    this.lastNotifiedKey = key;
    this.lastNotifiedTime = now;

    const id = `toast-${now}-${Math.random().toString(36).slice(2, 7)}`;
    const item: ToastItem = { id, type, title, message, timestamp: now };

    // Keep at most 3 simultaneous toasts
    this.toasts = [item, ...this.toasts.slice(0, 2)];
    this.emit();

    if (durationMs > 0) {
      setTimeout(() => {
        this.dismiss(id);
      }, durationMs);
    }
  }

  public warning(title: string, message: string, durationMs: number = 6000): void {
    this.notify("warning", title, message, durationMs);
  }

  public error(title: string, message: string, durationMs: number = 7000): void {
    this.notify("error", title, message, durationMs);
  }

  public info(title: string, message: string, durationMs: number = 5000): void {
    this.notify("info", title, message, durationMs);
  }

  public success(title: string, message: string, durationMs: number = 4000): void {
    this.notify("success", title, message, durationMs);
  }

  public dismiss(id: string): void {
    this.toasts = this.toasts.filter((t) => t.id !== id);
    this.emit();
  }
}

export const toastService = new NotificationService();
