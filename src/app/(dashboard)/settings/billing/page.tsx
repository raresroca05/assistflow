"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { PLAN_LIMITS } from "@/lib/plans";
import {
  Loader2,
  CheckCircle2,
  AlertTriangle,
  CreditCard,
  Zap,
} from "lucide-react";

interface BillingData {
  plan: keyof typeof PLAN_LIMITS;
  tokens: { used: number; limit: number; chat: number; workflow: number };
  connections: { used: number; limit: number };
  subscription: {
    status: string;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
  } | null;
}

function formatTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return n.toString();
}

function UsageMeter({
  label,
  used,
  limit,
}: {
  label: string;
  used: number;
  limit: number;
}) {
  const pct = limit > 0 ? Math.min((used / limit) * 100, 100) : 0;
  const color =
    pct >= 90
      ? "bg-destructive"
      : pct >= 70
        ? "bg-warning"
        : "bg-primary";

  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">
          {label.includes("Token")
            ? `${formatTokens(used)} / ${formatTokens(limit)}`
            : `${used} / ${limit}`}
        </span>
      </div>
      <div className="mt-2 h-2.5 w-full rounded-full bg-muted">
        <div
          className={`h-2.5 rounded-full transition-all ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {pct.toFixed(0)}% used
      </p>
    </div>
  );
}

const planNames: Record<string, string> = {
  FREE: "Free",
  BASIC: "Basic",
  PRO: "Pro",
};

export default function BillingPage() {
  const [data, setData] = useState<BillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  useEffect(() => {
    async function fetchBilling() {
      try {
        const res = await fetch("/api/settings/billing");
        if (!res.ok) return;
        setData(await res.json());
      } catch {
        // Silently fail
      } finally {
        setLoading(false);
      }
    }
    fetchBilling();
  }, []);

  const handleUpgrade = async (plan: "BASIC" | "PRO") => {
    setActionLoading(plan);
    setMessage(null);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const result = await res.json();
      if (res.ok && result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
      } else {
        setMessage({ text: result.error ?? "Failed to start checkout", type: "error" });
      }
    } catch {
      setMessage({ text: "Failed to start checkout", type: "error" });
    } finally {
      setActionLoading(null);
    }
  };

  const handleManage = async () => {
    setActionLoading("portal");
    setMessage(null);
    try {
      const res = await fetch("/api/billing/portal", { method: "POST" });
      const result = await res.json();
      if (res.ok && result.portalUrl) {
        window.location.href = result.portalUrl;
      } else {
        setMessage({ text: result.error ?? "Failed to open portal", type: "error" });
      }
    } catch {
      setMessage({ text: "Failed to open billing portal", type: "error" });
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-2xl p-8">
        <p className="text-muted-foreground">Failed to load billing data.</p>
      </div>
    );
  }

  const isPayingUser = data.plan !== "FREE";

  return (
    <div className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">Billing & Usage</h1>
      <p className="mt-1 text-muted-foreground">
        Manage your subscription and track usage
      </p>

      {message && (
        <div
          className={`mt-4 rounded-md px-4 py-2 text-sm ${
            message.type === "success"
              ? "bg-success/10 text-success"
              : "bg-destructive/10 text-destructive"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Current Plan */}
      <div className="mt-8 rounded-lg border border-border bg-background p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Zap className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">
                {planNames[data.plan] ?? data.plan} Plan
              </h2>
              {data.subscription && (
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  {data.subscription.status === "active" ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5 text-warning" />
                  )}
                  {data.subscription.status === "active"
                    ? "Active"
                    : data.subscription.status}
                  {data.subscription.cancelAtPeriodEnd &&
                    " (cancels at period end)"}
                  {data.subscription.currentPeriodEnd && (
                    <span>
                      &middot; Renews{" "}
                      {new Date(
                        data.subscription.currentPeriodEnd,
                      ).toLocaleDateString()}
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
          {isPayingUser && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleManage}
              disabled={actionLoading === "portal"}
            >
              {actionLoading === "portal" ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <CreditCard className="mr-2 h-4 w-4" />
              )}
              Manage
            </Button>
          )}
        </div>
      </div>

      {/* Usage */}
      <div className="mt-6 rounded-lg border border-border bg-background p-6">
        <h2 className="text-lg font-semibold">Usage This Month</h2>
        <div className="mt-4 space-y-6">
          <UsageMeter
            label="Total Token Usage"
            used={data.tokens.used}
            limit={data.tokens.limit}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-md bg-muted/50 p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Chat</span>
                <span className="text-muted-foreground">
                  {formatTokens(data.tokens.chat)}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-muted">
                <div
                  className="h-1.5 rounded-full bg-primary/70 transition-all"
                  style={{
                    width: `${data.tokens.limit > 0 ? Math.min((data.tokens.chat / data.tokens.limit) * 100, 100) : 0}%`,
                  }}
                />
              </div>
            </div>
            <div className="rounded-md bg-muted/50 p-3">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium">Workflows</span>
                <span className="text-muted-foreground">
                  {formatTokens(data.tokens.workflow)}
                </span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-muted">
                <div
                  className="h-1.5 rounded-full bg-primary/70 transition-all"
                  style={{
                    width: `${data.tokens.limit > 0 ? Math.min((data.tokens.workflow / data.tokens.limit) * 100, 100) : 0}%`,
                  }}
                />
              </div>
            </div>
          </div>
          <UsageMeter
            label="Connected Apps"
            used={data.connections.used}
            limit={data.connections.limit}
          />
        </div>
      </div>

      {/* Upgrade Options */}
      {data.plan !== "PRO" && (
        <div className="mt-6 rounded-lg border border-border bg-background p-6">
          <h2 className="text-lg font-semibold">Upgrade Your Plan</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Get more tokens and connected apps
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {data.plan === "FREE" && (
              <div className="rounded-lg border border-border p-4">
                <h3 className="font-semibold">Basic</h3>
                <p className="text-2xl font-bold">
                  &euro;5<span className="text-sm font-normal text-muted-foreground">/mo</span>
                </p>
                <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                  <li>10 connected apps</li>
                  <li>1.5M tokens/month</li>
                </ul>
                <Button
                  className="mt-4 w-full"
                  onClick={() => handleUpgrade("BASIC")}
                  disabled={actionLoading === "BASIC"}
                >
                  {actionLoading === "BASIC" && (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  )}
                  Upgrade to Basic
                </Button>
              </div>
            )}

            <div className="rounded-lg border border-primary/50 bg-primary/5 p-4">
              <h3 className="font-semibold">Pro</h3>
              <p className="text-2xl font-bold">
                &euro;20<span className="text-sm font-normal text-muted-foreground">/mo</span>
              </p>
              <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                <li>50 connected apps</li>
                <li>10M tokens/month</li>
              </ul>
              <Button
                className="mt-4 w-full"
                onClick={() => handleUpgrade("PRO")}
                disabled={actionLoading === "PRO"}
              >
                {actionLoading === "PRO" && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Upgrade to Pro
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
