import type { BrowserToolType } from "../components/web/MockBrowserModal";
import type { PressureEventItem } from "../services/api";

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
    digits = "0" + cleaned.slice(3);
  } else if (cleaned.startsWith("60") && cleaned.length >= 10) {
    digits = "0" + cleaned.slice(2);
  } else if (cleaned.startsWith("+")) {
    digits = cleaned.slice(1);
  } else {
    digits = cleaned;
  }
  if (/^\d{7,15}$/.test(digits)) {
    return digits;
  }
  return null;
}

export function forwardTarget(
  item: PressureEventItem
): { tool: BrowserToolType; query: string } | null {
  if (!item) return null;

  const content = [item.text, item.subject].filter(Boolean).join(" ");

  const domain = extractDomain(content);
  if (domain) {
    return { tool: "domain_lookup", query: domain };
  }

  const fileName = extractFileName(content);
  if (fileName) {
    return { tool: "file_scan", query: fileName };
  }

  const phone = parsePhoneNumber(item.sender || "");
  if (phone) {
    return { tool: "semak_mule", query: phone };
  }

  return null;
}
