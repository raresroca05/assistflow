"use client";

import { useEffect, useState, useCallback } from "react";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, Loader2, Plus } from "lucide-react";

interface Toolkit {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  category: string | null;
  enabled: boolean;
}

export default function AdminToolkitsPage() {
  const [toolkits, setToolkits] = useState<Toolkit[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Add toolkit state
  const [newSlug, setNewSlug] = useState("");
  const [adding, setAdding] = useState(false);
  const [addMessage, setAddMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  const fetchToolkits = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/toolkits");
      if (!res.ok) return;
      const data = await res.json();
      setToolkits(data.toolkits ?? []);
    } catch {
      // Silently fail
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchToolkits();
  }, [fetchToolkits]);

  const addToolkit = async () => {
    if (!newSlug.trim()) return;
    setAdding(true);
    setAddMessage(null);

    try {
      const res = await fetch("/api/admin/toolkits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug: newSlug.trim() }),
      });
      const data = await res.json();

      if (res.ok) {
        setAddMessage({ text: `Added "${data.name}" successfully.`, type: "success" });
        setNewSlug("");
        fetchToolkits();
      } else {
        setAddMessage({ text: data.error ?? "Failed to add toolkit.", type: "error" });
      }
    } catch {
      setAddMessage({ text: "Failed to add toolkit.", type: "error" });
    } finally {
      setAdding(false);
    }
  };

  const toggleToolkit = async (slug: string, enabled: boolean) => {
    // Optimistic update
    setToolkits((prev) =>
      prev.map((t) => (t.slug === slug ? { ...t, enabled } : t)),
    );

    try {
      const res = await fetch("/api/admin/toolkits", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, enabled }),
      });
      if (!res.ok) fetchToolkits(); // Revert on failure
    } catch {
      fetchToolkits();
    }
  };

  const filtered = search
    ? toolkits.filter(
        (t) =>
          t.name.toLowerCase().includes(search.toLowerCase()) ||
          t.slug.toLowerCase().includes(search.toLowerCase()) ||
          t.category?.toLowerCase().includes(search.toLowerCase()),
      )
    : toolkits;

  // Group by category
  const grouped = filtered.reduce(
    (acc, tk) => {
      const cat = tk.category ?? "Other";
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(tk);
      return acc;
    },
    {} as Record<string, Toolkit[]>,
  );

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div>
      <h1 className="text-2xl font-bold">Toolkit Management</h1>
      <p className="mt-1 text-muted-foreground">
        Enable or disable toolkits available to users
      </p>

      {/* Add toolkit from Composio */}
      <div className="mt-6 rounded-lg border border-border bg-background p-4">
        <p className="text-sm font-medium">Add from Composio</p>
        <div className="mt-2 flex items-center gap-2">
          <Input
            value={newSlug}
            onChange={(e) => setNewSlug(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addToolkit()}
            placeholder="Enter toolkit slug (e.g. hubspot, dropbox)..."
            className="max-w-sm"
          />
          <Button onClick={addToolkit} disabled={adding || !newSlug.trim()}>
            {adding ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="mr-2 h-4 w-4" />
            )}
            Add
          </Button>
        </div>
        {addMessage && (
          <p
            className={cn(
              "mt-2 text-sm",
              addMessage.type === "success"
                ? "text-success"
                : "text-destructive",
            )}
          >
            {addMessage.text}
          </p>
        )}
      </div>

      <div className="relative mt-6 max-w-sm">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search toolkits..."
          className="pl-10"
        />
      </div>

      {Object.entries(grouped)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([category, tks]) => (
          <div key={category} className="mt-6">
            <h2 className="mb-2 text-sm font-medium uppercase tracking-wider text-muted-foreground">
              {category}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tks.map((tk) => (
                <div
                  key={tk.slug}
                  className="flex items-center justify-between rounded-lg border border-border bg-background p-4"
                >
                  <div>
                    <p className="font-medium">{tk.name}</p>
                    <p className="text-xs text-muted-foreground">{tk.slug}</p>
                    {tk.description && (
                      <p className="mt-1 text-sm text-muted-foreground">
                        {tk.description}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => toggleToolkit(tk.slug, !tk.enabled)}
                    className={cn(
                      "relative h-6 w-11 rounded-full transition-colors",
                      tk.enabled ? "bg-primary" : "bg-muted",
                    )}
                    role="switch"
                    aria-checked={tk.enabled}
                  >
                    <span
                      className={cn(
                        "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
                        tk.enabled ? "left-[22px]" : "left-0.5",
                      )}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
    </div>
  );
}
