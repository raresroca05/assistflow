"use client";

import { useActionState } from "react";
import Link from "next/link";
import { loginAction, type AuthActionState } from "../actions";
import { AuthCard } from "@/components/auth/auth-card";
import { GoogleSignInButton, OAuthDivider } from "@/components/auth/oauth-buttons";
import { SubmitButton } from "@/components/auth/submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const [state, action] = useActionState<AuthActionState, FormData>(
    loginAction,
    null,
  );

  return (
    <AuthCard
      title="Sign in to AssistFlow"
      description="Enter your credentials to continue"
      footer={
        <p>
          Don&apos;t have an account?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Sign up
          </Link>
        </p>
      }
    >
      <GoogleSignInButton />
      <p className="mt-3 text-center text-xs text-muted-foreground">
        By signing in, you agree to our{" "}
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
          <div className="flex items-center justify-between">
            <Label htmlFor="password">Password</Label>
            <Link
              href="/forgot-password"
              className="text-xs text-muted-foreground hover:text-primary"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </div>

        <SubmitButton className="w-full" loadingText="Signing in...">
          Sign in
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
