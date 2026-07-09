"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { useWallet } from "@/hooks/useWallet";
import { NETWORKS } from "@/lib/stellar";
import type { NetworkId } from "@/types";

const ORDER: NetworkId[] = ["mainnet", "testnet", "futurenet"];

export function NetworkSelector() {
  const { network, setNetwork } = useWallet();
  const [open, setOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-xs font-medium text-muted transition hover:border-accent hover:text-foreground"
      >
        <span
          className={clsx("h-1.5 w-1.5 rounded-full", network === "mainnet" ? "bg-live" : "bg-warn")}
        />
        {NETWORKS[network].label}
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-3 w-3">
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <>
          <button aria-label="Close menu" className="fixed inset-0 z-10 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-20 mt-2 w-40 overflow-hidden rounded-xl border border-border bg-surface-raised shadow-xl">
            {ORDER.map((id) => (
              <button
                key={id}
                onClick={() => {
                  setNetwork(id);
                  setOpen(false);
                }}
                className={clsx(
                  "flex w-full items-center justify-between px-3 py-2 text-left text-sm transition hover:bg-white/5",
                  id === network ? "text-accent" : "text-foreground"
                )}
              >
                {NETWORKS[id].label}
                {id === network && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="h-3.5 w-3.5">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M20 6 9 17l-5-5" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
