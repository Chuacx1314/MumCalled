// Fraud hotline numbers for the banks the app knows (same numbers as the backend hotline map).
// A bank not in this list has no known number, so the UI shows none.
const FRAUD_LINES: Array<{ bank: string; number: string }> = [
  { bank: "maybank", number: "03-5891 4744" },
  { bank: "cimb", number: "03-6204 7788" },
];

export function fraudLineFor(bankName?: string): string | undefined {
  if (!bankName) return undefined;
  const lower = bankName.toLowerCase();
  return FRAUD_LINES.find((line) => lower.includes(line.bank))?.number;
}
