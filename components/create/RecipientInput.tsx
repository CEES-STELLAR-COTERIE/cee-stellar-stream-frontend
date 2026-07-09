"use client";

import { isValidStellarAddress } from "@/lib/stellar";

interface RecipientInputProps {
  value: string;
  onChange: (value: string) => void;
}

export function RecipientInput({ value, onChange }: RecipientInputProps) {
  const trimmed = value.trim();
  const isValid = trimmed.length === 0 || isValidStellarAddress(trimmed);
  const showError = trimmed.length > 0 && !isValid;

  return (
    <div>
      <label htmlFor="recipient" className="mb-1.5 block text-sm font-medium text-foreground">
        Recipient address
      </label>
      <div className="relative">
        <input
          id="recipient"
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="G..."
          spellCheck={false}
          autoComplete="off"
          className={`w-full rounded-xl border bg-surface-raised px-3.5 py-3 pr-10 font-mono text-sm text-foreground outline-none transition placeholder:text-muted focus:border-accent ${
            showError ? "border-danger" : "border-border"
          }`}
        />
        {trimmed.length > 0 && isValid && (
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-live"
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M20 6 9 17l-5-5" />
          </svg>
        )}
      </div>
      {showError ? (
        <p className="mt-1.5 text-xs text-danger">That doesn&apos;t look like a valid Stellar address (should start with G and be 56 characters).</p>
      ) : (
        <p className="mt-1.5 text-xs text-muted">The Stellar wallet address that will receive this stream.</p>
      )}
    </div>
  );
}
