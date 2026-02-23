# ADR-007: Database Sessions Over JWT

**Status:** Accepted
**Date:** 2025-01-15
**Author:** AssistFlow Team

## Context

NextAuth v5 supports two session strategies:

1. **JWT strategy**: Session data is stored in an encrypted cookie. No database lookup on each request. Stateless.
2. **Database strategy**: Session token is stored in a cookie, but session data lives in the database. Requires a database lookup on each request.

We need to choose a session strategy that satisfies OWASP ASVS Level 2 requirements for session management, including:

- ASVS 3.2.1: Server-side session storage
- ASVS 3.3.1: Session timeout enforcement
- ASVS 3.7.1: Ability to terminate active sessions (e.g., after password change)

We also want to build a "Active Sessions" UI where users can see and terminate their sessions across devices.

## Decision

Use **database sessions** (NextAuth `strategy: "database"`) with the `UserSession` model.

Session configuration:

- `maxAge`: 24 hours (absolute timeout)
- `updateAge`: 15 minutes (refresh interval)
- Cookie flags: `httpOnly`, `secure` (production), `sameSite: lax`

## Consequences

### Positive

- Sessions can be invalidated server-side immediately (critical for password change, account deactivation)
- Enables "Active Sessions" UI -- users can see all their sessions (device, IP, last active) and terminate them
- Satisfies ASVS 3.2.1 (server-side session storage)
- Satisfies ASVS 3.7.1 (ability to terminate sessions)
- Admin can terminate a user's sessions when deactivating their account
- Session data is not exposed in cookies (only a session token is stored client-side)
- Password change can invalidate all other sessions by deleting them from the database

### Negative

- Requires a database query on every authenticated request (slight latency increase)
- More database load compared to stateless JWT
- Session table grows over time and needs periodic cleanup of expired sessions

### Neutral

- The latency increase from the database lookup is negligible for most use cases (single indexed query)
- Expired sessions can be cleaned up with a periodic job or on-read cleanup
- This is the standard approach for security-sensitive applications

## Alternatives considered

| Alternative | Why rejected |
|-------------|-------------|
| JWT sessions | Cannot be invalidated server-side (critical security gap); cannot list active sessions; password change cannot force re-auth; violates ASVS 3.2.1 |
| JWT with deny-list | Adds database lookup anyway (defeating the purpose of JWT); more complex; deny-list must be checked on every request |
| Redis sessions | Adds another infrastructure dependency; PostgreSQL is sufficient for our scale; adds operational complexity |
