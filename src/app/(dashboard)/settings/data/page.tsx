"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Download, AlertTriangle } from "lucide-react";

export default function DataSettingsPage() {
  const router = useRouter();
  const [exporting, setExporting] = useState(false);

  // Delete account state
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const handleExport = async () => {
    setExporting(true);
    try {
      const res = await fetch("/api/settings/export");
      if (!res.ok) return;

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `assistflow-export-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Silently fail
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteError("");
    setDeleting(true);

    try {
      const res = await fetch("/api/settings/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deletePassword || undefined }),
      });

      if (res.ok) {
        // Sign out and redirect to login
        await signOut({ redirectTo: "/login" });
      } else {
        const data = await res.json();
        setDeleteError(data.error ?? "Failed to delete account.");
      }
    } catch {
      setDeleteError("Failed to delete account.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">Data & Privacy</h1>
      <p className="mt-1 text-muted-foreground">
        Export your data or delete your account
      </p>

      {/* Data Export */}
      <div className="mt-8 rounded-lg border border-border bg-background p-6">
        <h2 className="text-lg font-semibold">Export Data</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Download all your data including conversations, messages, and
          connection history as a JSON file.
        </p>

        <Button
          onClick={handleExport}
          variant="outline"
          className="mt-4"
          disabled={exporting}
        >
          {exporting ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Download className="mr-2 h-4 w-4" />
          )}
          Download My Data
        </Button>
      </div>

      {/* Delete Account */}
      <div className="mt-6 rounded-lg border border-destructive/30 bg-background p-6">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-destructive" />
          <div>
            <h2 className="text-lg font-semibold text-destructive">
              Delete Account
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Permanently deactivate your account. Your data will be retained
              for a period per our data retention policy, then permanently
              removed. This action cannot be undone.
            </p>
          </div>
        </div>

        {!showDeleteConfirm ? (
          <Button
            variant="destructive"
            className="mt-4"
            onClick={() => setShowDeleteConfirm(true)}
          >
            Delete My Account
          </Button>
        ) : (
          <div className="mt-4 space-y-4 rounded-md border border-destructive/20 bg-destructive/5 p-4">
            <p className="text-sm font-medium">
              Are you sure? This will immediately sign you out and deactivate
              your account.
            </p>

            <div>
              <Label htmlFor="deletePassword">
                Enter your password to confirm
              </Label>
              <Input
                id="deletePassword"
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Your password"
                className="mt-1.5"
                autoComplete="current-password"
              />
            </div>

            {deleteError && (
              <p className="text-sm text-destructive">{deleteError}</p>
            )}

            <div className="flex gap-2">
              <Button
                variant="destructive"
                onClick={handleDeleteAccount}
                disabled={deleting || !deletePassword}
              >
                {deleting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : null}
                Yes, Delete My Account
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setShowDeleteConfirm(false);
                  setDeletePassword("");
                  setDeleteError("");
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
