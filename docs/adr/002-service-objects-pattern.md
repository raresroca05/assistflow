# ADR-002: Service Objects Pattern

**Status:** Accepted
**Date:** 2025-01-15
**Author:** AssistFlow Team

## Context

Next.js App Router encourages putting logic in route handlers and server actions. Without discipline, this leads to "fat controllers" -- route handlers that contain validation, authorization, business logic, database queries, and error handling all in one function. This makes code hard to test, hard to reuse, and hard to maintain.

We need a clear pattern for separating business logic from HTTP concerns. The pattern must:

- Keep route handlers thin and predictable
- Centralize business logic in testable units
- Enforce authorization at the service level (defense in depth)
- Support cross-domain operations (e.g., chat service calling AI service)
- Be familiar to developers with backend experience

## Decision

Adopt the **Service Objects pattern** inspired by Rails service objects, adapted for TypeScript and Next.js.

Key rules:

1. One service per domain (AuthService, ChatService, etc.)
2. Public methods are the interface -- each method = one use case
3. Services own validation (Zod schemas)
4. Services own authorization (verify permissions before executing)
5. Services return `Result<T>` -- never throw from services
6. Services call repositories -- never Prisma directly
7. Services can call other services for cross-domain operations
8. Services log audit events for security-relevant actions

## Consequences

### Positive

- Route handlers are predictable: authenticate, call service, map result to response
- Business logic is testable in isolation (mock repositories and other services)
- Authorization is enforced consistently at the service level
- Cross-domain operations are clean (service-to-service calls)
- Audit logging is co-located with the business logic it describes
- New developers can follow a clear, consistent pattern

### Negative

- More files and indirection compared to putting logic directly in route handlers
- Requires discipline to avoid "leaking" business logic into routes or repositories
- Services can become large if a domain has many use cases (mitigate by splitting)

### Neutral

- Developers familiar with Rails service objects or DDD application services will find this natural
- Developers only familiar with Next.js patterns will need to learn the service layer approach

## Alternatives considered

| Alternative | Why rejected |
|-------------|-------------|
| Controller-heavy (logic in route handlers) | Fat controllers; hard to test; business logic scattered across routes |
| Raw functions (no classes) | Loses the organizational benefits of grouping related use cases; harder to share base behavior |
| DDD with full Aggregate Roots / Domain Events | Over-engineering for this project's scope; adds complexity without proportional benefit |
| tRPC | Couples frontend and backend too tightly; we want standard REST endpoints for flexibility |
