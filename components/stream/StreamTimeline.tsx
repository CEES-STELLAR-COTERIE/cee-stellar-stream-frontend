"use client";

import { useEffect, useState } from "react";
import { clsx } from "clsx";
import { formatShortDate } from "@/lib/format";
import type { Stream } from "@/types";

interface StreamTimelineProps {
  stream: Stream;
}

function pct(value: number, start: number, end: number): number {
  if (end <= start) return 0;
  return Math.max(0, Math.min(100, ((value - start) / (end - start)) * 100));
}

export function StreamTimeline({ stream }: StreamTimelineProps) {
  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));

  useEffect(() => {
    const interval = setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => clearInterval(interval);
  }, []);

  const hasCliff = stream.cliffTime > stream.startTime;
  const nowPct = pct(now, stream.startTime, stream.endTime);
  const cliffPct = pct(stream.cliffTime, stream.startTime, stream.endTime);

  return (
    <div className="card p-5">
      <div className="mb-6 flex items-center justify-between text-sm text-muted">
        <span>Timeline</span>
        <span className="tabular">{formatShortDate(stream.startTime)} — {formatShortDate(stream.endTime)}</span>
      </div>

      <div className="relative mt-8 h-1.5 rounded-full bg-surface-raised">
        <div
          className="absolute h-1.5 rounded-full bg-accent-gradient"
          style={{ width: `${nowPct}%` }}
        />

        <TimelineMarker pctPos={0} label="Start" date={stream.startTime} align="left" />
        {hasCliff && <TimelineMarker pctPos={cliffPct} label="Cliff" date={stream.cliffTime} align="center" tone="warn" />}
        <TimelineMarker pctPos={100} label="End" date={stream.endTime} align="right" />
        <NowMarker pctPos={nowPct} />
      </div>
    </div>
  );
}

function TimelineMarker({
  pctPos,
  label,
  date,
  align,
  tone = "default",
}: {
  pctPos: number;
  label: string;
  date: number;
  align: "left" | "center" | "right";
  tone?: "default" | "warn";
}) {
  return (
    <div
      className="absolute top-0 flex -translate-y-1/2 flex-col items-center"
      style={{
        left: `${pctPos}%`,
        transform: `translate(${align === "left" ? "0" : align === "right" ? "-100%" : "-50%"}, -50%)`,
      }}
    >
      <span className={clsx("h-3 w-3 rounded-full border-2 border-background", tone === "warn" ? "bg-warn" : "bg-foreground")} />
      <div
        className={clsx(
          "absolute top-4 whitespace-nowrap text-center text-xs",
          align === "left" && "left-0",
          align === "right" && "right-0",
          align === "center" && "left-1/2 -translate-x-1/2"
        )}
      >
        <div className="font-medium text-foreground">{label}</div>
        <div className="text-muted">{formatShortDate(date)}</div>
      </div>
    </div>
  );
}

function NowMarker({ pctPos }: { pctPos: number }) {
  return (
    <div
      className="absolute top-0 flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
      style={{ left: `${pctPos}%` }}
    >
      <span className="h-3.5 w-3.5 animate-pulse-live rounded-full bg-live shadow-[0_0_12px_rgba(52,229,176,0.6)]" />
      <div className="absolute -top-6 whitespace-nowrap rounded-full bg-live/10 px-2 py-0.5 text-[10px] font-semibold text-live">
        NOW
      </div>
    </div>
  );
}
