// Safe JSON access to localStorage. Storage can be blocked, full, or hold corrupt JSON,
// and none of that may break the page, so every access is wrapped.

export function readJson<T>(key: string): T | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (err) {
    console.warn(`Failed to read ${key} from localStorage:`, err);
    return null;
  }
}

export function writeJson(key: string, value: unknown): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (err) {
    console.warn(`Failed to write ${key} to localStorage:`, err);
    return false;
  }
}

export function removeItem(key: string): void {
  try {
    if (typeof localStorage !== "undefined") localStorage.removeItem(key);
  } catch (err) {
    console.warn(`Failed to remove ${key} from localStorage:`, err);
  }
}
