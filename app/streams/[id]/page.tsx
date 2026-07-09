"use client";

import Link from "next/link";
import { useLiveBalance } from "@/hooks/useLiveBalance";
import { useWallet } from "@/hooks/useWallet";
import { StreamStatusBadge } from "@/components/stream/StreamStatusBadge";
import { StreamTimeline } from "@/components/stream/StreamTimeline";
import { StreamProgress } from "@/components/stream/StreamProgress";
import { LiveBalance } from "@/components/stream/LiveBalance";
import { WithdrawButton } from "@/components/stream/WithdrawButton";
import { CancelButton } from "@/components/stream/CancelButton";
import { CopyButton } from "@/components/ui/CopyButton";
import { ErrorState } from "@/components/ui/ErrorState";
import { Spinner } from "@/components/ui/Spinner";
import { formatDate, formatDisplayAmount, formatDuration, truncateAddress } from "@/lib/format";
import { computeRatePerDay } from "@/lib/streaming";
import { explorerAccountUrl, explorerTxUrl } from "@/lib/stellar";

export default function StreamDetailPage({ params }: { params: { id: string } }) {
  const { publicKey, network } = useWallet();
  const live = useLiveBalance(params.id);

  if (live.isLoading && !live.stream) {
    return (
      <div className="flex justify-center py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!live.stream) {
    return <ErrorState message={live.error ?? "This stream doesn't exist or couldn't be loaded."} onRetry={() => live.resync()} />;
  }

  const stream = live.stream;
  const isRecipient = publicKey === stream.recipient;
  const isSender = publicKey === stream.sender;
  const capRaw = (BigInt(stream.totalAmount) - BigInt(stream.withdrawnAmount)).toString();
  const ratePerDay = computeRatePerDay(stream);
  const canCancel = isSender && stream.cancelable && ["active", "cliff", "scheduled"].includes(stream.status);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={isRecipient ? "/receiving" : "/sending"} className="text-sm text-muted hover:text-foreground">
          ← Back to streams
        </Link>
        <div className="flex items-center gap-2">
          <StreamStatusBadge status={stream.status} />
          <span className="font-mono text-xs text-muted">{stream.id}</span>
        </div>
      </div>

      <StreamTimeline stream={stream} />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-6">
          <div className="card p-6 sm:p-8">
            <LiveBalance
              withdrawableRaw={live.withdrawable}
              ratePerSecond={live.ratePerSecond}
              capRaw={capRaw}
              decimals={stream.token.decimals}
              tokenCode={stream.token.code}
              isLoading={live.isLoading}
              label={isRecipient ? "Your withdrawable balance" : "Recipient's withdrawable balance"}
              size="lg"
            />

            {!live.isPastCliff && (
              <p className="mt-4 rounded-lg bg-warn/10 px-3 py-2 text-xs text-warn">
                Funds are accruing but locked until the cliff on {formatDate(stream.cliffTime)}.
              </p>
            )}

            {(isRecipient || canCancel) && (
              <div className="mt-6 flex flex-col gap-3 border-t border-border pt-6 sm:flex-row">
                {isRecipient && <WithdrawButton stream={stream} onWithdrawn={() => live.resync()} />}
                {canCancel && <CancelButton stream={stream} onCanceled={() => live.resync()} />}
              </div>
            )}
          </div>

          <StreamProgress stream={stream} withdrawableRaw={live.withdrawable} progress={live.progress} />
        </div>

        <div className="card flex flex-col gap-5 p-6">
          <h3 className="text-sm font-medium text-foreground">Details</h3>

          <DetailRow label="Sender">
            <AddressValue address={stream.sender} network={network} />
          </DetailRow>
          <DetailRow label="Recipient">
            <AddressValue address={stream.recipient} network={network} />
          </DetailRow>
          <DetailRow label="Token">
            <span className="text-sm text-foreground">{stream.token.code}</span>
          </DetailRow>
          <DetailRow label="Total amount">
            <span className="tabular text-sm text-foreground">
              {formatDisplayAmount(stream.totalAmount, stream.token.decimals)} {stream.token.code}
            </span>
          </DetailRow>
          <DetailRow label="Rate">
            <span className="tabular text-sm text-foreground">
              {formatDisplayAmount(ratePerDay.toFixed(0), stream.token.decimals, 2)} {stream.token.code} / day
            </span>
          </DetailRow>
          <DetailRow label="Duration">
            <span className="text-sm text-foreground">{formatDuration(stream.endTime - stream.startTime)}</span>
          </DetailRow>
          <DetailRow label="Cancelable">
            <span className="text-sm text-foreground">{stream.cancelable ? "Yes" : "No"}</span>
          </DetailRow>
          <DetailRow label="Created">
            <span className="text-sm text-foreground">{formatDate(stream.createdAt)}</span>
          </DetailRow>
          <DetailRow label="Transaction">
            <a
              href={explorerTxUrl(network, stream.txHash)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-sm text-accent hover:underline"
            >
              {truncateAddress(stream.txHash, 6, 6)}
              <ExternalIcon />
            </a>
          </DetailRow>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3 last:border-0 last:pb-0">
      <span className="text-xs text-muted">{label}</span>
      {children}
    </div>
  );
}

function AddressValue({ address, network }: { address: string; network: Parameters<typeof explorerAccountUrl>[0] }) {
  return (
    <div className="flex items-center gap-1">
      <a
        href={explorerAccountUrl(network, address)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-1 font-mono text-sm text-foreground hover:text-accent"
      >
        {truncateAddress(address)}
        <ExternalIcon />
      </a>
      <CopyButton value={address} label="Copy address" />
    </div>
  );
}

function ExternalIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-3 w-3 opacity-60">
      <path strokeLinecap="round" strokeLinejoin="round" d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3" />
    </svg>
  );
}
