"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWallet } from "@/hooks/useWallet";
import { contractClient, XLM_TOKEN } from "@/lib/contracts";
import { isValidStellarAddress } from "@/lib/stellar";
import { formatDisplayAmount, formatDuration, parseTokenAmount } from "@/lib/format";
import { RecipientInput } from "@/components/create/RecipientInput";
import { AmountInput } from "@/components/create/AmountInput";
import { ScheduleInput } from "@/components/create/ScheduleInput";
import { StreamPreview } from "@/components/create/StreamPreview";
import { Spinner } from "@/components/ui/Spinner";
import type { Token } from "@/types";

type FormStage = "form" | "submitting" | "success";

const NOW = Math.floor(Date.now() / 1000);
const DEFAULT_START = NOW + 300;
const DEFAULT_END = NOW + 30 * 86400;

export function CreateStreamForm() {
  const { isConnected, publicKey, connect } = useWallet();
  const router = useRouter();

  const [recipient, setRecipient] = useState("");
  const [amount, setAmount] = useState("");
  const [token, setToken] = useState<Token>(XLM_TOKEN);
  const [startTime, setStartTime] = useState(DEFAULT_START);
  const [cliffTime, setCliffTime] = useState<number | null>(null);
  const [endTime, setEndTime] = useState(DEFAULT_END);
  const [cancelable, setCancelable] = useState(true);

  const [stage, setStage] = useState<FormStage>("form");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [createdStreamId, setCreatedStreamId] = useState<string | null>(null);

  const rawAmount = parseTokenAmount(amount, token.decimals);
  const isFormValid =
    isValidStellarAddress(recipient.trim()) &&
    rawAmount > 0n &&
    endTime > startTime &&
    (cliffTime === null || (cliffTime >= startTime && cliffTime <= endTime));

  async function handleSubmit() {
    if (!isConnected || !publicKey) {
      await connect().catch(() => undefined);
      return;
    }
    if (!isFormValid) return;

    setStage("submitting");
    setErrorMessage(null);

    try {
      const { stream } = await contractClient.createStream(
        {
          recipient: recipient.trim(),
          token,
          totalAmount: rawAmount.toString(),
          startTime,
          cliffTime,
          endTime,
          cancelable,
        },
        publicKey
      );
      setCreatedStreamId(stream.id);
      setStage("success");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to create stream. Please try again.");
      setStage("form");
    }
  }

  if (stage === "success" && createdStreamId) {
    return (
      <div className="card flex flex-col items-center gap-4 p-10 text-center">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-live/10 text-live">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-7 w-7">
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 6 9 17l-5-5" />
          </svg>
        </span>
        <h2 className="text-xl font-semibold text-foreground">Stream created</h2>
        <p className="max-w-sm text-sm text-muted">
          {formatDisplayAmount(rawAmount, token.decimals)} {token.code} will stream to the recipient over{" "}
          {formatDuration(endTime - startTime)}.
        </p>
        <div className="mt-2 flex gap-3">
          <Link
            href={`/streams/${createdStreamId}`}
            className="rounded-full bg-accent-gradient px-5 py-2.5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            View stream
          </Link>
          <button
            onClick={() => router.push("/sending")}
            className="rounded-full border border-border px-5 py-2.5 text-sm font-semibold text-foreground transition hover:border-accent"
          >
            All my streams
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="card flex flex-col gap-6 p-6 sm:p-8">
        <RecipientInput value={recipient} onChange={setRecipient} />
        <AmountInput amount={amount} onAmountChange={setAmount} token={token} onTokenChange={setToken} />
        <ScheduleInput
          startTime={startTime}
          cliffTime={cliffTime}
          endTime={endTime}
          onStartTimeChange={setStartTime}
          onCliffTimeChange={setCliffTime}
          onEndTimeChange={setEndTime}
        />

        <div className="flex items-center justify-between rounded-xl border border-border bg-surface-raised px-4 py-3">
          <div>
            <div className="text-sm font-medium text-foreground">Cancelable</div>
            <div className="text-xs text-muted">Allow you to cancel and reclaim unvested funds later.</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cancelable}
            onClick={() => setCancelable((v) => !v)}
            className={`relative h-6 w-11 shrink-0 rounded-full transition ${cancelable ? "bg-accent" : "bg-border"}`}
          >
            <span
              className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${cancelable ? "left-[22px]" : "left-0.5"}`}
            />
          </button>
        </div>
      </div>

      <StreamPreview amount={amount} token={token} startTime={startTime} endTime={endTime} />

      {errorMessage && <p className="text-sm text-danger">{errorMessage}</p>}

      <button
        onClick={handleSubmit}
        disabled={(isConnected && !isFormValid) || stage === "submitting"}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent-gradient px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {stage === "submitting" && <Spinner size="sm" className="border-white/30 border-t-white" />}
        {!isConnected ? "Connect wallet to continue" : stage === "submitting" ? "Creating stream…" : "Create Stream"}
      </button>
    </div>
  );
}
