import type { CreateStreamInput, PlatformStats, Stream, TxResult } from "@/types";
import { computeStatus } from "@/lib/streaming";
import { XLM_TOKEN, KNOWN_TOKENS } from "@/lib/tokens";
import { SorobanStreamContractClient } from "@/lib/contracts.soroban";

export { XLM_TOKEN, KNOWN_TOKENS };

/**
 * Contract client seam. Every page talks to streams exclusively through this
 * interface, never to `mockContractClient` (or a future real client)
 * directly. Swapping in the real Soroban contract calls from
 * stellar-stream-contracts later means implementing `StreamContractClient`
 * against `@stellar/stellar-sdk` and changing the single export at the
 * bottom of this file - nothing in components/hooks needs to change.
 */
export interface StreamContractClient {
  getStream(id: string): Promise<Stream | null>;
  listBySender(publicKey: string): Promise<Stream[]>;
  listByRecipient(publicKey: string): Promise<Stream[]>;
  getPlatformStats(): Promise<PlatformStats>;
  getLedgerAnchor(): Promise<{ ledger: number; time: number }>;
  createStream(input: CreateStreamInput, senderPublicKey: string): Promise<{ stream: Stream; tx: TxResult }>;
  getWithdrawable(streamId: string): Promise<string>;
  withdraw(streamId: string, amount: string, recipientPublicKey: string): Promise<TxResult>;
  cancelStream(streamId: string, senderPublicKey: string): Promise<TxResult>;
}

const STORAGE_KEY = "stellar-stream:mock-streams:v1";
const GENESIS_LEDGER_TIME = Math.floor(Date.now() / 1000) - 400000;
const GENESIS_LEDGER = 52_000_000;
const LEDGER_CLOSE_SECONDS = 5;
const NETWORK_LATENCY_MS = 450;

function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}

function currentLedger(): number {
  return GENESIS_LEDGER + Math.floor((nowSeconds() - GENESIS_LEDGER_TIME) / LEDGER_CLOSE_SECONDS);
}

function delay<T>(value: T, ms = NETWORK_LATENCY_MS): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}

