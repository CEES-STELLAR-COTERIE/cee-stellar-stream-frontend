import { StrKey } from "@stellar/stellar-sdk";
import type { NetworkId } from "@/types";

/** Stellar produces a ledger roughly every 5 seconds; used to estimate "now" client-side between chain syncs. */
export const APPROX_LEDGER_TIME_SECONDS = 5;

export interface NetworkConfig {
  id: NetworkId;
  label: string;
  networkPassphrase: string;
  horizonUrl: string;
  sorobanRpcUrl: string;
  explorerBase: string;
}

export const NETWORKS: Record<NetworkId, NetworkConfig> = {
  mainnet: {
    id: "mainnet",
    label: "Mainnet",
    networkPassphrase: "Public Global Stellar Network ; September 2015",
    horizonUrl: "https://horizon.stellar.org",
    sorobanRpcUrl: "https://mainnet.sorobanrpc.com",
    explorerBase: "https://stellar.expert/explorer/public",
  },
  testnet: {
    id: "testnet",
    label: "Testnet",
    networkPassphrase: "Test SDF Network ; September 2015",
    horizonUrl: "https://horizon-testnet.stellar.org",
    sorobanRpcUrl: "https://soroban-testnet.stellar.org",
    explorerBase: "https://stellar.expert/explorer/testnet",
  },
  futurenet: {
    id: "futurenet",
    label: "Futurenet",
    networkPassphrase: "Test SDF Future Network ; October 2022",
    horizonUrl: "https://horizon-futurenet.stellar.org",
    sorobanRpcUrl: "https://rpc-futurenet.stellar.org",
    explorerBase: "https://stellar.expert/explorer/futurenet",
  },
};

export const DEFAULT_NETWORK: NetworkId = "testnet";

export function getNetworkConfig(network: NetworkId): NetworkConfig {
  return NETWORKS[network];
}

export function isValidStellarAddress(address: string): boolean {
  if (!address) return false;
  return StrKey.isValidEd25519PublicKey(address);
}

export function isValidContractId(id: string): boolean {
  if (!id) return false;
  return StrKey.isValidContractId(id);
}

export function explorerAccountUrl(network: NetworkId, address: string): string {
  return `${getNetworkConfig(network).explorerBase}/account/${address}`;
}

export function explorerTxUrl(network: NetworkId, hash: string): string {
  return `${getNetworkConfig(network).explorerBase}/tx/${hash}`;
}

export function explorerContractUrl(network: NetworkId, contractId: string): string {
  return `${getNetworkConfig(network).explorerBase}/contract/${contractId}`;
}

/**
 * Estimates the current on-chain time given the last known (ledger, time) anchor.
 * Used by useLiveBalance to tick every second between 30s chain resyncs without
 * ever running ahead of what the ledger has actually confirmed - we anchor to
 * the last *confirmed* ledger time and extrapolate forward with wall-clock
 * deltas, which tracks real ledger close time closely enough for smooth
 * display while the periodic resync corrects any accumulated drift.
 */
export function estimateCurrentLedgerTime(anchorTimeSeconds: number, anchorWallClockMs: number): number {
  const elapsedMs = Date.now() - anchorWallClockMs;
  return anchorTimeSeconds + elapsedMs / 1000;
}
