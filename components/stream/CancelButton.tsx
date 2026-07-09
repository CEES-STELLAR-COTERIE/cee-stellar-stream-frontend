"use client";

import { useEffect, useState } from "react";
import { contractClient } from "@/lib/contracts";
import { computeCancelSplit } from "@/lib/streaming";
import { formatDisplayAmount } from "@/lib/format";
import { Spinner } from "@/components/ui/Spinner";
import type { Stream } from "@/types";

interface CancelButtonProps {
  stream: Stream;
  onCanceled: () => void | Promise<void>;
}

export function CancelButton({ stream, onCanceled }: CancelButtonProps) {
  const [open, setOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const split = computeCancelSplit(stream, Math.floor(Date.now() / 1000));

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  async function handleConfirm() {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      await contractClient.cancelStream(stream.id, stream.sender);
      setOpen(false);
      await onCanceled();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to cancel stream.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="rounded-xl border border-danger/40 px-4 py-3 text-sm font-semibold text-danger transition hover:bg-danger/10"
      >
        Cancel stream
      </button>

      {open && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-4" onClick={() => !isSubmitting && setOpen(false)}>
          <div
            className="card w-full max-w-sm p-6"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-stream-heading"
          >
            <h3 id="cancel-stream-heading" className="text-lg font-semibold text-foreground">
              Cancel this stream?
            </h3>
            <p className="mt-1 text-sm text-muted">
              This can&apos;t be undone. Funds will be split right now based on what&apos;s already vested.
            </p>

            <div className="mt-4 space-y-3 rounded-xl border border-border bg-surface-raised p-4">
              <SplitRow label="Goes to recipient (vested)" amount={split.toRecipient} token={stream.token} tone="live" />
              <SplitRow label="Returned to you (unvested)" amount={split.toSender} token={stream.token} tone="accent" />
            </div>

            {errorMessage && <p className="mt-3 text-xs text-danger">{errorMessage}</p>}

            <div className="mt-5 flex gap-2">
              <button
                onClick={() => setOpen(false)}
                disabled={isSubmitting}
                className="flex-1 rounded-xl border border-border px-4 py-2.5 text-sm font-medium text-foreground transition hover:border-accent disabled:opacity-60"
              >
                Keep streaming
              </button>
              <button
                onClick={handleConfirm}
                disabled={isSubmitting}
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-danger px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting && <Spinner size="sm" className="border-white/30 border-t-white" />}
                {isSubmitting ? "Canceling…" : "Confirm cancel"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function SplitRow({
  label,
  amount,
  token,
  tone,
}: {
  label: string;
  amount: bigint;
  token: Stream["token"];
  tone: "live" | "accent";
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="flex items-center gap-2 text-muted">
        <span className={`h-1.5 w-1.5 rounded-full ${tone === "live" ? "bg-live" : "bg-accent"}`} />
        {label}
      </span>
      <span className="tabular font-semibold text-foreground">
        {formatDisplayAmount(amount, token.decimals)} {token.code}
      </span>
    </div>
  );
}