function randomId(): string {
  return `str_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

function randomTxHash(): string {
  const bytes = Array.from({ length: 32 }, () => Math.floor(Math.random() * 256));
  return bytes.map((b) => b.toString(16).padStart(2, "0")).join("");
}

// A fixed "connected wallet" address used to seed demo data so the
// sending/receiving pages have something to show before a real wallet
// connects. Any address can be swapped in once Freighter is connected.
export const DEMO_SENDER = "GCKFBEIYTKP74Q6SBTQBRXFRPT6CBHIGRQDDQNKGZUKMKDFDYAOFJMTC";
export const DEMO_RECIPIENT = "GDRECIPIENT7Y5C7VQVQGZ3QZ3YQVQZ3QZ3YQVQZ3QZ3YQVQZ3QZ3YQV";

function seedStreams(): Stream[] {
  const now = nowSeconds();
  const day = 86400;

  const raw: Array<Omit<Stream, "status">> = [
    {
      id: "str_seed001",
      contractId: "CBSTREAM0000000000000000000000000000000000000000000001",
      sender: DEMO_SENDER,
      recipient: "GBNRECIPIENTB1111111111111111111111111111111111111111",
      token: XLM_TOKEN,
      totalAmount: (12000n * 10n ** 7n).toString(),
      withdrawnAmount: (3200n * 10n ** 7n).toString(),
      startTime: now - 20 * day,
      cliffTime: now - 20 * day,
      endTime: now + 10 * day,
      cancelable: true,
      createdAt: now - 20 * day,
      createdLedger: GENESIS_LEDGER + 1000,
      txHash: randomTxHash(),
    },
    {
      id: "str_seed002",
      contractId: "CBSTREAM0000000000000000000000000000000000000000000002",
      sender: DEMO_SENDER,
      recipient: "GBNRECIPIENTB2222222222222222222222222222222222222222",
      token: XLM_TOKEN,
      totalAmount: (5000n * 10n ** 7n).toString(),
      withdrawnAmount: "0",
      startTime: now - 2 * day,
      cliffTime: now + 5 * day,
      endTime: now + 90 * day,
      cancelable: true,
      createdAt: now - 2 * day,
      createdLedger: GENESIS_LEDGER + 5000,
      txHash: randomTxHash(),
    },
    {
      id: "str_seed003",
      contractId: "CBSTREAM0000000000000000000000000000000000000000000003",
      sender: "GBNSENDERC3333333333333333333333333333333333333333333",
      recipient: DEMO_RECIPIENT,
      token: XLM_TOKEN,
      totalAmount: (8000n * 10n ** 7n).toString(),
      withdrawnAmount: (1500n * 10n ** 7n).toString(),
      startTime: now - 15 * day,
      cliffTime: now - 15 * day,
      endTime: now + 45 * day,
      cancelable: false,
      createdAt: now - 15 * day,
      createdLedger: GENESIS_LEDGER + 2000,
      txHash: randomTxHash(),
    },
    {
      id: "str_seed004",
      contractId: "CBSTREAM0000000000000000000000000000000000000000000004",
      sender: "GBNSENDERC4444444444444444444444444444444444444444444",
      recipient: DEMO_RECIPIENT,
      token: KNOWN_TOKENS[1],
      totalAmount: (2400n * 10n ** 7n).toString(),
      withdrawnAmount: (2400n * 10n ** 7n).toString(),
      startTime: now - 60 * day,
      cliffTime: now - 60 * day,
      endTime: now - 5 * day,
      cancelable: true,
      createdAt: now - 60 * day,
      createdLedger: GENESIS_LEDGER + 500,
      txHash: randomTxHash(),
    },
  ];

  return raw.map((s) => ({ ...s, status: computeStatus(s, now, false) }));
}

interface PersistedShape {
  streams: Array<Stream & { canceledAt?: number }>;
}

function loadStore(): PersistedShape {
  if (typeof window === "undefined") {
    return { streams: seedStreams() };
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seeded: PersistedShape = { streams: seedStreams() };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return JSON.parse(raw) as PersistedShape;
  } catch {
    return { streams: seedStreams() };
  }
}

function saveStore(store: PersistedShape): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // localStorage unavailable (private browsing quota, etc.) - demo state just won't persist across reloads.
  }
}

function hydrateStatus(stream: Stream & { canceledAt?: number }): Stream {
  const status = computeStatus(stream, nowSeconds(), !!stream.canceledAt);
  return { ...stream, status };
}

/** Kept available for offline demo/dev use — swap it back in at the bottom of this file if needed. */
export class MockStreamContractClient implements StreamContractClient {
  async getStream(id: string): Promise<Stream | null> {
    const store = loadStore();
    const found = store.streams.find((s) => s.id === id);
    return delay(found ? hydrateStatus(found) : null);
  }

  async listBySender(publicKey: string): Promise<Stream[]> {
    const store = loadStore();
    return delay(store.streams.filter((s) => s.sender === publicKey).map(hydrateStatus));
  }

  async listByRecipient(publicKey: string): Promise<Stream[]> {
    const store = loadStore();
    return delay(store.streams.filter((s) => s.recipient === publicKey).map(hydrateStatus));
  }

  async getPlatformStats(): Promise<PlatformStats> {
    const store = loadStore();
    const totalStreamed = store.streams.reduce((sum, s) => sum + BigInt(s.withdrawnAmount), 0n);
    return delay({
      totalStreams: store.streams.length + 4128,
      totalStreamedUsd: (totalStreamed / 10n ** 7n + 1_842_310n).toString(),
      totalValueLocked: "612940",
      networksSupported: 1,
    });
  }

  async getLedgerAnchor(): Promise<{ ledger: number; time: number }> {
    return delay({ ledger: currentLedger(), time: nowSeconds() }, 150);
  }

  async createStream(input: CreateStreamInput, senderPublicKey: string): Promise<{ stream: Stream; tx: TxResult }> {
    const store = loadStore();
    const created: Stream = {
      id: randomId(),
      contractId: `CBSTREAM${randomId().toUpperCase().padEnd(48, "0")}`.slice(0, 56),
      sender: senderPublicKey,
      recipient: input.recipient,
      token: input.token,
      totalAmount: input.totalAmount,
      withdrawnAmount: "0",
      startTime: input.startTime,
      cliffTime: input.cliffTime ?? input.startTime,
      endTime: input.endTime,
      cancelable: input.cancelable,
      createdAt: nowSeconds(),
      createdLedger: currentLedger(),
      txHash: randomTxHash(),
      status: "scheduled",
    };

    store.streams.push(hydrateStatus(created));
    saveStore(store);

    return delay({ stream: hydrateStatus(created), tx: { hash: created.txHash, ledger: created.createdLedger } }, 1200);
  }

  async getWithdrawable(streamId: string): Promise<string> {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === streamId);
    if (!stream) return "0";

    const { computeWithdrawableAmount } = await import("@/lib/streaming");
    return delay(computeWithdrawableAmount(stream, nowSeconds()).toString(), 200);
  }

  async withdraw(streamId: string, amount: string, recipientPublicKey: string): Promise<TxResult> {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === streamId);
    if (!stream) throw new Error("Stream not found.");
    if (stream.recipient !== recipientPublicKey) throw new Error("Only the recipient can withdraw from this stream.");

    const { computeWithdrawableAmount } = await import("@/lib/streaming");
    const withdrawable = computeWithdrawableAmount(stream, nowSeconds());
    const requested = BigInt(amount);
    if (requested > withdrawable) {
      throw new Error("Requested amount exceeds the current withdrawable balance.");
    }

    stream.withdrawnAmount = (BigInt(stream.withdrawnAmount) + requested).toString();
    saveStore(store);

    return delay({ hash: randomTxHash(), ledger: currentLedger() }, 1400);
  }

  async cancelStream(streamId: string, senderPublicKey: string): Promise<TxResult> {
    const store = loadStore();
    const stream = store.streams.find((s) => s.id === streamId) as (Stream & { canceledAt?: number }) | undefined;
    if (!stream) throw new Error("Stream not found.");
    if (stream.sender !== senderPublicKey) throw new Error("Only the sender can cancel this stream.");
    if (!stream.cancelable) throw new Error("This stream is not cancelable.");

    const { computeCancelSplit } = await import("@/lib/streaming");
    const { toRecipient } = computeCancelSplit(stream, nowSeconds());
    stream.withdrawnAmount = (BigInt(stream.withdrawnAmount) + toRecipient).toString();
    stream.canceledAt = nowSeconds();
    saveStore(store);

    return delay({ hash: randomTxHash(), ledger: currentLedger() }, 1400);
  }
}

/** The single seam the rest of the app depends on. Currently wired to the real Soroban contract calls (see lib/contracts.soroban.ts); swap back to `new MockStreamContractClient()` for offline demo/dev use. */
export const contractClient: StreamContractClient = new SorobanStreamContractClient();
