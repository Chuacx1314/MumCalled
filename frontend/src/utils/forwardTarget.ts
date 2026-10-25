import type { PressureEventItem } from "../services/api";

export type ForwardTarget = {
  tool: "semak_mule" | "domain_lookup" | "file_scan";
  query: string;
  category?: "phone_number" | "bank_account";
};

const DOMAIN_REGEX =
  /(?<!@)\b((?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\.)+(?:com|net|org|edu|gov|mil|biz|info|mobi|name|aero|asia|jobs|museum|co|io|ai|me|tv|cc|top|xyz|club|site|online|tech|store|app|dev|pro|vip|my)(?:\.[a-zA-Z]{2})?)(?::\d+)?(?:[/?#][^\s<>"]*)?\b/i;

const FILE_REGEX =
  /\b([a-zA-Z0-9_.\-]+\.(?:zip|apk|pdf|exe|vbs|rar|7z|tar|gz|iso|dmg|msi|bat|cmd|scr|bin|doc|docx|xls|xlsx|ppt|pptx))\b/i;

function extractDomain(text: string): string | null {
  const urlMatch = text.match(/https?:\/\/[^\s<>"]+/i);
  if (urlMatch) {
    const raw = urlMatch[0].replace(/[.,!?;:)\]}>"']+$/, "");
    try {
      const parsed = new URL(raw);
      if (parsed.hostname) return parsed.hostname.toLowerCase();
    } catch {
      const withoutScheme = raw.replace(/^https?:\/\//i, "");
      const host = withoutScheme.split(/[/?#:]/)[0];
      if (host) return host.toLowerCase();
    }
  }

  const domainMatch = text.match(DOMAIN_REGEX);
  if (domainMatch && domainMatch[1]) {
    return domainMatch[1].toLowerCase();
  }

  return null;
}

function extractFileName(text: string): string | null {
  const match = text.match(FILE_REGEX);
  return match ? match[1] : null;
}

function parsePhoneNumber(sender: string): string | null {
  const trimmed = sender.trim();
  if (!trimmed || !/^\+?[\d\s\-().]+$/.test(trimmed)) {
    return null;
  }
  const cleaned = trimmed.replace(/[\s\-().]/g, "");
  let digits: string;
  if (cleaned.startsWith("+60")) {
    const rest = cleaned.slice(3);
    digits = rest.startsWith("0") ? rest : "0" + rest;
  } else if (cleaned.startsWith("60") && cleaned.length >= 9) {
    const rest = cleaned.slice(2);
    digits = rest.startsWith("0") ? rest : "0" + rest;
  } else if (cleaned.startsWith("0")) {
    digits = cleaned;
  } else {
    return null;
  }
  if (/^\d{8,15}$/.test(digits)) {
    return digits;
  }
  return null;
}

export function forwardTargets(item: PressureEventItem): ForwardTarget[] {
  if (!item) return [];

  const targets: ForwardTarget[] = [];
  const content = [item.text, item.subject].filter(Boolean).join(" ");

  const phone = parsePhoneNumber(item.sender || "");
  if (phone) {
    targets.push({
      tool: "semak_mule",
      query: phone,
      category: "phone_number",
    });
  }

  const domain = extractDomain(content);
  if (domain) {
    targets.push({
      tool: "domain_lookup",
      query: domain,
    });
  }

  const fileName = extractFileName(content);
  if (fileName) {
    targets.push({
      tool: "file_scan",
      query: fileName,
    });
  }

  return targets;
}

export function forwardTarget(item: PressureEventItem): ForwardTarget | null {
  return forwardTargets(item)[0] ?? null;
}
