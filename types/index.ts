export type StreamStatus = "scheduled" | "active" | "cliff" | "completed" | "canceled";

export type NetworkId = "testnet" | "mainnet" | "futurenet";

export interface Token {
  code: string;
  issuer: string | null; // null for native XLM
  decimals: number;
  icon?: string;
}

export interface Stream {
  id: string;
  contractId: string;
  sender: string;
  recipient: string;
  token: Token;
  /** Total amount of the stream, in the token's smallest unit (stroops-equivalent), as a string to avoid float precision loss. */
  totalAmount: string;
  /** Amount already withdrawn by the recipient, in the token's smallest unit. */
  withdrawnAmount: string;
  /** Unix seconds. */
  startTime: number;
  /** Unix seconds. No streamed amount is withdrawable before this time. Equal to startTime if there is no cliff. */
  cliffTime: number;
  /** Unix seconds. */
  endTime: number;
  cancelable: boolean;
  status: StreamStatus;
  createdAt: number;
  /** Ledger sequence number the stream was created in, used to anchor client-side ledger estimation. */
  createdLedger: number;
  txHash: string;
}

export interface StreamSummary {
  totalStreams: number;
  totalActive: number;
  totalStreamedAllTime: string;
}

export interface PlatformStats {
  totalStreams: number;
  totalStreamedUsd: string;
  totalValueLocked: string;
  networksSupported: number;
}

export interface WalletState {
  isConnected: boolean;
  isConnecting: boolean;
  publicKey: string | null;
  network: NetworkId;
  error: string | null;
}

export interface LiveBalanceState {
  /** Withdrawable amount right now, in the token's smallest unit, rounded down. */
  withdrawable: string;
  /** Fraction of the total stream duration elapsed, 0-1. */
  progress: number;
  /** Whether the stream has fully vested. */
  isComplete: boolean;
  /** Whether the cliff has been reached yet. */
  isPastCliff: boolean;
  /** Amount streamed per second, in the token's smallest unit, as a number for display math. */
  ratePerSecond: number;
  lastSyncedAt: number;
}

export type CreateStreamInput = {
  recipient: string;
  token: Token;
  totalAmount: string;
  startTime: number;
  cliffTime: number | null;
  endTime: number;
  cancelable: boolean;
};

export interface TxResult {
  hash: string;
  ledger: number;
}
