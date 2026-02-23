"use client";

import { Suspense, useActionState, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { resetPasswordAction, type AuthActionState } from "../actions";
import { AuthCard } from "@/components/auth/auth-card";
import { SubmitButton } from "@/components/auth/submit-button";
import { PasswordStrength } from "@/components/auth/password-strength";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [state, action] = useActionState<AuthActionState, FormData>(
    resetPasswordAction,
    null,
  );
  const [password, setPassword] = useState("");

  if (!token) {
    return (
      <AuthCard title="Invalid reset link">
        <p className="text-center text-sm text-muted-foreground">
          This password reset link is invalid or has expired.
        </p>
        <div className="mt-4 text-center">
          <Link
            href="/forgot-password"
            className="text-sm font-medium text-primary hover:underline"
          >
            Request a new link
          </Link>
        </div>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Set new password"
      description="Enter your new password below"
    >
      <form action={action} className="space-y-4">
        <input type="hidden" name="token" value={token} />

        {state?.error && (
          <div className="rounded-md bg-destructive/10 px-4 py-3 text-sm text-destructive">
            {state.error}
          </div>
        )}
        {state?.success && (
          <div className="rounded-md bg-success/10 px-4 py-3 text-sm text-success">
            {state.success}{" "}
            <Link href="/login" className="font-medium underline">
              Sign in now
            </Link>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={12}
            placeholder="At least 12 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <PasswordStrength password={password} />
          <p className="text-xs text-muted-foreground">
            Must include lowercase, uppercase, and a number
          </p>
        </div>

        <SubmitButton className="w-full" loadingText="Resetting password...">
          Reset password
        </SubmitButton>
      </form>
    </AuthCard>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <AuthCard title="Set new password">
          <div className="flex justify-center py-8">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
        </AuthCard>
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
