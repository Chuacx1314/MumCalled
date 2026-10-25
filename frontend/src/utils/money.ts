export function formatRM(n: number): string {
  const safe = Number.isFinite(n) ? n : 0;
  return `RM ${safe.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}
