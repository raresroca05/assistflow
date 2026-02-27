"use client";

import { useState, useEffect, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { cn, formatRelativeDate, formatDateTime } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Loader2,
  ArrowLeft,
  Trash2,
  Clock,
  MessageSquare,
  Zap,
  Play,
} from "lucide-react";

interface WorkflowExecution {
  id: string;
  conversationId: string | null;
  status: string;
  error: string | null;
  startedAt: string;
  completedAt: string | null;
}

interface WorkflowDetail {
  id: string;
  prompt: string;
  intervalValue: number;
  intervalUnit: string;
  status: string;
  conversationId: string | null;
  nextRunAt: string;
  lastRunAt: string | null;
  createdAt: string;
  executions: WorkflowExecution[];
}

const INTERVAL_LABELS: Record<string, string> = {
  HOUR: "hour",
  DAY: "day",
  WEEK: "week",
  MONTH: "month",
};

function intervalText(value: number, unit: string) {
  const label = INTERVAL_LABELS[unit] ?? unit.toLowerCase();
  return `Every ${value} ${label}${value > 1 ? "s" : ""}`;
}

export default function WorkflowDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [workflow, setWorkflow] = useState<WorkflowDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [running, setRunning] = useState(false);

  const fetchWorkflow = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch(`/api/workflows/${id}`);
      if (!res.ok) {
        if (res.status === 404) {
          setError("Workflow not found");
          return;
        }
        throw new Error("Failed to load workflow");
      }
      const data = await res.json();
      setWorkflow(data.workflow);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchWorkflow();
  }, [fetchWorkflow]);

  const handleToggle = async (active: boolean) => {
    if (!workflow) return;
    setActionLoading(true);
    const action = active ? "resume" : "pause";
    const res = await fetch(`/api/workflows/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    if (res.ok) await fetchWorkflow();
    setActionLoading(false);
  };

  const handleRun = async () => {
    setRunning(true);
    const res = await fetch(`/api/workflows/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "run" }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.conversationId) {
        router.push(`/chat/${data.conversationId}`);
        return;
      }
      await fetchWorkflow();
    }
    setRunning(false);
  };

  const handleDelete = async () => {
    setActionLoading(true);
    const res = await fetch(`/api/workflows/${id}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/workflows");
    }
    setActionLoading(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error || !workflow) {
    return (
      <div className="p-8">
        <div className="mx-auto max-w-4xl">
          <Link
            href="/workflows"
            className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Workflows
          </Link>
          <div className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {error || "Workflow not found"}
          </div>
        </div>
      </div>
    );
  }

  const isActive = workflow.status === "ACTIVE";

  return (
    <div className="overflow-y-auto p-8">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/workflows"
          className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Workflows
        </Link>

        {/* Header */}
        <div className="rounded-lg border border-border bg-background p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <Zap className="h-5 w-5 text-muted-foreground" />
                <h1 className="text-lg font-semibold">Workflow</h1>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm">
                {workflow.prompt}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-sm text-muted-foreground">
                {isActive ? "Active" : "Paused"}
              </span>
              <Switch
                checked={isActive}
                onCheckedChange={handleToggle}
                disabled={actionLoading || workflow.status === "DELETED"}
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="h-4 w-4" />
              {intervalText(workflow.intervalValue, workflow.intervalUnit)}
            </span>
            <span>Created {formatRelativeDate(workflow.createdAt)}</span>
            {workflow.lastRunAt && (
              <span>Last run {formatRelativeDate(workflow.lastRunAt)}</span>
            )}
            {isActive && (
              <span>Next run {formatRelativeDate(workflow.nextRunAt)}</span>
            )}
          </div>

          {workflow.conversationId && (
            <Link
              href={`/chat/${workflow.conversationId}`}
              className="mt-3 inline-flex items-center gap-1.5 text-sm text-primary hover:underline"
            >
              <MessageSquare className="h-4 w-4" />
              View full conversation history
            </Link>
          )}

          <div className="mt-4 flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={handleRun}
              disabled={running || actionLoading}
            >
              {running ? (
                <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="mr-1 h-3.5 w-3.5" />
              )}
              Run Now
            </Button>

            {confirming ? (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={actionLoading}
                >
                  Confirm Delete
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setConfirming(false)}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setConfirming(true)}
                disabled={actionLoading}
              >
                <Trash2 className="mr-1 h-3.5 w-3.5" />
                Delete
              </Button>
            )}
          </div>
        </div>

        {/* Execution History */}
        <h2 className="mt-8 text-lg font-semibold">Execution History</h2>

        {workflow.executions.length === 0 ? (
          <p className="mt-3 text-sm text-muted-foreground">
            No executions yet. The workflow will run on schedule, or click "Run
            Now" to execute it immediately.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wider text-muted-foreground">
                  <th className="pb-2 pr-4">Status</th>
                  <th className="pb-2 pr-4">Started</th>
                  <th className="pb-2 pr-4">Completed</th>
                  <th className="pb-2">Conversation</th>
                </tr>
              </thead>
              <tbody>
                {workflow.executions.map((exec) => (
                  <tr
                    key={exec.id}
                    className="border-b border-border/50 last:border-0"
                  >
                    <td className="py-2.5 pr-4">
                      <span
                        className={cn(
                          "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
                          exec.status === "success"
                            ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                            : exec.status === "failed"
                              ? "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400"
                              : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400",
                        )}
                      >
                        {exec.status}
                      </span>
                      {exec.error && (
                        <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                          {exec.error}
                        </p>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 text-muted-foreground">
                      {formatDateTime(exec.startedAt)}
                    </td>
                    <td className="py-2.5 pr-4 text-muted-foreground">
                      {exec.completedAt
                        ? formatDateTime(exec.completedAt)
                        : "—"}
                    </td>
                    <td className="py-2.5">
                      {exec.conversationId ? (
                        <Link
                          href={`/chat/${exec.conversationId}`}
                          className="flex items-center gap-1 text-primary hover:underline"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          View chat
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
