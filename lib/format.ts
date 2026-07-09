import { format, formatDistanceToNowStrict } from "date-fns";

/**
 * Converts an integer amount string (smallest token unit) into a human decimal
 * string, always rounding DOWN. Used everywhere a balance is displayed so we
 * never show more than a user can actually withdraw.
 */
export function formatTokenAmount(
  raw: string | bigint,
  decimals: number,
  displayDecimals = decimals
): string {
  const value = typeof raw === "bigint" ? raw : BigInt(raw || "0");
  const negative = value < 0n;
  const abs = negative ? -value : value;

  const divisor = 10n ** BigInt(decimals);
  const whole = abs / divisor;
  const fraction = abs % divisor;

  const fractionStr = fraction.toString().padStart(decimals, "0");
  const truncatedFraction = fractionStr.slice(0, Math.max(displayDecimals, 0));

  const wholeStr = whole.toString();
  const sign = negative ? "-" : "";

  if (displayDecimals <= 0) {
    return `${sign}${wholeStr}`;
  }

  return `${sign}${wholeStr}.${truncatedFraction.padEnd(displayDecimals, "0")}`;
}

/** Adds thousands separators to a formatted (already-decimal) amount string. */
export function withThousandsSeparators(amount: string): string {
  const negative = amount.startsWith("-");
  const unsigned = negative ? amount.slice(1) : amount;
  const [whole, fraction] = unsigned.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${grouped}${fraction !== undefined ? `.${fraction}` : ""}`;
}

export function formatDisplayAmount(
  raw: string | bigint,
  decimals: number,
  displayDecimals = Math.min(decimals, 7)
): string {
  return withThousandsSeparators(formatTokenAmount(raw, decimals, displayDecimals));
}

/** Parses a human-entered decimal string into the token's smallest integer unit. */
export function parseTokenAmount(input: string, decimals: number): bigint {
  const trimmed = input.trim();
  if (!trimmed) return 0n;

  const negative = trimmed.startsWith("-");
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [wholePart = "0", fractionPart = ""] = unsigned.split(".");

  const paddedFraction = fractionPart.slice(0, decimals).padEnd(decimals, "0");
  const digits = `${wholePart || "0"}${paddedFraction}`.replace(/^0+(?=\d)/, "");

  const value = BigInt(digits || "0");
  return negative ? -value : value;
}

export function truncateAddress(address: string, lead = 4, trail = 4): string {
  if (!address || address.length <= lead + trail + 3) return address;
  return `${address.slice(0, lead)}...${address.slice(-trail)}`;
}

export function formatDate(unixSeconds: number): string {
  return format(new Date(unixSeconds * 1000), "MMM d, yyyy 'at' h:mm a");
}

export function formatShortDate(unixSeconds: number): string {
  return format(new Date(unixSeconds * 1000), "MMM d, yyyy");
}

export function formatRelativeTime(unixSeconds: number): string {
  return formatDistanceToNowStrict(new Date(unixSeconds * 1000), { addSuffix: true });
}

export function formatDuration(seconds: number): string {
  if (seconds <= 0) return "0 seconds";

  const units: [string, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
    ["second", 1],
  ];

  const parts: string[] = [];
  let remaining = Math.floor(seconds);

  for (const [label, unitSeconds] of units) {
    const count = Math.floor(remaining / unitSeconds);
    if (count > 0) {
      parts.push(`${count} ${label}${count === 1 ? "" : "s"}`);
      remaining -= count * unitSeconds;
    }
    if (parts.length === 2) break;
  }

  return parts.length > 0 ? parts.join(", ") : "less than a second";
}

export function formatPercent(fraction: number, digits = 1): string {
  return `${(Math.max(0, Math.min(1, fraction)) * 100).toFixed(digits)}%`;
}
