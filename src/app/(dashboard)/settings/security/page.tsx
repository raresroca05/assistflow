"use client";

import { useState, useEffect, useCallback } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Loader2, Trash2 } from "lucide-react";
import { formatRelativeDate } from "@/lib/utils";

interface SessionEntry {
  id: string;
  createdAt: string;
  expires: string;
}

export default function SecuritySettingsPage() {
  // Password change state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  // Sessions state
  const [sessions, setSessions] = useState<SessionEntry[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(true);
  const [terminatingAll, setTerminatingAll] = useState(false);

  const fetchSessions = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/sessions");
      if (!res.ok) return;
      const data = await res.json();
      setSessions(data.sessions ?? []);
    } catch {
      // Silently fail
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  const handleChangePassword = async () => {
    setPasswordMessage(null);

    if (newPassword !== confirmPassword) {
      setPasswordMessage({ text: "Passwords do not match.", type: "error" });
      return;
    }

    if (newPassword.length < 8) {
      setPasswordMessage({
        text: "Password must be at least 8 characters.",
        type: "error",
      });
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();

      if (res.ok) {
        setPasswordMessage({ text: data.message, type: "success" });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        // Refresh sessions since others may have been invalidated
        fetchSessions();
      } else {
        setPasswordMessage({
          text: data.error ?? "Failed to change password.",
          type: "error",
        });
      }
    } catch {
      setPasswordMessage({
        text: "Failed to change password.",
        type: "error",
      });
    } finally {
      setChangingPassword(false);
    }
  };

  const terminateSession = async (id: string) => {
    // Optimistic removal
    setSessions((prev) => prev.filter((s) => s.id !== id));
    try {
      const res = await fetch(`/api/settings/sessions/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) fetchSessions(); // Revert on failure
    } catch {
      fetchSessions();
    }
  };

  const terminateAllOther = async () => {
    setTerminatingAll(true);
    try {
      const res = await fetch("/api/settings/sessions", { method: "DELETE" });
      if (res.ok) {
        fetchSessions();
      }
    } catch {
      // Silently fail
    } finally {
      setTerminatingAll(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl p-8">
      <h1 className="text-2xl font-bold">Security</h1>
      <p className="mt-1 text-muted-foreground">
        Manage your password and active sessions
      </p>

      {/* Change Password */}
      <div className="mt-8 rounded-lg border border-border bg-background p-6">
        <h2 className="text-lg font-semibold">Change Password</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Changing your password will sign out all other sessions.
        </p>

        <div className="mt-4 space-y-4">
          <div>
            <Label htmlFor="currentPassword">Current Password</Label>
            <Input
              id="currentPassword"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="mt-1.5"
              autoComplete="current-password"
            />
          </div>

          <div>
            <Label htmlFor="newPassword">New Password</Label>
            <Input
              id="newPassword"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="mt-1.5"
              autoComplete="new-password"
            />
          </div>

          <div>
            <Label htmlFor="confirmPassword">Confirm New Password</Label>
            <Input
              id="confirmPassword"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="mt-1.5"
              autoComplete="new-password"
            />
          </div>

          {passwordMessage && (
            <p
              className={
                passwordMessage.type === "success"
                  ? "text-sm text-success"
                  : "text-sm text-destructive"
              }
            >
              {passwordMessage.text}
            </p>
          )}

          <Button
            onClick={handleChangePassword}
            disabled={changingPassword || !currentPassword || !newPassword}
          >
            {changingPassword ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            Change Password
          </Button>
        </div>
      </div>

      {/* Active Sessions */}
      <div className="mt-6 rounded-lg border border-border bg-background p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold">Active Sessions</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage your active login sessions
            </p>
          </div>

          {sessions.length > 1 && (
            <Button
              variant="outline"
              size="sm"
              onClick={terminateAllOther}
              disabled={terminatingAll}
            >
              {terminatingAll ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Sign out all others
            </Button>
          )}
        </div>

        <div className="mt-4">
          {sessionsLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : sessions.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">
              No active sessions found.
            </p>
          ) : (
            <div className="space-y-3">
              {sessions.map((session, index) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between rounded-md border border-border px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-medium">
                      Session {index === 0 ? "(current)" : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Created {formatRelativeDate(session.createdAt)} · Expires{" "}
                      {formatRelativeDate(session.expires)}
                    </p>
                  </div>
                  {index > 0 && (
                    <button
                      onClick={() => terminateSession(session.id)}
                      className="rounded p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      title="Terminate session"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
