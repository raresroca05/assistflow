# CASA Tier 2 / OWASP ASVS Level 2 Compliance

AssistFlow targets **Google CASA Tier 2** compliance, which is built on **OWASP ASVS Level 2**. This document tracks compliance status across all relevant ASVS areas.

## Compliance Checklist

### V2: Authentication

| ASVS Req | Requirement | Implementation | Status |
|----------|-------------|----------------|--------|
| 2.1.1 | Password minimum 12 characters, no artificial max below 128 | Zod `passwordSchema`: min 12, max 128 | Planned |
| 2.1.2 | Do not reveal whether an email is registered | Generic messages: "If that email is available..." / "Invalid email or password" | Planned |
| 2.1.7 | Check passwords against breached password lists | `isPasswordBreached()` checks HaveIBeenPwned API (k-anonymity) | Planned |
| 2.1.9 | No password composition rules beyond length | Mixed case + number required for practical strength; no special character requirement | Planned |
| 2.2.1 | Anti-automation controls on authentication | Rate limiting: 5 login attempts / 15 min per IP; account lockout after threshold | Planned |
| 2.2.2 | Generic authentication error messages | All login failures return "Invalid email or password" | Planned |
| 2.4.1 | Passwords stored using approved hashing function | argon2id with memoryCost=65536, timeCost=3, parallelism=4 | Planned |

### V3: Session Management

| ASVS Req | Requirement | Implementation | Status |
|----------|-------------|----------------|--------|
| 3.2.1 | Server-side session storage | Database sessions via NextAuth + Prisma adapter (`UserSession` model) | Planned |
| 3.3.1 | Session absolute timeout | `maxAge: 24 hours` in NextAuth config | Planned |
| 3.4.1 | Secure flag on session cookie | `secure: true` in production | Planned |
| 3.4.2 | HttpOnly flag on session cookie | `httpOnly: true` on session token cookie | Planned |
| 3.4.3 | SameSite attribute on session cookie | `sameSite: "lax"` | Planned |
| 3.7.1 | Ability to terminate active sessions | "Active Sessions" UI; sessions deleted on password change | Planned |

### V4: Access Control

| ASVS Req | Requirement | Implementation | Status |
|----------|-------------|----------------|--------|
| 4.1.1 | Access control on trusted service layer | Middleware + service-level authorization (defense in depth) | Planned |
| 4.1.2 | Deny by default | Admin routes require ADMIN role; all routes require auth unless explicitly public | Planned |
| 4.2.1 | Resource ownership verification | Every service method verifies userId matches resource owner | Planned |

### V5: Input Validation

| ASVS Req | Requirement | Implementation | Status |
|----------|-------------|----------------|--------|
| 5.1.1 | Server-side input validation | Zod schemas validated in service layer (mandatory) | Planned |
| 5.2.1 | HTML sanitization | DOMPurify for user-generated content (conversation titles, display text) | Planned |
| 5.3.1 | Parameterized queries | Prisma ORM provides parameterized queries by default | Planned |

### V7: Logging and Monitoring

| ASVS Req | Requirement | Implementation | Status |
|----------|-------------|----------------|--------|
| 7.1.1 | Log all authentication events | AuditLog: LOGIN_SUCCESS, LOGIN_FAILED, LOGOUT, REGISTER | Planned |
| 7.1.2 | Log all access control failures | AuditLog: ADMIN_ACCESS_DENIED, resource not found (ownership check) | Planned |
| 7.2.1 | Include who, what, when, where in logs | AuditLog includes userId, action, resource, metadata, ipAddress, userAgent, createdAt | Planned |
| 7.3.1 | Never log sensitive data | Audit log sanitizes metadata to exclude passwords, tokens, secrets, API keys | Planned |
| 7.4.1 | Generic error messages to users | AppError returns safe messages; stack traces never exposed to clients | Planned |

### V8: Data Protection

| ASVS Req | Requirement | Implementation | Status |
|----------|-------------|----------------|--------|
| 8.1.1 | Sensitive data identified and classified | Environment variables document marks each as sensitive/non-sensitive | Planned |
| 8.3.1 | Sensitive data not in URL parameters | Session tokens in cookies (not URLs); API keys server-side only | Planned |

### V11: Business Logic

| ASVS Req | Requirement | Implementation | Status |
|----------|-------------|----------------|--------|
| 11.1.1 | Rate limiting on business logic | Per-endpoint rate limits via Upstash Redis (see API security doc) | Planned |

### V14: Configuration

| ASVS Req | Requirement | Implementation | Status |
|----------|-------------|----------------|--------|
| 14.2.1 | No stack traces or internal paths in errors | `errorResponse()` returns generic messages for unknown errors | Planned |
| 14.4.1 | Security headers on all responses | Middleware injects X-Content-Type-Options, X-Frame-Options, HSTS, CSP, etc. | Planned |

## Status Legend

| Status | Meaning |
|--------|---------|
| Planned | Implementation designed, not yet coded |
| In Progress | Currently being implemented |
| Complete | Implemented and tested |
| N/A | Not applicable to this project |

## Updating This Document

When implementing a security control:

1. Update the **Status** column to "In Progress" or "Complete"
2. Update the **Implementation** column with specific file paths or PR numbers
3. Include the update in the same PR as the implementation

## References

- [OWASP ASVS v4.0.3](https://owasp.org/www-project-application-security-verification-standard/)
- [Google CASA Tier 2 Requirements](https://appdefensealliance.dev/casa)
- [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
