import {
  isConnected,
  isAllowed,
  setAllowed,
  requestAccess,
  getAddress,
  getNetwork,
  signTransaction as freighterSignTransaction,
} from "@stellar/freighter-api";
import type { NetworkId } from "@/types";

export class FreighterNotInstalledError extends Error {
  constructor() {
    super("Freighter wallet extension is not installed.");
    this.name = "FreighterNotInstalledError";
  }
}

export class FreighterAccessDeniedError extends Error {
  constructor(detail?: string) {
    super(detail || "Access to Freighter was denied.");
    this.name = "FreighterAccessDeniedError";
  }
}

async function assertInstalled(): Promise<void> {
  const { isConnected: connected, error } = await isConnected();
  if (error || !connected) {
    throw new FreighterNotInstalledError();
  }
}

/** Connects to Freighter, prompting the user for access if not already granted, and returns the active public key. */
export async function connectFreighter(): Promise<string> {
  await assertInstalled();

  const { isAllowed: allowed } = await isAllowed();
  if (!allowed) {
    const { isAllowed: granted, error } = await setAllowed();
    if (error || !granted) {
      throw new FreighterAccessDeniedError(error?.message);
    }
  }

  const { address, error } = await requestAccess();
  if (error || !address) {
    throw new FreighterAccessDeniedError(error?.message);
  }

  return address;
}

export async function getFreighterAddress(): Promise<string | null> {
  try {
    await assertInstalled();
    const { address, error } = await getAddress();
    if (error || !address) return null;
    return address;
  } catch {
    return null;
  }
}

const FREIGHTER_NETWORK_MAP: Record<string, NetworkId> = {
  PUBLIC: "mainnet",
  TESTNET: "testnet",
  FUTURENET: "futurenet",
};

export async function getFreighterNetwork(): Promise<NetworkId | null> {
  try {
    const { network, error } = await getNetwork();
    if (error || !network) return null;
    return FREIGHTER_NETWORK_MAP[network] ?? null;
  } catch {
    return null;
  }
}

export async function signTransactionXdr(
  xdr: string,
  networkPassphrase: string,
  address: string
): Promise<string> {
  const { signedTxXdr, error } = await freighterSignTransaction(xdr, {
    networkPassphrase,
    address,
  });

  if (error || !signedTxXdr) {
    throw new Error(error?.message || "Transaction signing was rejected.");
  }

  return signedTxXdr;
}

export async function isFreighterInstalled(): Promise<boolean> {
  try {
    const { isConnected: connected } = await isConnected();
    return !!connected;
  } catch {
    return false;
  }
}
