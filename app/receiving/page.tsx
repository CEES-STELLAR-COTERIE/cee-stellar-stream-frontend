"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useWallet } from "@/hooks/useWallet";
import { useStreams } from "@/hooks/useStreams";
import { contractClient } from "@/lib/contracts";
import { StreamCard } from "@/components/stream/StreamCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Spinner } from "@/components/ui/Spinner";
import { computeWithdrawableAmount } from "@/lib/streaming";
import { formatDisplayAmount } from "@/lib/format";

export default function ReceivingPage() {
  const { isConnected, publicKey, connect } = useWallet();
  const { streams, isLoading, error, refetch } = useStreams("recipient", publicKey);
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  const [isWithdrawingAll, setIsWithdrawingAll] = useState(false);
  const [withdrawAllError, setWithdrawAllError] = useState<string | null>(null);

  useEffect(() => {
    const interval = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(interval);
  }, []);

  const withdrawableByToken = useMemo(() => {
    const totals = new Map<string, { code: string; decimals: number; amount: bigint }>();

    for (const stream of streams) {
      const amount = computeWithdrawableAmount(stream, now);
      if (amount <= 0n) continue;
      const existing = totals.get(stream.token.code);
      totals.set(stream.token.code, {
        code: stream.token.code,
        decimals: stream.token.decimals,
        amount: (existing?.amount ?? 0n) + amount,
      });
    }

    return Array.from(totals.values());
  }, [streams, now]);

  const hasWithdrawable = withdrawableByToken.some((t) => t.amount > 0n);

  async function handleWithdrawAll() {
    if (!publicKey) return;
    setIsWithdrawingAll(true);
    setWithdrawAllError(null);

    try {
      for (const stream of streams) {
        const withdrawable = await contractClient.getWithdrawable(stream.id);
        if (BigInt(withdrawable) > 0n) {
          await contractClient.withdraw(stream.id, withdrawable, publicKey);
        }
      }
      await refetch();
    } catch (err) {
      setWithdrawAllError(err instanceof Error ? err.message : "Some withdrawals failed. Please try again.");
    } finally {
      setIsWithdrawingAll(false);
    }
  }

  if (!isConnected) {
    return (
      <EmptyState
        title="Connect your wallet"
        description="Connect a Stellar wallet to see the payment streams you're receiving."
        action={
          <button
            onClick={() => connect().catch(() => undefined)}
            className="rounded-full bg-accent-gradient px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Connect Wallet
          </button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">Streams I&apos;m receiving</h1>
        <p className="mt-1 text-sm text-muted">Payment streams where you&apos;re the recipient.</p>
      </div>

      {withdrawableByToken.length > 0 && (
        <div className="card flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <div className="text-xs text-muted">Total withdrawable across all streams</div>
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
              {withdrawableByToken.map((t) => (
                <span key={t.code} className="tabular text-xl font-semibold text-foreground">
                  {formatDisplayAmount(t.amount, t.decimals)} <span className="text-sm font-normal text-muted">{t.code}</span>
                </span>
              ))}
            </div>
          </div>
          <button
            onClick={handleWithdrawAll}
            disabled={!hasWithdrawable || isWithdrawingAll}
            className="flex items-center gap-2 rounded-full bg-accent-gradient px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isWithdrawingAll && <Spinner size="sm" className="border-white/30 border-t-white" />}
            {isWithdrawingAll ? "Withdrawing…" : "Withdraw All"}
          </button>
        </div>
      )}
      {withdrawAllError && <p className="text-sm text-danger">{withdrawAllError}</p>}

      {isLoading && streams.length === 0 ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : streams.length === 0 ? (
        <EmptyState
          title="No streams yet"
          description="When someone starts a payment stream to your wallet, it&apos;ll show up here."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {streams.map((stream) => (
            <StreamCard key={stream.id} stream={stream} viewerRole="recipient" onRefresh={refetch} />
          ))}
        </div>
      )}

      {!isLoading && streams.length > 0 && (
        <p className="text-center text-xs text-muted">
          Looking for a specific stream? <Link href="/sending" className="text-accent hover:underline">Check what you&apos;re sending</Link> too.
        </p>
      )}
    </div>
  );
}
