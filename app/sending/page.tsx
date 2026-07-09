"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useWallet } from "@/hooks/useWallet";
import { useStreams } from "@/hooks/useStreams";
import { StreamCard } from "@/components/stream/StreamCard";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Spinner } from "@/components/ui/Spinner";
import { computeStreamedAmount } from "@/lib/streaming";
import { formatDisplayAmount } from "@/lib/format";

export default function SendingPage() {
  const { isConnected, publicKey, connect } = useWallet();
  const { streams, isLoading, error, refetch } = useStreams("sender", publicKey);

  const outgoingByToken = useMemo(() => {
    const now = Math.floor(Date.now() / 1000);
    const totals = new Map<string, { code: string; decimals: number; remaining: bigint }>();

    for (const stream of streams) {
      if (stream.status === "canceled" || stream.status === "completed") continue;
      const vested = computeStreamedAmount(stream, now);
      const remaining = BigInt(stream.totalAmount) - vested;
      const key = stream.token.code;
      const existing = totals.get(key);
      totals.set(key, {
        code: stream.token.code,
        decimals: stream.token.decimals,
        remaining: (existing?.remaining ?? 0n) + (remaining > 0n ? remaining : 0n),
      });
    }

    return Array.from(totals.values());
  }, [streams]);

  if (!isConnected) {
    return (
      <EmptyState
        title="Connect your wallet"
        description="Connect a Stellar wallet to see the payment streams you're sending."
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">Streams I&apos;m sending</h1>
          <p className="mt-1 text-sm text-muted">Payment streams where you&apos;re the sender.</p>
        </div>
        <Link
          href="/streams/new"
          className="rounded-full bg-accent-gradient px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90"
        >
          Create a Stream
        </Link>
      </div>

      {outgoingByToken.length > 0 && (
        <div className="card p-5">
          <div className="text-xs text-muted">Total outgoing commitment (unvested)</div>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
            {outgoingByToken.map((t) => (
              <span key={t.code} className="tabular text-xl font-semibold text-foreground">
                {formatDisplayAmount(t.remaining, t.decimals)} <span className="text-sm font-normal text-muted">{t.code}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {isLoading && streams.length === 0 ? (
        <div className="flex justify-center py-16">
          <Spinner size="lg" />
        </div>
      ) : error ? (
        <ErrorState message={error} onRetry={refetch} />
      ) : streams.length === 0 ? (
        <EmptyState
          title="No streams yet"
          description="Streams you create will show up here once they're on-chain."
          action={
            <Link
              href="/streams/new"
              className="rounded-full bg-accent-gradient px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
            >
              Create your first stream
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {streams.map((stream) => (
            <StreamCard key={stream.id} stream={stream} viewerRole="sender" onRefresh={refetch} />
          ))}
        </div>
      )}
    </div>
  );
}
