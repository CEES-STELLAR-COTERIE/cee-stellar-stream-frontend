"use client";

import { useState } from "react";
import { useWallet } from "@/hooks/useWallet";
import { truncateAddress } from "@/lib/format";
import { Spinner } from "@/components/ui/Spinner";
import { CopyButton } from "@/components/ui/CopyButton";

export function ConnectButton() {
  const { isConnected, isConnecting, publicKey, error, connect, disconnect } = useWallet();
  const [menuOpen, setMenuOpen] = useState(false);

  function handleConnect() {
    connect().catch(() => {
      // Error is already captured in the hook's shared state and rendered below.
    });
  }

  if (isConnected && publicKey) {
    return (
      <div className="relative">
        <button
          onClick={() => setMenuOpen((v) => !v)}
          className="flex items-center gap-2 rounded-full border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground transition hover:border-accent"
        >
          <span className="h-2 w-2 rounded-full bg-live" />
          {truncateAddress(publicKey)}
        </button>

        {menuOpen && (
          <>
            <button
              aria-label="Close menu"
              className="fixed inset-0 z-10 cursor-default"
              onClick={() => setMenuOpen(false)}
            />
            <div className="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-border bg-surface-raised p-3 shadow-xl">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-mono text-xs text-muted">{publicKey}</span>
                <CopyButton value={publicKey} label="Copy address" />
              </div>
              <button
                onClick={() => {
                  disconnect();
                  setMenuOpen(false);
                }}
                className="mt-3 w-full rounded-lg border border-border px-3 py-2 text-left text-sm text-foreground transition hover:border-danger hover:text-danger"
              >
                Disconnect
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        onClick={handleConnect}
        disabled={isConnecting}
        className="flex items-center gap-2 rounded-full bg-accent-gradient px-4 py-1.5 text-sm font-semibold text-white shadow-lg shadow-accent/20 transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isConnecting && <Spinner size="sm" className="border-white/30 border-t-white" />}
        {isConnecting ? "Connecting…" : "Connect Wallet"}
      </button>
      {error && <span className="max-w-[220px] text-right text-xs text-danger">{error}</span>}
    </div>
  );
}
