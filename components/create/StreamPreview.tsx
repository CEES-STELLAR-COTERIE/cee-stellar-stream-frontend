"use client";

import { computeRatePerSecond } from "@/lib/streaming";
import { formatDisplayAmount, formatDuration, parseTokenAmount } from "@/lib/format";
import type { Token } from "@/types";

interface StreamPreviewProps {
  amount: string;
  token: Token;
  startTime: number;
  endTime: number;
}

export function StreamPreview({ amount, token, startTime, endTime }: StreamPreviewProps) {
  const rawAmount = parseTokenAmount(amount, token.decimals);
  const validDuration = endTime > startTime;
  const validAmount = rawAmount > 0n;

  if (!validAmount || !validDuration) {
    return (
      <div className="card border-dashed p-5 text-sm text-muted">
        Enter an amount and a valid schedule to preview the streaming rate.
      </div>
    );
  }

  const ratePerSecond = computeRatePerSecond({ startTime, endTime, totalAmount: rawAmount.toString() });
  const ratePerDay = ratePerSecond * 86400;
  const ratePerHour = ratePerSecond * 3600;

  return (
    <div className="card bg-accent/5 p-5">
      <p className="text-sm text-foreground">
        This stream will pay out{" "}
        <span className="font-semibold text-accent">
          {formatDisplayAmount(ratePerDay.toFixed(0), token.decimals, 4)} {token.code} per day
        </span>
        , over {formatDuration(endTime - startTime)}.
      </p>

      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-4 text-sm">
        <RateStat label="Per second" value={ratePerSecond} token={token} displayDecimals={token.decimals} />
        <RateStat label="Per hour" value={ratePerHour} token={token} displayDecimals={2} />
        <RateStat label="Per day" value={ratePerDay} token={token} displayDecimals={2} />
      </div>
    </div>
  );
}

function RateStat({
  label,
  value,
  token,
  displayDecimals,
}: {
  label: string;
  value: number;
  token: Token;
  displayDecimals: number;
}) {
  return (
    <div>
      <div className="text-xs text-muted">{label}</div>
      <div className="tabular mt-1 font-medium text-foreground">
        {formatDisplayAmount(value.toFixed(0), token.decimals, displayDecimals)}
      </div>
    </div>
  );
}
