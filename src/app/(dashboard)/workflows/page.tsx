"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useWorkflows, type WorkflowSummary } from "@/hooks/useWorkflows";
import { cn, formatRelativeDate, truncate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import {
  Loader2,
  Plus,
  Trash2,
  ChevronRight,
  Clock,
  Zap,
  Play,
  MessageSquare,
} from "lucide-react";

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

function WorkflowCard({
  workflow,
  onToggle,
  onDelete,
  onRun,
}: {
  workflow: WorkflowSummary;
  onToggle: (active: boolean) => void;
  onDelete: () => void;
  onRun: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [running, setRunning] = useState(false);
  const lastExec = workflow.executions[0];
  const isActive = workflow.status === "ACTIVE";

  const handleRun = async () => {
    setRunning(true);
    await onRun();
    setRunning(false);
  };

  return (
    <div className="flex flex-col justify-between rounded-lg border border-border bg-background p-4">
      <div>
        <div className="flex items-start justify-between gap-3">
          <p className="flex-1 text-sm font-medium leading-snug">
            {truncate(workflow.prompt, 100)}
          </p>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {isActive ? "Active" : "Paused"}
            </span>
            <Switch
              checked={isActive}
              onCheckedChange={onToggle}
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {intervalText(workflow.intervalValue, workflow.intervalUnit)}
          </span>
          {isActive && (
            <span>Next: {formatRelativeDate(workflow.nextRunAt)}</span>
          )}
          <span>
            {workflow._count.executions} execution
            {workflow._count.executions !== 1 ? "s" : ""}
          </span>
        </div>

        {lastExec && (
          <p className="mt-2 text-xs text-muted-foreground">
            Last run: {formatRelativeDate(lastExec.startedAt)} —{" "}
            <span
              className={cn(
                lastExec.status === "success"
                  ? "text-green-600 dark:text-green-400"
                  : lastExec.status === "failed"
                    ? "text-red-600 dark:text-red-400"
                    : "text-yellow-600 dark:text-yellow-400",
              )}
            >
              {lastExec.status}
            </span>
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center gap-2">
        <Button
          size="sm"
          variant="outline"
          onClick={handleRun}
          disabled={running}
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
              onClick={() => {
                onDelete();
                setConfirming(false);
              }}
            >
              Confirm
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
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" />
            Delete
          </Button>
        )}

        {workflow.conversationId && (
          <Link
            href={`/chat/${workflow.conversationId}`}
            className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
          >
            <MessageSquare className="h-3.5 w-3.5" />
            Chat
          </Link>
        )}

        <Link
          href={`/workflows/${workflow.id}`}
          className="ml-auto flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
        >
          Details
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

export default function WorkflowsPage() {
  const router = useRouter();
  const {
    workflows,
    loading,
    error,
    createWorkflow,
    pauseWorkflow,
    resumeWorkflow,
    deleteWorkflow,
    runWorkflow,
  } = useWorkflows();

  const [prompt, setPrompt] = useState("");
  const [intervalValue, setIntervalValue] = useState(1);
  const [intervalUnit, setIntervalUnit] = useState("DAY");
  const [active, setActive] = useState(true);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) {
      setFormError("Please enter a prompt.");
      return;
    }
    setFormError(null);
    setCreating(true);
    const id = await createWorkflow({
      prompt: prompt.trim(),
      intervalValue,
      intervalUnit,
      active,
    });
    setCreating(false);
    if (id) {
      setPrompt("");
      setIntervalValue(1);
      setIntervalUnit("DAY");
      setActive(true);
    }
  };

  const handleToggle = (id: string, nowActive: boolean) => {
    if (nowActive) {
      resumeWorkflow(id);
    } else {
      pauseWorkflow(id);
    }
  };

  const handleRun = async (id: string) => {
    const result = await runWorkflow(id);
    if (result?.conversationId) {
      router.push(`/chat/${result.conversationId}`);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="overflow-y-auto p-8">
      <div className="mx-auto max-w-4xl">
        <h1 className="text-2xl font-bold">Workflows</h1>
        <p className="mt-1 text-muted-foreground">
          Schedule recurring AI prompts that run automatically.
        </p>

        {/* Create form */}
        <form
          onSubmit={handleCreate}
          className="mt-6 rounded-lg border border-border bg-background p-4"
        >
          <h2 className="mb-3 flex items-center gap-2 text-sm font-medium">
            <Plus className="h-4 w-4" />
            New Workflow
          </h2>

          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder='Enter your prompt... e.g., "Summarize the latest tech news"'
            rows={3}
            className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />

          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div>
              <label className="mb-1 block text-xs text-muted-foreground">
                Every
              </label>
              <input
                type="number"
                min={1}
                max={365}
                value={intervalValue}
                onChange={(e) =>
                  setIntervalValue(Math.max(1, parseInt(e.target.value) || 1))
                }
                className="w-20 rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-muted-foreground">
                Interval
              </label>
              <select
                value={intervalUnit}
                onChange={(e) => setIntervalUnit(e.target.value)}
                className="rounded-md border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="HOUR">Hour(s)</option>
                <option value="DAY">Day(s)</option>
                <option value="WEEK">Week(s)</option>
                <option value="MONTH">Month(s)</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <Switch checked={active} onCheckedChange={setActive} />
              <span className="text-xs text-muted-foreground">
                {active ? "Active" : "Paused"}
              </span>
            </div>

            <Button type="submit" disabled={creating}>
              {creating ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Zap className="mr-1 h-4 w-4" />
              )}
              Create Workflow
            </Button>
          </div>

          {(formError || error) && (
            <div className="mt-3 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {formError || error}
            </div>
          )}
        </form>

        {/* Workflow list */}
        {workflows.length === 0 ? (
          <p className="mt-8 text-center text-muted-foreground">
            No workflows yet. Create one above to get started.
          </p>
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {workflows.map((w) => (
              <WorkflowCard
                key={w.id}
                workflow={w}
                onToggle={(nowActive) => handleToggle(w.id, nowActive)}
                onDelete={() => deleteWorkflow(w.id)}
                onRun={() => handleRun(w.id)}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
