"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { NetworkId, WalletState } from "@/types";
import {
  connectFreighter,
  getFreighterAddress,
  getFreighterNetwork,
  FreighterNotInstalledError,
} from "@/lib/freighter";
import { DEFAULT_NETWORK } from "@/lib/stellar";

/**
 * Wallet connection is app-wide state, but we don't want to force every page
 * through a React Context Provider wrapping a (server-rendered) layout.
 * Instead this is a tiny external store shared by module reference and
 * subscribed to via useSyncExternalStore, so any component can call
 * useWallet() and see the same connection state without a provider tree.
 */

const AUTOCONNECT_KEY = "stellar-stream:wallet:autoconnect";

let state: WalletState = {
  isConnected: false,
  isConnecting: false,
  publicKey: null,
  network: DEFAULT_NETWORK,
  error: null,
};

const listeners = new Set<() => void>();

function setState(patch: Partial<WalletState>): void {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot(): WalletState {
  return state;
}

function getServerSnapshot(): WalletState {
  return state;
}

let attemptedAutoConnect = false;

async function autoConnectIfRemembered(): Promise<void> {
  if (attemptedAutoConnect || typeof window === "undefined") return;
  attemptedAutoConnect = true;

  if (window.localStorage.getItem(AUTOCONNECT_KEY) !== "1") return;

  const address = await getFreighterAddress();
  if (!address) return;

  const network = (await getFreighterNetwork()) ?? DEFAULT_NETWORK;
  setState({ isConnected: true, publicKey: address, network, error: null });
}

export function useWallet() {
  const walletState = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  if (typeof window !== "undefined") {
    void autoConnectIfRemembered();
  }

  const connect = useCallback(async () => {
    setState({ isConnecting: true, error: null });
    try {
      const address = await connectFreighter();
      const network = (await getFreighterNetwork()) ?? DEFAULT_NETWORK;
      window.localStorage.setItem(AUTOCONNECT_KEY, "1");
      setState({ isConnected: true, isConnecting: false, publicKey: address, network, error: null });
    } catch (err) {
      const message =
        err instanceof FreighterNotInstalledError
          ? "Freighter wallet isn't installed. Install the browser extension to connect."
          : err instanceof Error
            ? err.message
            : "Failed to connect wallet.";
      setState({ isConnecting: false, error: message });
      throw err;
    }
  }, []);

  const disconnect = useCallback(() => {
    window.localStorage.removeItem(AUTOCONNECT_KEY);
    setState({ isConnected: false, publicKey: null, error: null });
  }, []);

  const setNetwork = useCallback((network: NetworkId) => {
    setState({ network });
  }, []);

  return { ...walletState, connect, disconnect, setNetwork };
}
