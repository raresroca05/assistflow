"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Shield, Database, CreditCard } from "lucide-react";

interface UserProfile {
  id: string;
  name: string | null;
  email: string;
  createdAt: string;
  hasPassword: boolean;
}

export default function SettingsPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  useEffect(() => {
    async function fetchProfile() {
      try {
        const res = await fetch("/api/settings/profile");
        if (!res.ok) return;
        const data = await res.json();
        setProfile(data);
        setName(data.name ?? "");
      } catch {
        // Silently fail
      } finally {
        setLoading(false);
      }
    }
    fetchProfile();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() || null }),
      });
      const data = await res.json();
      if (res.ok) {
        setMessage({ text: data.message, type: "success" });
      } else {
        setMessage({ text: data.error ?? "Failed to update.", type: "error" });
      }
    } catch {
      setMessage({ text: "Failed to update profile.", type: "error" });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">Settings</h1>
      <p className="mt-1 text-muted-foreground">
        Manage your profile and account
      </p>

      {/* Profile Section */}
      <div className="mt-8 rounded-lg border border-border bg-background p-6">
        <h2 className="text-lg font-semibold">Profile</h2>

        <div className="mt-4 space-y-4">
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              value={profile?.email ?? ""}
              disabled
              className="mt-1.5"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Email cannot be changed
            </p>
          </div>

          <div>
            <Label htmlFor="name">Display Name</Label>
            <Input
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="mt-1.5"
            />
          </div>

          {message && (
            <p
              className={
                message.type === "success"
                  ? "text-sm text-success"
                  : "text-sm text-destructive"
              }
            >
              {message.text}
            </p>
          )}

          <Button onClick={handleSave} disabled={saving}>
            {saving ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Save Changes
          </Button>
        </div>
      </div>

      {/* Quick Links */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link
          href="/settings/billing"
          className="flex items-center gap-3 rounded-lg border border-border bg-background p-4 transition-colors hover:bg-muted/50"
        >
          <CreditCard className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="font-medium">Billing & Usage</p>
            <p className="text-xs text-muted-foreground">
              Plan, tokens & subscriptions
            </p>
          </div>
        </Link>

        <Link
          href="/settings/security"
          className="flex items-center gap-3 rounded-lg border border-border bg-background p-4 transition-colors hover:bg-muted/50"
        >
          <Shield className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="font-medium">Security</p>
            <p className="text-xs text-muted-foreground">
              Password & sessions
            </p>
          </div>
        </Link>

        <Link
          href="/settings/data"
          className="flex items-center gap-3 rounded-lg border border-border bg-background p-4 transition-colors hover:bg-muted/50"
        >
          <Database className="h-5 w-5 text-muted-foreground" />
          <div>
            <p className="font-medium">Data & Privacy</p>
            <p className="text-xs text-muted-foreground">
              Export data & delete account
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
}
