"use client";

import { useEffect, useState } from "react";
import { Users, Puzzle, MessageSquare, Shield } from "lucide-react";

interface DashboardStats {
  userCount: number;
  enabledToolkits: number;
  totalToolkits: number;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);

  useEffect(() => {
    async function fetchStats() {
      try {
        const [usersRes, toolkitsRes] = await Promise.all([
          fetch("/api/admin/users?limit=1"),
          fetch("/api/admin/toolkits"),
        ]);
        const usersData = usersRes.ok ? await usersRes.json() : null;
        const toolkitsData = toolkitsRes.ok ? await toolkitsRes.json() : null;

        setStats({
          userCount: usersData?.total ?? 0,
          enabledToolkits:
            toolkitsData?.toolkits?.filter(
              (t: { enabled: boolean }) => t.enabled,
            ).length ?? 0,
          totalToolkits: toolkitsData?.toolkits?.length ?? 0,
        });
      } catch {
        // Silently fail
      }
    }
    fetchStats();
  }, []);

  const cards = [
    {
      label: "Total Users",
      value: stats?.userCount ?? "—",
      icon: Users,
    },
    {
      label: "Enabled Toolkits",
      value: stats
        ? `${stats.enabledToolkits} / ${stats.totalToolkits}`
        : "—",
      icon: Puzzle,
    },
    {
      label: "Platform",
      value: "AssistFlow",
      icon: MessageSquare,
    },
    {
      label: "Security",
      value: "CASA Tier 2",
      icon: Shield,
    },
  ];

  return (
    <div>
      <h1 className="text-2xl font-bold">Admin Dashboard</h1>
      <p className="mt-1 text-muted-foreground">
        Platform overview and management
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <div
            key={label}
            className="rounded-lg border border-border bg-background p-5"
          >
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">{label}</p>
              <Icon className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-2 text-2xl font-bold">{value}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
