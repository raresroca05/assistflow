"use client";

import { useState, useCallback, useEffect } from "react";

export interface WorkflowSummary {
  id: string;
  prompt: string;
  intervalValue: number;
  intervalUnit: string;
  status: string;
  conversationId: string | null;
  nextRunAt: string;
  lastRunAt: string | null;
  createdAt: string;
  _count: { executions: number };
  executions: Array<{
    status: string;
    startedAt: string;
    completedAt: string | null;
  }>;
}

export function useWorkflows() {
  const [workflows, setWorkflows] = useState<WorkflowSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/workflows");
      if (!res.ok) throw new Error("Failed to load workflows");
      const data = await res.json();
      setWorkflows(data.workflows ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const createWorkflow = useCallback(
    async (input: {
      prompt: string;
      intervalValue: number;
      intervalUnit: string;
      active?: boolean;
    }): Promise<string | null> => {
      try {
        const res = await fetch("/api/workflows", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(input),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error || "Failed to create workflow");
          return null;
        }
        const data = await res.json();
        await refresh();
        return data.id;
      } catch (err) {
        setError(err instanceof Error ? err.message : "Creation failed");
        return null;
      }
    },
    [refresh],
  );

  const pauseWorkflow = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/workflows/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "pause" }),
      });
      if (res.ok) await refresh();
    },
    [refresh],
  );

  const resumeWorkflow = useCallback(
    async (id: string) => {
      const res = await fetch(`/api/workflows/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "resume" }),
      });
      if (res.ok) await refresh();
    },
    [refresh],
  );

  const deleteWorkflow = useCallback(
    async (id: string) => {
      setWorkflows((prev) => prev.filter((w) => w.id !== id));
      const res = await fetch(`/api/workflows/${id}`, { method: "DELETE" });
      if (!res.ok) await refresh();
    },
    [refresh],
  );

  const runWorkflow = useCallback(
    async (
      id: string,
    ): Promise<{ conversationId: string } | null> => {
      try {
        const res = await fetch(`/api/workflows/${id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "run" }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error || "Failed to run workflow");
          return null;
        }
        const data = await res.json();
        await refresh();
        return { conversationId: data.conversationId };
      } catch (err) {
        setError(err instanceof Error ? err.message : "Run failed");
        return null;
      }
    },
    [refresh],
  );

  return {
    workflows,
    loading,
    error,
    createWorkflow,
    pauseWorkflow,
    resumeWorkflow,
    deleteWorkflow,
    runWorkflow,
    refresh,
  };
}
