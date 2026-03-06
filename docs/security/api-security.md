# API Security

This document covers the security controls applied to AssistFlow's API layer, including rate limiting, CSRF protection, input validation, and security headers.

## Rate Limiting

Rate limiting prevents abuse and brute-force attacks. AssistFlow uses `@upstash/ratelimit` with Redis in production and an in-memory fallback in development.

### Rate Limits by Endpoint

| Endpoint | Limit | Scope | Purpose |
|----------|-------|-------|---------|
| `POST /api/auth/login` | 5 / 15 min | Per IP | Prevent brute-force login attempts |
| `POST /api/auth/register` | 3 / hour | Per IP | Prevent mass account creation |
| `POST /api/auth/forgot-password` | 3 / hour | Per IP | Prevent password reset abuse |
| `POST /api/chat/*/messages` | 30 / min | Per user | Prevent AI API abuse (cost control) |
| `POST /api/connections/*/authorize` | 10 / hour | Per user | Prevent OAuth flow abuse |
| All other endpoints | 100 / min | Per user | General API protection |

### Non-Session Authentication

Two endpoints use alternative authentication mechanisms:

| Endpoint | Auth Mechanism | Purpose |
|----------|---------------|---------|
| `POST /api/workflows/execute` | `Authorization: Bearer <CRON_SECRET>` | Cron trigger for scheduled workflows |
| `POST /api/webhooks/stripe` | Stripe signature verification (`stripe-signature` header) | Stripe webhook events |

### Rate Limit Response

When a rate limit is exceeded, the API returns:

```json
HTTP 429 Too Many Requests

{
  "error": "Too many requests"
}
```

Headers included in rate-limited responses:

| Header | Description |
|--------|-------------|
| `X-RateLimit-Limit` | Maximum requests allowed in the window |
| `X-RateLimit-Remaining` | Remaining requests in the current window |
| `X-RateLimit-Reset` | Unix timestamp when the window resets |

### Implementation

Rate limiters are defined in `src/lib/rate-limit.ts` and checked in route handlers before calling service methods:

```typescript
const rl = await checkRateLimit(rateLimiters.login, clientIp);
if (!rl.success) {
  await auditLog({ action: "RATE_LIMIT_EXCEEDED", metadata: { endpoint: "/api/auth/login", ip: clientIp } });
  return Response.json({ error: "Too many requests" }, { status: 429 });
}
```

## CSRF Protection

Cross-Site Request Forgery (CSRF) is mitigated through multiple layers:

### Layer 1: SameSite Cookies

Session cookies are set with `SameSite: lax`, which prevents the browser from sending cookies on cross-origin POST requests (the most common CSRF vector).

### Layer 2: NextAuth Built-in CSRF

NextAuth v5 includes built-in CSRF token validation for its authentication endpoints.

### Layer 3: Custom Double-Submit Cookie (API Routes)

For custom API routes that perform state-changing operations, a double-submit cookie pattern is used:

1. A CSRF token is set as a cookie and included in the page's HTML (or returned in a meta tag)
2. JavaScript reads the token and sends it in the `X-CSRF-Token` header
3. The server validates that the header matches the cookie

This is implemented in `src/lib/csrf.ts`.

## Input Validation

All input is validated using Zod schemas at the service layer. See [ADR-008](../adr/008-zod-shared-schemas.md) for the centralized schemas decision.

### Validation Rules

| Input | Constraints |
|-------|-------------|
| Email | Valid email format, max 254 chars, lowercased, trimmed |
| Password | 12-128 chars, mixed case + number required |
| Chat message | 1-32,000 chars, trimmed |
| Conversation title | 1-200 chars, HTML sanitized, trimmed |
| Toolkit slug | Alphanumeric + hyphens/underscores only, max 100 chars |
| Pagination (page) | Integer >= 1 |
| Pagination (limit) | Integer 1-50 |
| Search query | Max 200 chars, trimmed |

### Validation Order

1. Zod schema validates shape and constraints
2. DOMPurify sanitizes any HTML in user-generated strings
3. Prisma provides parameterized queries (SQL injection prevention)

### Unsafe Input Rejection

Invalid input results in a 400 response:

```json
HTTP 400 Bad Request

{
  "error": "Invalid input"
}
```

Detailed validation errors are NOT returned to clients (to prevent information leakage). Validation details are logged server-side for debugging.

## Security Headers

Security headers are applied to all responses via Next.js middleware (`src/middleware.ts`):

| Header | Value | Purpose |
|--------|-------|---------|
| `X-Content-Type-Options` | `nosniff` | Prevent MIME-type sniffing |
| `X-Frame-Options` | `DENY` | Prevent clickjacking (page cannot be framed) |
| `X-XSS-Protection` | `0` | Disabled per modern best practices (CSP replaces it) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Limit referrer information leakage |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), interest-cohort=()` | Disable unnecessary browser features |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains; preload` | Enforce HTTPS (2 year max-age) |
| `Content-Security-Policy` | See below | Restrict resource loading sources |

### Content Security Policy

```
default-src 'self';
script-src 'self' 'unsafe-inline' 'unsafe-eval';
style-src 'self' 'unsafe-inline';
img-src 'self' data: https:;
font-src 'self';
connect-src 'self' https://api.anthropic.com https://backend.composio.dev;
frame-ancestors 'none';
base-uri 'self';
form-action 'self';
```

Note: `unsafe-eval` in `script-src` is a known tech debt item (TD-001) needed for development. It must be removed before production launch.

### Headers Removed

| Header | Reason |
|--------|--------|
| `X-Powered-By` | Prevents technology fingerprinting |
| `Server` | Prevents server software identification |

## Error Handling

API errors follow a consistent format and never expose internal details:

```typescript
// Known operational errors -- safe message to client
{ "error": "Invalid email or password" }     // 400-404
{ "error": "Too many requests" }             // 429

// Unknown errors -- generic message to client, details logged server-side
{ "error": "An unexpected error occurred" }  // 500
```

Stack traces, file paths, library versions, and database error details are NEVER included in API responses. They are logged server-side only.

## Authentication Requirements

| Endpoint Pattern | Authentication Required | Role Required |
|-----------------|------------------------|---------------|
| `/api/auth/*` | No (public) | None |
| `/api/chat/*` | Yes (session cookie) | USER or ADMIN |
| `/api/history/*` | Yes (session cookie) | USER or ADMIN |
| `/api/connections/*` | Yes (session cookie) | USER or ADMIN |
| `/api/admin/*` | Yes (session cookie) | ADMIN only |
| `/api/workflows/*` | Yes (session cookie) | USER or ADMIN |
| `/api/workflows/execute` | Yes (CRON_SECRET bearer token) | None (system) |
| `/api/checkout` | Yes (session cookie) | USER or ADMIN |
| `/api/billing/*` | Yes (session cookie) | USER or ADMIN |
| `/api/settings/*` | Yes (session cookie) | USER or ADMIN |
| `/api/webhooks/stripe` | Yes (Stripe signature) | None (system) |

Unauthenticated requests to protected endpoints receive:

```json
HTTP 401 Unauthorized

{
  "error": "Unauthorized"
}
```

Non-admin requests to admin endpoints receive:

```json
HTTP 403 Forbidden

{
  "error": "Forbidden"
}
```

## Related Documentation

- [Auth Security](auth-security.md)
- [CASA Compliance](casa-compliance.md)
- [Threat Model](threat-model.md)
- [API Overview](../api/overview.md)
