"use client";

import { KNOWN_TOKENS } from "@/lib/contracts";
import type { Token } from "@/types";

interface AmountInputProps {
  amount: string;
  onAmountChange: (value: string) => void;
  token: Token;
  onTokenChange: (token: Token) => void;
}

export function AmountInput({ amount, onAmountChange, token, onTokenChange }: AmountInputProps) {
  return (
    <div>
      <label htmlFor="amount" className="mb-1.5 block text-sm font-medium text-foreground">
        Total amount
      </label>
      <div className="flex overflow-hidden rounded-xl border border-border bg-surface-raised focus-within:border-accent">
        <input
          id="amount"
          type="text"
          inputMode="decimal"
          value={amount}
          onChange={(e) => onAmountChange(e.target.value.replace(/[^0-9.]/g, ""))}
          placeholder="0.00"
          className="w-full bg-transparent px-3.5 py-3 text-sm text-foreground outline-none tabular"
        />
        <select
          value={token.code}
          onChange={(e) => {
            const next = KNOWN_TOKENS.find((t) => t.code === e.target.value);
            if (next) onTokenChange(next);
          }}
          className="cursor-pointer border-l border-border bg-surface-raised px-3 text-sm font-medium text-foreground outline-none"
        >
          {KNOWN_TOKENS.map((t) => (
            <option key={t.code} value={t.code}>
              {t.code}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-1.5 text-xs text-muted">The full amount that will vest over the stream&apos;s duration.</p>
    </div>
  );
}
