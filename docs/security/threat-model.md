# Threat Model -- STRIDE Analysis for AssistFlow

This document applies the STRIDE threat modeling framework to AssistFlow, identifying potential threats and the mitigations in place or planned.

## System Overview

AssistFlow is a web application where authenticated users chat with an AI assistant that can execute actions across third-party apps via Composio. The system handles:

- User credentials (email/password, OAuth tokens)
- Chat conversation data (potentially sensitive business and personal content)
- Third-party OAuth connections (Gmail, GitHub, Slack, etc.)
- AI-generated responses with tool execution capabilities
- Billing data (Stripe customer IDs, subscription status)
- Scheduled workflow prompts and execution history

## Trust Boundaries

```
+---------------------------+
|  External / Untrusted     |
|  - User's browser         |
|  - Third-party OAuth      |
|  - Composio API           |
|  - Anthropic API          |
+-------------|-------------+
              |
          [HTTPS / TLS]
              |
+-------------|-------------+
|  Application Boundary     |
|  - Next.js middleware      |
|  - API route handlers      |
|  - Service layer           |
+-------------|-------------+
              |
        [Prisma ORM]
              |
+-------------|-------------+
|  Data Boundary            |
|  - PostgreSQL database     |
|  - Session storage         |
|  - Audit logs              |
+---------------------------+
```

## STRIDE Analysis

### S -- Spoofing (Identity)

| Threat | Description | Mitigation |
|--------|-------------|------------|
| S1 | Attacker impersonates a user via stolen credentials | argon2id password hashing; account lockout after 5 failed attempts; rate limiting on login (5/15min) |
| S2 | Session hijacking via stolen session cookie | HttpOnly + Secure + SameSite=Lax cookies; HTTPS enforcement; HSTS headers |
| S3 | User enumeration via different error messages | Generic error messages on login, registration, and password reset ("Invalid email or password") |
| S4 | Attacker uses breached password | Password checked against HaveIBeenPwned API during registration |
| S5 | Attacker accesses account after password change | All sessions invalidated on password change; database sessions enable server-side termination |

### T -- Tampering (Data Integrity)

| Threat | Description | Mitigation |
|--------|-------------|------------|
| T1 | SQL injection via user input | Prisma ORM provides parameterized queries by default; Zod input validation |
| T2 | XSS via chat messages or conversation titles | DOMPurify sanitization; Content-Security-Policy header; React's built-in XSS protection |
| T3 | CSRF attacks on state-changing endpoints | NextAuth built-in CSRF protection; SameSite cookie attribute; double-submit cookie for API routes |
| T4 | Tampering with audit logs | AuditLog model is append-only; no delete operations; userId FK uses onDelete: SetNull |
| T5 | Manipulation of tool call results | Tool results sanitized before display; results stored as-is in database for audit |

### R -- Repudiation (Non-repudiation)

| Threat | Description | Mitigation |
|--------|-------------|------------|
| R1 | User denies performing an action | Comprehensive audit logging: all auth events, data modifications, tool executions logged with userId, IP, timestamp |
| R2 | Admin denies modifying user accounts | Admin actions (user deactivation, toolkit toggling) are audit-logged with the admin's userId |
| R3 | Missing context in audit trail | Audit logs include metadata (IP, user agent, resource identifiers, action details) |

### I -- Information Disclosure

| Threat | Description | Mitigation |
|--------|-------------|------------|
| I1 | Conversation data leak between users | Every database query is scoped to userId; repository pattern enforces this |
| I2 | API error messages reveal internal details | Generic error messages to clients; stack traces logged server-side only; no library versions exposed |
| I3 | Sensitive data in logs | Audit log sanitization filters out passwords, tokens, secrets, API keys from metadata |
| I4 | Server information headers | X-Powered-By and Server headers removed in middleware |
| I5 | API keys exposed to browser | ANTHROPIC_API_KEY and COMPOSIO_API_KEY are server-side only; never prefixed with NEXT_PUBLIC_ |
| I6 | Conversation data in URLs | Session tokens in cookies, not URLs; conversation IDs use cuid (not sequential) |

### D -- Denial of Service

| Threat | Description | Mitigation |
|--------|-------------|------------|
| D1 | Brute-force login attempts | Rate limiting: 5 attempts / 15 min per IP; account lockout |
| D2 | API abuse / scraping | Per-endpoint rate limits: 100 req/min general, 30 req/min chat, 3 req/hr registration |
| D3 | Large message payload | Zod validation limits message size (max 32,000 characters) |
| D4 | Excessive conversation creation | Rate limited via general API limits |
| D5 | Database resource exhaustion | Pagination on all list endpoints; query limits enforced in repositories |
| D6 | AI token abuse via excessive chat or workflows | Per-plan monthly token quotas enforced by UsageService before every AI call; FREE: 100K, BASIC: 1.5M, PRO: 10M |

### E -- Elevation of Privilege

| Threat | Description | Mitigation |
|--------|-------------|------------|
| E1 | Regular user accesses admin routes | Middleware enforces ADMIN role for /admin/* routes; services call requireAdmin() (defense in depth) |
| E2 | User accesses another user's resources | Service-level ownership verification; every repository query includes userId |
| E3 | Deactivated user continues to access the system | `isActive` check in NextAuth authorize callback; sessions invalidated on deactivation |
| E4 | Privilege escalation via API manipulation | Role is stored server-side in database, not in JWT; role changes require admin service call |
| E5 | Subscription plan spoofing | Plan is stored server-side (`User.subscriptionPlan`); only updated via verified Stripe webhooks; limits enforced in UsageService |
| E6 | Cron endpoint abuse | Workflow execution endpoint secured by `CRON_SECRET` bearer token; not accessible via session auth |

## Risk Summary

| Risk Level | Threats | Notes |
|------------|---------|-------|
| High | S1, T1, T2, I1, E1, E2 | Core security controls -- must be implemented before launch |
| Medium | S2, S3, T3, D1, D2, I2 | Important protections with planned mitigations |
| Low | R1, R3, I4, D3 | Defense-in-depth measures |

## Review Schedule

This threat model should be reviewed:

- When new features are added (especially new API endpoints or data flows)
- When third-party integrations change
- Quarterly as part of security review
- After any security incident
