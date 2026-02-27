"use client";

import { useState, useEffect } from "react";
import {
  useConnections,
  type ToolkitConnection,
} from "@/hooks/useConnections";
import { UpgradePrompt } from "@/components/billing/upgrade-prompt";
import { cn, formatRelativeDate } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Plug,
  Unplug,
  ExternalLink,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
} from "lucide-react";

const statusConfig = {
  none: { label: "Not connected", icon: Plug, color: "text-muted-foreground" },
  pending: { label: "Pending", icon: Clock, color: "text-warning" },
  active: { label: "Connected", icon: CheckCircle2, color: "text-success" },
  expired: { label: "Expired", icon: AlertTriangle, color: "text-warning" },
  revoked: { label: "Disconnected", icon: XCircle, color: "text-muted-foreground" },
} as const;

function ToolkitCard({
  toolkit,
  onConnect,
  onDisconnect,
}: {
  toolkit: ToolkitConnection;
  onConnect: () => void;
  onDisconnect: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const status = statusConfig[toolkit.connectionStatus];
  const StatusIcon = status.icon;
  const isConnected = toolkit.connectionStatus === "active";

  return (
    <div className="flex flex-col justify-between rounded-lg border border-border bg-background p-4">
      <div>
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-lg font-semibold uppercase">
              {toolkit.icon ?? toolkit.slug.charAt(0)}
            </div>
            <div>
              <h3 className="font-medium">{toolkit.name}</h3>
              <div className={cn("flex items-center gap-1 text-xs", status.color)}>
                <StatusIcon className="h-3.5 w-3.5" />
                {status.label}
              </div>
            </div>
          </div>
        </div>

        {toolkit.description && (
          <p className="mt-3 text-sm text-muted-foreground">
            {toolkit.description}
          </p>
        )}

        {isConnected && toolkit.connectedAt && (
          <p className="mt-2 text-xs text-muted-foreground">
            Connected {formatRelativeDate(toolkit.connectedAt)}
            {toolkit.lastUsedAt &&
              ` · Last used ${formatRelativeDate(toolkit.lastUsedAt)}`}
          </p>
        )}
      </div>

      <div className="mt-4">
        {isConnected ? (
          confirming ? (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  onDisconnect();
                  setConfirming(false);
                }}
              >
                <Unplug className="mr-1 h-3.5 w-3.5" />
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
              variant="outline"
              onClick={() => setConfirming(true)}
            >
              <Unplug className="mr-1 h-3.5 w-3.5" />
              Disconnect
            </Button>
          )
        ) : (
          <Button size="sm" onClick={onConnect}>
            <ExternalLink className="mr-1 h-3.5 w-3.5" />
            Connect
          </Button>
        )}
      </div>
    </div>
  );
}

export default function ConnectionsPage() {
  const { grouped, toolkits, loading, error, connect, disconnect } =
    useConnections();
  const [connectionLimit, setConnectionLimit] = useState<{
    used: number;
    limit: number;
  } | null>(null);

  useEffect(() => {
    async function fetchLimits() {
      try {
        const res = await fetch("/api/settings/billing");
        if (!res.ok) return;
        const data = await res.json();
        setConnectionLimit(data.connections);
      } catch {
        // Non-critical
      }
    }
    fetchLimits();
  }, [toolkits]);

  if (loading) {
    return (
      <div className="flex items-center justify-center p-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  const categories = Object.keys(grouped).sort();
  const isLimitError =
    error?.toLowerCase().includes("connection limit") ||
    error?.toLowerCase().includes("limit reached");

  return (
    <div className="overflow-y-auto p-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Connected Apps</h1>
            <p className="mt-1 text-muted-foreground">
              Connect your apps to let AssistFlow perform actions on your behalf.
            </p>
          </div>
          {connectionLimit && (
            <span className="text-sm text-muted-foreground">
              {connectionLimit.used} / {connectionLimit.limit} apps
            </span>
          )}
        </div>

        {error &&
          (isLimitError ? (
            <div className="mt-4">
              <UpgradePrompt message={error} />
            </div>
          ) : (
            <div className="mt-4 rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {error}
            </div>
          ))}

        {categories.length === 0 && (
          <p className="mt-8 text-center text-muted-foreground">
            No toolkits are available yet. Contact an admin to enable toolkits.
          </p>
        )}

        {categories.map((category) => (
          <div key={category} className="mt-8">
            <h2 className="mb-3 text-sm font-medium uppercase tracking-wider text-muted-foreground">
              {category}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {grouped[category].map((tk) => (
                <ToolkitCard
                  key={tk.slug}
                  toolkit={tk}
                  onConnect={() => connect(tk.slug)}
                  onDisconnect={() => disconnect(tk.slug)}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
