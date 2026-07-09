"use client";

import { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import { formatTokenAmount, withThousandsSeparators } from "@/lib/format";
import { Spinner } from "@/components/ui/Spinner";

interface LiveBalanceProps {
  /** Authoritative withdrawable amount (smallest token unit) as of the last recompute tick. Resets the animation baseline whenever it changes. */
  withdrawableRaw: string;
  /** Smallest-unit-per-second accrual rate, used only to animate smoothly between authoritative ticks. */
  ratePerSecond: number;
  /** Upper bound (smallest token unit) the balance can never exceed, e.g. total minus already withdrawn - guards against overshoot if a tab was backgrounded. */
  capRaw?: string;
  decimals: number;
  tokenCode: string;
  isLoading?: boolean;
  label?: string;
  size?: "md" | "lg";
  className?: string;
}

/**
 * Renders a balance that visibly ticks upward every animation frame between
 * the once-a-second authoritative recomputes performed by useLiveBalance.
 * Because the underlying vesting schedule is linear, interpolating
 * baseline + rate * elapsedSeconds between ticks is mathematically exact,
 * not an approximation - we still floor at the token's smallest unit and
 * clamp to `capRaw` so the display can never claim more than the contract
 * would actually pay out.
 */
export function LiveBalance({
  withdrawableRaw,
  ratePerSecond,
  capRaw,
  decimals,
  tokenCode,
  isLoading = false,
  label = "Withdrawable balance",
  size = "lg",
  className,
}: LiveBalanceProps) {
  const baselineRef = useRef({ value: Number(withdrawableRaw || "0"), anchorMs: Date.now() });
  const [displayRaw, setDisplayRaw] = useState(baselineRef.current.value);

  useEffect(() => {
    baselineRef.current = { value: Number(withdrawableRaw || "0"), anchorMs: Date.now() };
  }, [withdrawableRaw]);

  useEffect(() => {
    const capNumber = capRaw !== undefined ? Number(capRaw) : Number.POSITIVE_INFINITY;
    let rafId: number;

    const frame = () => {
      const { value, anchorMs } = baselineRef.current;
      const elapsedSeconds = (Date.now() - anchorMs) / 1000;
      const projected = value + ratePerSecond * elapsedSeconds;
      const clamped = Math.max(0, Math.min(projected, capNumber));
      setDisplayRaw(Math.floor(clamped));
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [ratePerSecond, capRaw]);

  const formatted = withThousandsSeparators(formatTokenAmount(BigInt(Math.max(0, Math.trunc(displayRaw))), decimals, decimals));
  const [wholePart, fractionPart] = formatted.split(".");

  return (
    <div className={clsx("flex flex-col", className)}>
      <div className="flex items-center gap-2 text-sm text-muted">
        {label}
        {isLoading && <Spinner size="sm" />}
        {ratePerSecond > 0 && !isLoading && <span className="h-1.5 w-1.5 animate-pulse-live rounded-full bg-live" />}
      </div>
      <div
        className={clsx(
          "tabular flex items-baseline gap-2 font-mono font-semibold text-foreground",
          size === "lg" ? "mt-2 text-4xl sm:text-6xl" : "mt-1 text-2xl"
        )}
      >
        <span>
          {wholePart}
          {fractionPart && <span className="text-muted">.{fractionPart}</span>}
        </span>
        <span className={clsx("font-sans font-medium text-muted", size === "lg" ? "text-lg sm:text-2xl" : "text-sm")}>
          {tokenCode}
        </span>
      </div>
    </div>
  );
}
