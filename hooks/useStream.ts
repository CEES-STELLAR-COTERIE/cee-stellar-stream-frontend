"use client";

import { useCallback, useEffect, useState } from "react";
import type { Stream } from "@/types";
import { contractClient } from "@/lib/contracts";

interface UseStreamResult {
  stream: Stream | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<Stream | null>;
}

/** Loads a single stream by id and exposes a refetch for after withdraw/cancel actions. */
export function useStream(id: string): UseStreamResult {
  const [stream, setStream] = useState<Stream | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStream = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await contractClient.getStream(id);
      setStream(result);
      if (!result) setError("Stream not found.");
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load stream.";
      setError(message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void fetchStream();
  }, [fetchStream]);

  return { stream, isLoading, error, refetch: fetchStream };
}
