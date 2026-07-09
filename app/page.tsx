"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LiveBalance } from "@/components/stream/LiveBalance";
import { computeRatePerSecond, computeWithdrawableAmount } from "@/lib/streaming";
import { formatDisplayAmount } from "@/lib/format";
import { contractClient, XLM_TOKEN } from "@/lib/contracts";
import { Spinner } from "@/components/ui/Spinner";
import type { PlatformStats } from "@/types";

const DEMO_STREAM = {
  startTime: Math.floor(Date.now() / 1000) - 18 * 86400,
  cliffTime: Math.floor(Date.now() / 1000) - 18 * 86400,
  endTime: Math.floor(Date.now() / 1000) + 12 * 86400,
  totalAmount: (18_000n * 10n ** 7n).toString(),
  withdrawnAmount: (4_100n * 10n ** 7n).toString(),
};

const STEPS = [
  {
    title: "Create",
    description: "Set a recipient, total amount, and schedule. Add an optional cliff and choose whether the stream is cancelable.",
  },
  {
    title: "Accrue",
    description: "Funds vest continuously, second by second, from start to end. No batch jobs, no waiting for payday.",
  },
  {
    title: "Withdraw",
    description: "Recipients pull whatever has vested at any moment, straight to their wallet. No one else can touch it.",
  },
];

export default function LandingPage() {
  const [stats, setStats] = useState<PlatformStats | null>(null);

  useEffect(() => {
    let cancelled = false;
    contractClient.getPlatformStats().then((result) => {
      if (!cancelled) setStats(result);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const demoWithdrawable = useMemo(
    () => computeWithdrawableAmount(DEMO_STREAM, Math.floor(Date.now() / 1000)).toString(),
    []
  );
  const demoRate = useMemo(() => computeRatePerSecond(DEMO_STREAM), []);
  const demoCap = (BigInt(DEMO_STREAM.totalAmount) - BigInt(DEMO_STREAM.withdrawnAmount)).toString();

  return (
    <div className="flex flex-col gap-24">
      <section className="grid gap-10 pt-6 lg:grid-cols-2 lg:items-center lg:gap-16 lg:pt-16">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-live" />
            Built on Stellar Soroban
          </span>
          <h1 className="mt-5 text-balance text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Stream payments by the second on Stellar
          </h1>
          <p className="mt-5 max-w-lg text-balance text-lg text-muted">
            Employers create payment streams to employees and contractors. Recipients watch their balance
            accrue in real time and withdraw whenever they want — no more waiting for payday.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/streams/new"
              className="rounded-full bg-accent-gradient px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition hover:opacity-90"
            >
              Create a Stream
            </Link>
            <Link
              href="/sending"
              className="rounded-full border border-border px-6 py-3 text-sm font-semibold text-foreground transition hover:border-accent hover:text-accent"
            >
              View My Streams
            </Link>
          </div>
        </div>

        <div className="card relative overflow-hidden p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent-gradient opacity-20 blur-3xl" />
          <div className="relative">
            <div className="mb-6 flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-muted">Live demo</span>
              <span className="rounded-full bg-live/10 px-2 py-0.5 text-[10px] font-semibold text-live">Simulated</span>
            </div>
            <LiveBalance
              withdrawableRaw={demoWithdrawable}
              ratePerSecond={demoRate}
              capRaw={demoCap}
              decimals={XLM_TOKEN.decimals}
              tokenCode={XLM_TOKEN.code}
              label="Contractor payroll stream"
              size="lg"
            />
            <div className="mt-6 grid grid-cols-2 gap-4 border-t border-border pt-6 text-sm">
              <div>
                <div className="text-xs text-muted">Rate</div>
                <div className="tabular mt-1 font-medium text-foreground">
                  {formatDisplayAmount((demoRate * 86400).toFixed(0), XLM_TOKEN.decimals, 2)} XLM / day
                </div>
              </div>
              <div>
                <div className="text-xs text-muted">Total stream</div>
                <div className="tabular mt-1 font-medium text-foreground">
                  {formatDisplayAmount(DEMO_STREAM.totalAmount, XLM_TOKEN.decimals, 0)} XLM
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="card grid grid-cols-1 divide-y divide-border sm:grid-cols-3 sm:divide-y-0 sm:divide-x">
        <StatTile label="Total streams created" value={stats ? stats.totalStreams.toLocaleString() : null} />
        <StatTile
          label="Total streamed"
          value={stats ? `${formatDisplayAmount(stats.totalStreamedUsd, 0, 0)} XLM` : null}
        />
        <StatTile
          label="Value locked"
          value={stats ? `${formatDisplayAmount(stats.totalValueLocked, 0, 0)} XLM` : null}
        />
      </section>

      <section>
        <h2 className="text-center text-2xl font-semibold text-foreground sm:text-3xl">How it works</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <div key={step.title} className="card p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-gradient text-sm font-semibold text-white">
                {index + 1}
              </span>
              <h3 className="mt-4 text-lg font-medium text-foreground">{step.title}</h3>
              <p className="mt-2 text-sm text-muted">{step.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card flex flex-col items-center gap-4 p-10 text-center sm:p-16">
        <h2 className="text-2xl font-semibold text-foreground sm:text-3xl">Ready to stream your first payment?</h2>
        <p className="max-w-md text-sm text-muted">
          Connect a wallet, set a schedule, and your recipient starts accruing funds immediately.
        </p>
        <Link
          href="/streams/new"
          className="mt-2 rounded-full bg-accent-gradient px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition hover:opacity-90"
        >
          Create a Stream
        </Link>
      </section>
    </div>
  );
}

function StatTile({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="flex flex-col items-center gap-2 p-6 text-center">
      <span className="text-xs uppercase tracking-wide text-muted">{label}</span>
      {value ? (
        <span className="tabular text-2xl font-semibold text-foreground">{value}</span>
      ) : (
        <Spinner size="sm" />
      )}
    </div>
  );
}
