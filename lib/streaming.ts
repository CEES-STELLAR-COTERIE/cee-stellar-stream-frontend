import type { Stream, StreamStatus } from "@/types";

/**
 * Client-side mirror of the on-chain vesting formula. This MUST stay in sync
 * with the Soroban contract's `streamed_amount` calculation
 * (see stellar-stream-contracts) or LiveBalance will drift from what the
 * contract actually allows a recipient to withdraw.
 *
 * Linear vesting: from `startTime` to `endTime`, the amount vested grows
 * linearly with elapsed time. `cliffTime` only gates *withdrawal* - nothing
 * is withdrawable before the cliff, but the underlying vesting schedule is
 * still anchored at `startTime` so the cliff amount unlocks all at once.
 *
 * All math is done in BigInt against the token's smallest unit, and every
 * division floors (BigInt division truncates toward zero, which is floor for
 * our always-non-negative operands). This guarantees we never report more
 * than the contract would pay out.
 */

export function clampTimestamp(nowSeconds: number, stream: Pick<Stream, "startTime" | "endTime">): number {
  return Math.max(stream.startTime, Math.min(nowSeconds, stream.endTime));
}

/** Total amount vested under the linear schedule as of `nowSeconds`, ignoring the cliff gate and prior withdrawals. */
export function computeStreamedAmount(
  stream: Pick<Stream, "startTime" | "endTime" | "totalAmount">,
  nowSeconds: number
): bigint {
  const total = BigInt(stream.totalAmount);
  const duration = stream.endTime - stream.startTime;

  if (duration <= 0) {
    return nowSeconds >= stream.endTime ? total : 0n;
  }

  if (nowSeconds >= stream.endTime) return total;
  if (nowSeconds <= stream.startTime) return 0n;

  const elapsed = BigInt(Math.floor(nowSeconds - stream.startTime));
  return (total * elapsed) / BigInt(duration);
}

/** Amount currently withdrawable: vested minus already-withdrawn, gated to zero until the cliff, floored at zero. */
export function computeWithdrawableAmount(
  stream: Pick<Stream, "startTime" | "cliffTime" | "endTime" | "totalAmount" | "withdrawnAmount">,
  nowSeconds: number
): bigint {
  if (nowSeconds < stream.cliffTime) return 0n;

  const vested = computeStreamedAmount(stream, nowSeconds);
  const withdrawn = BigInt(stream.withdrawnAmount);
  const withdrawable = vested - withdrawn;

  return withdrawable > 0n ? withdrawable : 0n;
}

/** Fraction (0-1) of the stream's total duration that has elapsed. Used for the progress bar / timeline, not for amounts. */
export function computeTimeProgress(
  stream: Pick<Stream, "startTime" | "endTime">,
  nowSeconds: number
): number {
  const duration = stream.endTime - stream.startTime;
  if (duration <= 0) return nowSeconds >= stream.endTime ? 1 : 0;

  const elapsed = clampTimestamp(nowSeconds, stream) - stream.startTime;
  return Math.max(0, Math.min(1, elapsed / duration));
}

/** Average vesting rate in smallest-unit-per-second, as an exact rational approximated to a float for display. */
export function computeRatePerSecond(
  stream: Pick<Stream, "startTime" | "endTime" | "totalAmount">
): number {
  const duration = stream.endTime - stream.startTime;
  if (duration <= 0) return 0;
  return Number(BigInt(stream.totalAmount)) / duration;
}

export function computeRatePerDay(
  stream: Pick<Stream, "startTime" | "endTime" | "totalAmount">
): number {
  return computeRatePerSecond(stream) * 86400;
}

export function computeStatus(
  stream: Pick<Stream, "startTime" | "cliffTime" | "endTime" | "totalAmount" | "withdrawnAmount">,
  nowSeconds: number,
  isCanceled: boolean
): StreamStatus {
  if (isCanceled) return "canceled";
  if (nowSeconds < stream.startTime) return "scheduled";
  if (nowSeconds >= stream.endTime) return "completed";
  if (nowSeconds < stream.cliffTime) return "cliff";
  return "active";
}

/** What a cancellation would pay out right now: recipient gets everything vested-but-unwithdrawn, sender gets the rest back. */
export function computeCancelSplit(
  stream: Pick<Stream, "startTime" | "cliffTime" | "endTime" | "totalAmount" | "withdrawnAmount">,
  nowSeconds: number
): { toRecipient: bigint; toSender: bigint } {
  const toRecipient = computeWithdrawableAmount(stream, nowSeconds);
  const total = BigInt(stream.totalAmount);
  const withdrawn = BigInt(stream.withdrawnAmount);
  const remaining = total - withdrawn;
  const toSender = remaining - toRecipient;

  return {
    toRecipient,
    toSender: toSender > 0n ? toSender : 0n,
  };
}
