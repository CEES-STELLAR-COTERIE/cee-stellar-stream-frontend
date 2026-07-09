"use client";

import { useCallback, useEffect, useState } from "react";
import type { Stream } from "@/types";
import { contractClient } from "@/lib/contracts";

export type StreamRole = "sender" | "recipient";

interface UseStreamsResult {
  streams: Stream[];
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/** Loads all streams where `publicKey` is the given role, from the contract client (real or mock). */
export function useStreams(role: StreamRole, publicKey: string | null): UseStreamsResult {
  const [streams, setStreams] = useState<Stream[]>([]);
  const [isLoading, setIsLoading] = useState(!!publicKey);
  const [error, setError] = useState<string | null>(null);

  const fetchStreams = useCallback(async () => {
    if (!publicKey) {
      setStreams([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      const result =
        role === "sender" ? await contractClient.listBySender(publicKey) : await contractClient.listByRecipient(publicKey);
      setStreams(result.sort((a, b) => b.createdAt - a.createdAt));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load streams.");
    } finally {
      setIsLoading(false);
    }
  }, [role, publicKey]);

  useEffect(() => {
    void fetchStreams();
  }, [fetchStreams]);

  return { streams, isLoading, error, refetch: fetchStreams };
}
