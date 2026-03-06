"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { registerAction, type AuthActionState } from "../actions";
import { AuthCard } from "@/components/auth/auth-card";
import { GoogleSignInButton, OAuthDivider } from "@/components/auth/oauth-buttons";
import { SubmitButton } from "@/components/auth/submit-button";
import { PasswordStrength } from "@/components/auth/password-strength";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function RegisterPage() {
  const [state, action] = useActionState<AuthActionState, FormData>(
    registerAction,
    null,
  );
  const [password, setPassword] = useState("");

  return (
    <AuthCard
      title="Create an account"
      description="Get started with AssistFlow"
      footer={
        <p>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </p>
      }
    >
      <GoogleSignInButton />
      <p className="mt-3 text-center text-xs text-muted-foreground">
        By signing in with Google, you agree to our{" "}
        <Link href="/terms" target="_blank" className="text-primary hover:underline">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" target="_blank" className="text-primary hover:underline">
          Privacy Policy
        </Link>
        .
      </p>
      <OAuthDivider />

      <form action={action} className="space-y-4">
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
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            required
            placeholder="Your name"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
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

        <div className="flex items-start gap-2">
          <input
            id="acceptedTerms"
            name="acceptedTerms"
            type="checkbox"
            required
            className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
          />
          <label htmlFor="acceptedTerms" className="text-sm text-muted-foreground">
            I agree to the{" "}
            <Link
              href="/terms"
              target="_blank"
              className="font-medium text-primary hover:underline"
            >
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              target="_blank"
              className="font-medium text-primary hover:underline"
            >
              Privacy Policy
            </Link>
          </label>
        </div>

        <SubmitButton className="w-full" loadingText="Creating account...">
          Create account
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
