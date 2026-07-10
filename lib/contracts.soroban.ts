import { Asset, contract as sorobanContract } from "@stellar/stellar-sdk";
import type { CreateStreamInput, PlatformStats, Stream, Token, TxResult } from "@/types";
import type { StreamContractClient } from "@/lib/contracts";
import { KNOWN_TOKENS } from "@/lib/tokens";
import { computeStatus } from "@/lib/streaming";
import { DEFAULT_NETWORK, getNetworkConfig, fetchLedgerAnchor, estimateLedgerFromTime, estimateTimeFromLedger } from "@/lib/stellar";
import { signTransactionXdr } from "@/lib/freighter";

/**
 * Real Soroban implementation of `StreamContractClient` (see lib/contracts.ts
 * for the interface and the seam it's plugged into). Talks directly to the
 * deployed `stream`/`registry` contracts via `contract.Client`, which fetches
 * each contract's on-chain spec and generates typed method calls for us —
 * no hand-written XDR marshaling needed. Read calls simulate with the SDK's
 * built-in `NULL_ACCOUNT` when no wallet is connected, so no separate
 * simulation-source-account configuration is required.
 *
 * The contract times everything in ledger sequence numbers
 * (`start_ledger`/`end_ledger`/`cliff_ledger`), while the rest of this app
 * (types, hooks, components) works entirely in unix seconds. This file is
 * the boundary that converts between the two, using a freshly-fetched
 * (ledger, time) anchor from Horizon each time — see estimateLedgerFromTime /
 * estimateTimeFromLedger in lib/stellar.ts.
 *
 * Known, accepted limitations (see project CLAUDE.md / plan for context):
 * - `txHash` on streams loaded via getStream/list calls is empty (only known
 *   at creation time; a full history would need a dedicated event lookup).
 * - `getPlatformStats`'s amounts are raw base units, not real USD — there is
 *   no price feed anywhere in this system.
 * - Only exercised against native XLM; the demo `USDC` entry in KNOWN_TOKENS
 *   has a placeholder issuer with no real testnet SAC deployed.
 * - Targets DEFAULT_NETWORK regardless of the wallet's selected network,
 *   since only testnet is deployed right now.
 */

const STREAM_CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID_STREAM ?? "";
const REGISTRY_CONTRACT_ID = process.env.NEXT_PUBLIC_CONTRACT_ID_REGISTRY ?? "";

interface RawStream {
  id: bigint;
  sender: string;
  recipient: string;
  token: string;
  total_amount: bigint;
  withdrawn: bigint;
  start_ledger: number;
  end_ledger: number;
  cliff_ledger: number;
  cancellable: boolean;
  status: string;
  created_at: number;
}

interface RawRegistryStats {
  total_streams: bigint;
  active_streams: bigint;
  total_streamed: bigint;
  total_withdrawn: bigint;
}

/**
 * `contract.Client` fetches each contract's on-chain spec at runtime and
 * attaches one method per contract function, so TypeScript can't know their
 * names or signatures statically without codegen. This describes the two
 * shapes we actually use — a simulated call result (`.result`, always
 * present) and, for write calls, `.signAndSend`.
 */
interface DynamicCallResult {
  result: unknown;
  signAndSend(opts: { signTransaction: typeof freighterSigner }): Promise<{
    result: unknown;
    getTransactionResponse?: { txHash: string; ledger?: number };
  }>;
}

type DynamicMethod = (args?: Record<string, unknown>, opts?: { publicKey?: string }) => Promise<DynamicCallResult>;

type DynamicContractClient = Record<string, DynamicMethod>;

function networkConfig() {
  return getNetworkConfig(DEFAULT_NETWORK);
}

function tokenToAddress(token: Token, passphrase: string): string {
  return token.issuer ? new Asset(token.code, token.issuer).contractId(passphrase) : Asset.native().contractId(passphrase);
}

function addressToToken(address: string, passphrase: string): Token {
  const known = KNOWN_TOKENS.find((t) => tokenToAddress(t, passphrase) === address);
  return known ?? { code: `${address.slice(0, 4)}…${address.slice(-4)}`, issuer: null, decimals: 7 };
}

function toStream(raw: RawStream, anchor: { ledger: number; time: number }, contractAddress: string, passphrase: string): Stream {
  const startTime = estimateTimeFromLedger(raw.start_ledger, anchor);
  const endTime = estimateTimeFromLedger(raw.end_ledger, anchor);
  const cliffTime = estimateTimeFromLedger(raw.cliff_ledger, anchor);
  const totalAmount = raw.total_amount.toString();
  const withdrawnAmount = raw.withdrawn.toString();
  const now = Math.floor(Date.now() / 1000);

  return {
    id: raw.id.toString(),
    contractId: contractAddress,
    sender: raw.sender,
    recipient: raw.recipient,
    token: addressToToken(raw.token, passphrase),
    totalAmount,
    withdrawnAmount,
    startTime,
    cliffTime,
    endTime,
    cancelable: raw.cancellable,
    status: computeStatus({ startTime, cliffTime, endTime, totalAmount, withdrawnAmount }, now, raw.status === "Cancelled"),
    createdAt: estimateTimeFromLedger(raw.created_at, anchor),
    createdLedger: raw.created_at,
    txHash: "",
  };
}

/** Matches Freighter's own `signTransaction` shape, wired through the existing lib/freighter.ts helper. */
async function freighterSigner(xdrToSign: string, opts?: { networkPassphrase?: string; address?: string }) {
  const signedTxXdr = await signTransactionXdr(xdrToSign, opts?.networkPassphrase ?? networkConfig().networkPassphrase, opts?.address ?? "");
  return { signedTxXdr };
}

