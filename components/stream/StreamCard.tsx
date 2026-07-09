"use client";

import Link from "next/link";
import { useLiveBalance } from "@/hooks/useLiveBalance";
import { formatDisplayAmount, truncateAddress } from "@/lib/format";
import { StreamStatusBadge } from "@/components/stream/StreamStatusBadge";
import { LiveBalance } from "@/components/stream/LiveBalance";
import { CancelButton } from "@/components/stream/CancelButton";
import type { Stream } from "@/types";

interface StreamCardProps {
  stream: Stream;
  viewerRole: "sender" | "recipient";
  onRefresh?: () => void | Promise<void>;
}

export function StreamCard({ stream, viewerRole, onRefresh }: StreamCardProps) {
  const live = useLiveBalance(stream.id);
  const current = live.stream ?? stream;

  const vested = BigInt(live.withdrawable || "0") + BigInt(current.withdrawnAmount);
  const canCancel = viewerRole === "sender" && current.cancelable && (current.status === "active" || current.status === "cliff" || current.status === "scheduled");

  return (
    <div className="card flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs text-muted">{viewerRole === "sender" ? "To" : "From"}</div>
          <Link href={`/streams/${stream.id}`} className="font-mono text-sm text-foreground hover:text-accent">
            {truncateAddress(viewerRole === "sender" ? current.recipient : current.sender)}
          </Link>
        </div>
        <StreamStatusBadge status={current.status} />
      </div>

      {viewerRole === "recipient" ? (
        <LiveBalance
          withdrawableRaw={live.withdrawable}
          ratePerSecond={live.ratePerSecond}
          capRaw={(BigInt(current.totalAmount) - BigInt(current.withdrawnAmount)).toString()}
          decimals={current.token.decimals}
          tokenCode={current.token.code}
          isLoading={live.isLoading}
          label="Withdrawable now"
          size="md"
        />
      ) : (
        <div>
          <div className="text-xs text-muted">Streamed so far</div>
          <div className="tabular mt-1 text-2xl font-semibold text-foreground">
            {formatDisplayAmount(vested, current.token.decimals)}{" "}
            <span className="text-sm font-normal text-muted">
              / {formatDisplayAmount(current.totalAmount, current.token.decimals)} {current.token.code}
            </span>
          </div>
        </div>
      )}

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-raised">
        <div className="h-full bg-accent-gradient transition-all" style={{ width: `${live.progress * 100}%` }} />
      </div>

      <div className="flex items-center justify-between">
        <Link href={`/streams/${stream.id}`} className="text-sm font-medium text-accent hover:underline">
          View stream →
        </Link>
        {canCancel && <CancelButton stream={current} onCanceled={async () => onRefresh?.()} />}
      </div>
    </div>
  );
}
