"use client";

import { useState, useCallback, useEffect } from "react";

export interface ToolkitConnection {
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  category: string | null;
  enabled: boolean;
  connectionStatus: "none" | "pending" | "active" | "expired" | "revoked";
  connectedAt: string | null;
  lastUsedAt: string | null;
}

export function useConnections() {
  const [toolkits, setToolkits] = useState<ToolkitConnection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/connections");
      if (!res.ok) throw new Error("Failed to load connections");
      const data = await res.json();
      setToolkits(data.toolkits ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const connect = useCallback(
    async (slug: string): Promise<boolean> => {
      try {
        // Initiate OAuth — get redirect URL
        const res = await fetch(`/api/connections/${slug}`, {
          method: "POST",
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error || "Failed to connect");
          return false;
        }

        const { redirectUrl } = await res.json();

        // Open OAuth in popup
        const popup = window.open(
          redirectUrl,
          `connect-${slug}`,
          "width=600,height=700,scrollbars=yes",
        );

        if (!popup) {
          setError("Popup blocked. Please allow popups for this site.");
          return false;
        }

        // Poll for popup close (user completed or cancelled OAuth)
        return new Promise<boolean>((resolve) => {
          const interval = setInterval(() => {
            if (popup.closed) {
              clearInterval(interval);
              // Refresh to get updated status
              refresh().then(() => resolve(true));
            }
          }, 500);

          // Timeout after 5 minutes
          setTimeout(() => {
            clearInterval(interval);
            if (!popup.closed) popup.close();
            refresh().then(() => resolve(false));
          }, 5 * 60 * 1000);
        });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Connection failed");
        return false;
      }
    },
    [refresh],
  );

  const disconnect = useCallback(
    async (slug: string): Promise<boolean> => {
      // Optimistic update
      setToolkits((prev) =>
        prev.map((t) =>
          t.slug === slug ? { ...t, connectionStatus: "none" as const } : t,
        ),
      );

      try {
        const res = await fetch(`/api/connections/${slug}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          refresh(); // Revert
          return false;
        }
        return true;
      } catch {
        refresh(); // Revert
        return false;
      }
    },
    [refresh],
  );

  // Group toolkits by category
  const grouped = toolkits.reduce(
    (acc, tk) => {
      const cat = tk.category ?? "Other";
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(tk);
      return acc;
    },
    {} as Record<string, ToolkitConnection[]>,
  );

  return {
    toolkits,
    grouped,
    loading,
    error,
    connect,
    disconnect,
    refresh,
  };
}
