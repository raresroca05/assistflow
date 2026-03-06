"use server";

import { signIn } from "@/lib/auth";
import { AuthService } from "@/services/auth.service";
import { checkRateLimit, rateLimiters } from "@/lib/rate-limit";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

// State shape returned to useActionState consumers
export type AuthActionState = {
  error?: string;
  success?: string;
  fieldErrors?: Record<string, string>;
} | null;

async function getClientIp(): Promise<string> {
  const hdrs = await headers();
  return (
    hdrs.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    hdrs.get("x-real-ip") ??
    "unknown"
  );
}

// ─── Login ──────────────────────────────────────────────
export async function loginAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  if (!email || !password) {
    return { error: "Email and password are required." };
  }

  const ip = await getClientIp();
  const rl = await checkRateLimit(rateLimiters.login, ip);
  if (!rl.success) {
    return { error: "Too many login attempts. Please try again later." };
  }

  try {
    await signIn("credentials", {
      email,
      password,
      redirectTo: "/chat",
    });
  } catch (err) {
    // Next.js redirect() throws an error with a NEXT_REDIRECT digest — must rethrow
    if (
      err instanceof Error &&
      "digest" in err &&
      typeof (err as { digest: unknown }).digest === "string" &&
      (err as { digest: string }).digest.startsWith("NEXT_REDIRECT")
    ) {
      throw err;
    }
    // All other errors (CredentialsSignin, CallbackRouteError, etc.)
    // return a generic message to prevent user enumeration (ASVS 2.2.2)
    return { error: "Invalid email or password." };
  }

  // If signIn succeeds without redirect (shouldn't happen with redirectTo), fallback
  redirect("/chat");
}

// ─── Register ───────────────────────────────────────────
export async function registerAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const name = formData.get("name") as string;
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const acceptedTerms = formData.get("acceptedTerms") === "on";

  if (!acceptedTerms) {
    return { error: "You must accept the Terms of Service and Privacy Policy." };
  }

  const ip = await getClientIp();
  const rl = await checkRateLimit(rateLimiters.register, ip);
  if (!rl.success) {
    return {
      error: "Too many registration attempts. Please try again later.",
    };
  }

  const result = await AuthService.register({ name, email, password, acceptedTerms: true });

  if (!result.success) {
    return { error: result.error.message };
  }

  // Generic message — even if email was duplicate (anti-enumeration)
  return {
    success:
      "Account created! You can now sign in.",
  };
}

// ─── Forgot Password ────────────────────────────────────
export async function forgotPasswordAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const email = formData.get("email") as string;

  const ip = await getClientIp();
  const rl = await checkRateLimit(rateLimiters.passwordReset, ip);
  if (!rl.success) {
    return { error: "Too many requests. Please try again later." };
  }

  const result = await AuthService.forgotPassword({ email });

  if (!result.success) {
    // Even on failure, show generic message
    return {
      success:
        "If an account with that email exists, we've sent a password reset link.",
    };
  }

  return { success: result.data.message };
}

// ─── Reset Password ─────────────────────────────────────
export async function resetPasswordAction(
  _prev: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const token = formData.get("token") as string;
  const password = formData.get("password") as string;

  if (!token) {
    return { error: "Invalid reset link." };
  }

  const result = await AuthService.resetPassword({ token, password });

  if (!result.success) {
    return { error: result.error.message };
  }

  return { success: result.data.message };
}

// ─── Google OAuth ───────────────────────────────────────
export async function googleSignInAction(): Promise<void> {
  await signIn("google", { redirectTo: "/chat" });
}