function txResultFromSent(sent: { getTransactionResponse?: { txHash: string; ledger?: number } }): TxResult {
  const resp = sent.getTransactionResponse;
  return { hash: resp?.txHash ?? "", ledger: resp?.ledger ?? 0 };
}

let cachedClients: Promise<{ stream: DynamicContractClient; registry: DynamicContractClient }> | null = null;

function getClients() {
  if (!cachedClients) {
    if (!STREAM_CONTRACT_ID || !REGISTRY_CONTRACT_ID) {
      throw new Error(
        "NEXT_PUBLIC_CONTRACT_ID_STREAM and NEXT_PUBLIC_CONTRACT_ID_REGISTRY must be set to use the real contract client."
      );
    }
    const { networkPassphrase, sorobanRpcUrl } = networkConfig();
    cachedClients = Promise.all([
      sorobanContract.Client.from({ contractId: STREAM_CONTRACT_ID, networkPassphrase, rpcUrl: sorobanRpcUrl }),
      sorobanContract.Client.from({ contractId: REGISTRY_CONTRACT_ID, networkPassphrase, rpcUrl: sorobanRpcUrl }),
    ]).then(([stream, registry]) => ({
      stream: stream as unknown as DynamicContractClient,
      registry: registry as unknown as DynamicContractClient,
    }));
  }
  return cachedClients;
}

export class SorobanStreamContractClient implements StreamContractClient {
  async getStream(id: string): Promise<Stream | null> {
    try {
      const { stream } = await getClients();
      const anchor = await fetchLedgerAnchor(DEFAULT_NETWORK);
      const tx = await stream.get_stream({ stream_id: BigInt(id) });
      return toStream(tx.result as RawStream, anchor, STREAM_CONTRACT_ID, networkConfig().networkPassphrase);
    } catch {
      return null;
    }
  }

  async listBySender(publicKey: string): Promise<Stream[]> {
    const { stream } = await getClients();
    const anchor = await fetchLedgerAnchor(DEFAULT_NETWORK);
    const tx = await stream.get_streams_by_sender({ sender: publicKey });
    const passphrase = networkConfig().networkPassphrase;
    return (tx.result as RawStream[]).map((s) => toStream(s, anchor, STREAM_CONTRACT_ID, passphrase));
  }

  async listByRecipient(publicKey: string): Promise<Stream[]> {
    const { stream } = await getClients();
    const anchor = await fetchLedgerAnchor(DEFAULT_NETWORK);
    const tx = await stream.get_streams_by_recipient({ recipient: publicKey });
    const passphrase = networkConfig().networkPassphrase;
    return (tx.result as RawStream[]).map((s) => toStream(s, anchor, STREAM_CONTRACT_ID, passphrase));
  }

  async getPlatformStats(): Promise<PlatformStats> {
    const { registry } = await getClients();
    const tx = await registry.get_stats();
    const stats = tx.result as RawRegistryStats;
    return {
      totalStreams: Number(stats.total_streams),
      totalStreamedUsd: stats.total_streamed.toString(),
      totalValueLocked: (stats.total_streamed - stats.total_withdrawn).toString(),
      networksSupported: 1,
    };
  }

  async getLedgerAnchor(): Promise<{ ledger: number; time: number }> {
    return fetchLedgerAnchor(DEFAULT_NETWORK);
  }

  async createStream(input: CreateStreamInput, senderPublicKey: string): Promise<{ stream: Stream; tx: TxResult }> {
    const { stream } = await getClients();
    const passphrase = networkConfig().networkPassphrase;
    const anchor = await fetchLedgerAnchor(DEFAULT_NETWORK);

    const assembled = await stream.create_stream(
      {
        sender: senderPublicKey,
        recipient: input.recipient,
        token: tokenToAddress(input.token, passphrase),
        total_amount: BigInt(input.totalAmount),
        start_ledger: estimateLedgerFromTime(input.startTime, anchor),
        end_ledger: estimateLedgerFromTime(input.endTime, anchor),
        cliff_ledger: estimateLedgerFromTime(input.cliffTime ?? input.startTime, anchor),
        cancellable: input.cancelable,
      },
      { publicKey: senderPublicKey }
    );
    const sent = await assembled.signAndSend({ signTransaction: freighterSigner });
    const newId = (sent.result as bigint).toString();

    const created = await this.getStream(newId);
    if (!created) throw new Error("Stream created but could not be re-fetched.");
    return { stream: created, tx: txResultFromSent(sent) };
  }

  async getWithdrawable(streamId: string): Promise<string> {
    const { stream } = await getClients();
    const tx = await stream.withdrawable_amount({ stream_id: BigInt(streamId) });
    return (tx.result as bigint).toString();
  }

  async withdraw(streamId: string, amount: string, recipientPublicKey: string): Promise<TxResult> {
    const { stream } = await getClients();
    const assembled = await stream.withdraw(
      { recipient: recipientPublicKey, stream_id: BigInt(streamId), amount: BigInt(amount) },
      { publicKey: recipientPublicKey }
    );
    const sent = await assembled.signAndSend({ signTransaction: freighterSigner });
    return txResultFromSent(sent);
  }

  async cancelStream(streamId: string, senderPublicKey: string): Promise<TxResult> {
    const { stream } = await getClients();
    const assembled = await stream.cancel_stream(
      { sender: senderPublicKey, stream_id: BigInt(streamId) },
      { publicKey: senderPublicKey }
    );
    const sent = await assembled.signAndSend({ signTransaction: freighterSigner });
    return txResultFromSent(sent);
  }
}
