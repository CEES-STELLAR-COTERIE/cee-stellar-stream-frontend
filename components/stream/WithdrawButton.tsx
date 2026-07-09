"use client";

import { useState } from "react";
import { contractClient } from "@/lib/contracts";
import { parseTokenAmount } from "@/lib/format";
import { Spinner } from "@/components/ui/Spinner";
import type { Stream } from "@/types";

interface WithdrawButtonProps {
  stream: Stream;
  onWithdrawn: () => void | Promise<void>;
}

type PanelState = "closed" | "open" | "submitting" | "success" | "error";

export function WithdrawButton({ stream, onWithdrawn }: WithdrawButtonProps) {
  const [panel, setPanel] = useState<PanelState>("closed");
  const [customAmount, setCustomAmount] = useState("");
  const [useCustom, setUseCustom] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);

  function reset() {
    setPanel("closed");
    setCustomAmount("");
    setUseCustom(false);
    setErrorMessage(null);
    setTxHash(null);
  }

  async function handleWithdraw() {
    setPanel("submitting");
    setErrorMessage(null);

    try {
      // Always re-fetch the true on-chain withdrawable amount right before submitting -
      // the ticking display is an estimate and must never be trusted for the actual transaction.
      const onChainWithdrawable = await contractClient.getWithdrawable(stream.id);

      const requested = useCustom ? parseTokenAmount(customAmount, stream.token.decimals) : BigInt(onChainWithdrawable);

      if (requested <= 0n) {
        throw new Error("Enter an amount greater than zero.");
      }
      if (requested > BigInt(onChainWithdrawable)) {
        throw new Error("That amount exceeds your current withdrawable balance. It may have just updated - try again.");
      }

      const result = await contractClient.withdraw(stream.id, requested.toString(), stream.recipient);
      setTxHash(result.hash);
      setPanel("success");
      await onWithdrawn();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Withdrawal failed. Please try again.");
      setPanel("error");
    }
  }

  if (panel === "closed") {
    return (
      <button
        onClick={() => setPanel("open")}
        className="w-full rounded-xl bg-accent-gradient px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition hover:opacity-90 sm:w-auto"
      >
        Withdraw
      </button>
    );
  }

  if (panel === "success") {
    return (
      <div className="card border-live/30 p-4">
        <div className="flex items-center gap-2 text-live">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-4 w-4">
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 6 9 17l-5-5" />
          </svg>
          <span className="text-sm font-medium">Withdrawal submitted</span>
        </div>
        {txHash && <p className="mt-1 truncate font-mono text-xs text-muted">tx: {txHash}</p>}
        <button onClick={reset} className="mt-3 text-sm font-medium text-accent hover:underline">
          Withdraw more
        </button>
      </div>
    );
  }

  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-sm font-medium text-foreground">Withdraw funds</span>
        <button onClick={reset} className="text-xs text-muted hover:text-foreground">
          Cancel
        </button>
      </div>

      <div className="flex gap-2">
        <button
          onClick={() => setUseCustom(false)}
          className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition ${
            !useCustom ? "border-accent text-accent" : "border-border text-muted hover:text-foreground"
          }`}
        >
          Max available
        </button>
        <button
          onClick={() => setUseCustom(true)}
          className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition ${
            useCustom ? "border-accent text-accent" : "border-border text-muted hover:text-foreground"
          }`}
        >
          Custom amount
        </button>
      </div>

      {useCustom && (
        <div className="mt-3 flex items-center gap-2 rounded-lg border border-border bg-surface-raised px-3 py-2">
          <input
            type="text"
            inputMode="decimal"
            value={customAmount}
            onChange={(e) => setCustomAmount(e.target.value.replace(/[^0-9.]/g, ""))}
            placeholder={`0.${"0".repeat(Math.min(stream.token.decimals, 4))}`}
            className="w-full bg-transparent text-sm text-foreground outline-none tabular"
          />
          <span className="text-xs text-muted">{stream.token.code}</span>
        </div>
      )}

      {errorMessage && <p className="mt-3 text-xs text-danger">{errorMessage}</p>}

      <button
        onClick={handleWithdraw}
        disabled={panel === "submitting"}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-accent-gradient px-4 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {panel === "submitting" && <Spinner size="sm" className="border-white/30 border-t-white" />}
        {panel === "submitting" ? "Confirming on-chain…" : "Confirm withdrawal"}
      </button>
      <p className="mt-2 text-center text-xs text-muted">
        We&apos;ll re-check your available balance on-chain before submitting.
      </p>
    </div>
  );
}
