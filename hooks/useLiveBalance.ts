"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { LiveBalanceState, Stream } from "@/types";
import { contractClient } from "@/lib/contracts";
import { computeRatePerSecond, computeStreamedAmount, computeTimeProgress, computeWithdrawableAmount } from "@/lib/streaming";
import { estimateCurrentLedgerTime } from "@/lib/stellar";

const TICK_MS = 1000;
const RESYNC_MS = 30_000;

interface UseLiveBalanceResult extends LiveBalanceState {
  stream: Stream | null;
  isLoading: boolean;
  error: string | null;
  /** Forces an immediate on-chain resync, e.g. right after a withdraw so the ticking value snaps to the true post-withdrawal balance. */
  resync: () => Promise<void>;
}

const EMPTY_BALANCE: LiveBalanceState = {
  withdrawable: "0",
  progress: 0,
  isComplete: false,
  isPastCliff: false,
  ratePerSecond: 0,
  lastSyncedAt: 0,
};

/**
 * The signature real-time counter. Fetches the stream + a chain time anchor
 * once, then ticks every second by extrapolating wall-clock time forward
 * from that anchor (Stellar ledgers close roughly every 5s, so we can't just
 * poll every second - we estimate between syncs). Every 30s it re-fetches
 * both the stream and a fresh anchor to correct any drift and to notice
 * withdrawals/cancellations. All amount math goes through lib/streaming.ts
 * so this can never show more than the contract would actually pay out.
 */
export function useLiveBalance(streamId: string | null): UseLiveBalanceResult {
  const [stream, setStream] = useState<Stream | null>(null);
  const [balance, setBalance] = useState<LiveBalanceState>(EMPTY_BALANCE);
  const [isLoading, setIsLoading] = useState(!!streamId);
  const [error, setError] = useState<string | null>(null);

  const anchorRef = useRef<{ time: number; wallClockMs: number } | null>(null);
  const streamRef = useRef<Stream | null>(null);

  const recomputeTick = useCallback(() => {
    const current = streamRef.current;
    const anchor = anchorRef.current;
    if (!current || !anchor) return;

    const estimatedNow = estimateCurrentLedgerTime(anchor.time, anchor.wallClockMs);

    const withdrawable = computeWithdrawableAmount(current, estimatedNow);
    const vested = computeStreamedAmount(current, estimatedNow);
    const total = BigInt(current.totalAmount);

    setBalance({
      withdrawable: withdrawable.toString(),
      progress: computeTimeProgress(current, estimatedNow),
      isComplete: vested >= total,
      isPastCliff: estimatedNow >= current.cliffTime,
      ratePerSecond: computeRatePerSecond(current),
      lastSyncedAt: anchor.time,
    });
  }, []);

  const resync = useCallback(async () => {
    if (!streamId) return;
    try {
      const [freshStream, anchor] = await Promise.all([contractClient.getStream(streamId), contractClient.getLedgerAnchor()]);

      if (!freshStream) {
        setError("Stream not found.");
        return;
      }

      streamRef.current = freshStream;
      anchorRef.current = { time: anchor.time, wallClockMs: Date.now() };
      setStream(freshStream);
      setError(null);
      recomputeTick();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to sync stream balance.");
    }
  }, [streamId, recomputeTick]);

  useEffect(() => {
    if (!streamId) {
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    setIsLoading(true);
    (async () => {
      await resync();
      if (!cancelled) setIsLoading(false);
    })();

    const tickInterval = setInterval(recomputeTick, TICK_MS);
    const resyncInterval = setInterval(() => void resync(), RESYNC_MS);

    return () => {
      cancelled = true;
      clearInterval(tickInterval);
      clearInterval(resyncInterval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamId]);

  return { ...balance, stream, isLoading, error, resync };
}
