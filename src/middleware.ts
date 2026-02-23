import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// Security headers applied to ALL responses (ASVS 14.4)
// In production, remove 'unsafe-eval' from script-src (TD-001 resolved)
const isDev = process.env.NODE_ENV !== "production";
const securityHeaders: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-XSS-Protection": "0", // Disabled per modern best practices (CSP replaces it)
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  "Strict-Transport-Security":
    "max-age=63072000; includeSubDomains; preload",
  "Content-Security-Policy": [
    "default-src 'self'",
    isDev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
      : "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self'",
    "connect-src 'self' https://api.anthropic.com https://backend.composio.dev",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; "),
};

// Public routes — no auth required
const PUBLIC_ROUTES = [
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
];

// Protected route prefixes — must be authenticated
const PROTECTED_PREFIXES = [
  "/chat",
  "/history",
  "/connections",
  "/settings",
  "/api/chat",
  "/api/history",
  "/api/connections",
  "/api/settings",
];

// Admin route prefixes — must be ADMIN role
const ADMIN_PREFIXES = ["/admin", "/api/admin"];

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();

  // Apply security headers to every response
  for (const [key, value] of Object.entries(securityHeaders)) {
    response.headers.set(key, value);
  }

  // Remove server information headers
  response.headers.delete("X-Powered-By");
  response.headers.delete("Server");

  const path = request.nextUrl.pathname;

  // Skip auth check for static files and NextAuth API routes
  if (
    path.startsWith("/_next") ||
    path.startsWith("/api/auth") ||
    path === "/favicon.ico" ||
    path.startsWith("/icons")
  ) {
    return response;
  }

  const session = await auth();

  // --- Public routes ---
  if (PUBLIC_ROUTES.some((r) => path.startsWith(r))) {
    // Redirect authenticated users away from auth pages
    if (session?.user) {
      return NextResponse.redirect(new URL("/chat", request.url));
    }
    return response;
  }

  // --- Admin routes: must be ADMIN role ---
  if (ADMIN_PREFIXES.some((p) => path.startsWith(p))) {
    if (!session?.user) {
      if (path.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if ((session.user as { role?: string }).role !== "ADMIN") {
      // ASVS 4.1.2 — deny by default, log access attempt
      // Note: audit logging is done in the admin service as defense-in-depth
      if (path.startsWith("/api/")) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      return NextResponse.redirect(new URL("/chat", request.url));
    }
    return response;
  }

  // --- Protected routes: must be authenticated ---
  if (PROTECTED_PREFIXES.some((p) => path.startsWith(p))) {
    if (!session?.user) {
      if (path.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|icons|logo.svg).*)",
  ],
};
