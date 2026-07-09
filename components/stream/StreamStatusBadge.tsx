import { clsx } from "clsx";
import type { StreamStatus } from "@/types";

const STATUS_CONFIG: Record<StreamStatus, { label: string; className: string; dot: string }> = {
  scheduled: { label: "Scheduled", className: "bg-muted/10 text-muted", dot: "bg-muted" },
  cliff: { label: "Cliff pending", className: "bg-warn/10 text-warn", dot: "bg-warn" },
  active: { label: "Active", className: "bg-live/10 text-live", dot: "bg-live" },
  completed: { label: "Completed", className: "bg-accent/10 text-accent", dot: "bg-accent" },
  canceled: { label: "Canceled", className: "bg-danger/10 text-danger", dot: "bg-danger" },
};

export function StreamStatusBadge({ status }: { status: StreamStatus }) {
  const config = STATUS_CONFIG[status];

  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", config.className)}>
      <span className={clsx("h-1.5 w-1.5 rounded-full", config.dot, status === "active" && "animate-pulse-live")} />
      {config.label}
    </span>
  );
}
