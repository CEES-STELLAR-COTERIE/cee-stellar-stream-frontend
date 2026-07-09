import { formatDisplayAmount, formatPercent } from "@/lib/format";
import type { Stream } from "@/types";

interface StreamProgressProps {
  stream: Stream;
  withdrawableRaw: string;
  progress: number;
}

export function StreamProgress({ stream, withdrawableRaw, progress }: StreamProgressProps) {
  const total = BigInt(stream.totalAmount);
  const withdrawn = BigInt(stream.withdrawnAmount);
  const withdrawable = BigInt(withdrawableRaw);
  const remaining = total - withdrawn - withdrawable > 0n ? total - withdrawn - withdrawable : 0n;

  const withdrawnPct = total > 0n ? Number((withdrawn * 10000n) / total) / 100 : 0;
  const withdrawablePct = total > 0n ? Number((withdrawable * 10000n) / total) / 100 : 0;

  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between text-sm">
        <span className="font-medium text-foreground">Stream progress</span>
        <span className="tabular text-muted">{formatPercent(progress)} of time elapsed</span>
      </div>

      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-surface-raised">
        <div className="h-full bg-accent-dim" style={{ width: `${withdrawnPct}%` }} title="Withdrawn" />
        <div className="h-full bg-live" style={{ width: `${withdrawablePct}%` }} title="Withdrawable now" />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3 text-sm">
        <Stat label="Withdrawn" value={formatDisplayAmount(withdrawn, stream.token.decimals)} color="bg-accent-dim" token={stream.token.code} />
        <Stat label="Withdrawable now" value={formatDisplayAmount(withdrawable, stream.token.decimals)} color="bg-live" token={stream.token.code} />
        <Stat label="Remaining" value={formatDisplayAmount(remaining, stream.token.decimals)} color="bg-surface-raised" token={stream.token.code} />
      </div>
    </div>
  );
}

function Stat({ label, value, color, token }: { label: string; value: string; color: string; token: string }) {
  return (
    <div>
      <div className="mb-1 flex items-center gap-1.5 text-xs text-muted">
        <span className={`h-1.5 w-1.5 rounded-full ${color}`} />
        {label}
      </div>
      <div className="tabular font-semibold text-foreground">
        {value} <span className="text-xs font-normal text-muted">{token}</span>
      </div>
    </div>
  );
}
