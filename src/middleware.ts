import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// ──────────────────────────────────────────────────────────────────────
// IMPORTANT: This middleware runs in Edge Runtime, which does NOT support
// Node.js built-in modules (crypto, path, etc.) or native addons (argon2, pg).
//
// We CANNOT import `auth` from "@/lib/auth" here because it transitively
// pulls in Prisma → pg → node:crypto.
//
// Instead, we check for the session cookie's existence for routing decisions.
// Real authorization (session validation, role checks) happens in each
// API route handler via `auth()` — defense-in-depth is preserved.
// ──────────────────────────────────────────────────────────────────────

// NextAuth v5 session cookie names
const SESSION_COOKIE = "authjs.session-token";
const SECURE_SESSION_COOKIE = "__Secure-authjs.session-token";

function hasSessionCookie(request: NextRequest): boolean {
  return !!(
    request.cookies.get(SESSION_COOKIE)?.value ||
    request.cookies.get(SECURE_SESSION_COOKIE)?.value
  );
}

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
    "connect-src 'self' https://api.anthropic.com https://backend.composio.dev https://api.stripe.com https://checkout.stripe.com",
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
  "/workflows",
  "/api/chat",
  "/api/history",
  "/api/connections",
  "/api/settings",
  "/api/workflows",
  "/api/checkout",
  "/api/billing",
];

// Admin route prefixes — must be ADMIN role
// Note: role check cannot be done in Edge middleware (no DB access).
// Admin API routes enforce role checks server-side via auth() + role === "ADMIN".
// Middleware only checks that a session cookie exists.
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

  // Health check endpoint for load balancers
  if (path === "/elb-ping") {
    return new NextResponse("ok", { status: 200 });
  }

  // Skip auth check for static files and NextAuth API routes
  if (
    path.startsWith("/_next") ||
    path.startsWith("/api/auth") ||
    path === "/api/workflows/execute" || // Cron endpoint uses its own auth
    path.startsWith("/api/webhooks") || // Stripe uses its own signature auth
    path === "/favicon.ico" ||
    path.startsWith("/icons")
  ) {
    return response;
  }

  const isLoggedIn = hasSessionCookie(request);

  // --- Public routes ---
  if (PUBLIC_ROUTES.some((r) => path.startsWith(r))) {
    // Redirect authenticated users away from auth pages
    if (isLoggedIn) {
      return NextResponse.redirect(new URL("/chat", request.url));
    }
    return response;
  }

  // --- Admin routes: must be authenticated (role enforced server-side) ---
  if (ADMIN_PREFIXES.some((p) => path.startsWith(p))) {
    if (!isLoggedIn) {
      if (path.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return response;
  }

  // --- Protected routes: must be authenticated ---
  if (PROTECTED_PREFIXES.some((p) => path.startsWith(p))) {
    if (!isLoggedIn) {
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
