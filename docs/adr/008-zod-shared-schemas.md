# ADR-008: Centralized Zod Schemas in schemas/

**Status:** Accepted
**Date:** 2025-01-15
**Author:** AssistFlow Team

## Context

AssistFlow validates user input at multiple boundaries:

1. **Client-side** (React components) -- for immediate UI feedback
2. **Server-side** (API route handlers) -- for security (defense in depth, but thin controllers delegate to services)
3. **Service layer** -- the authoritative validation point (services own validation)

If validation schemas are duplicated across these boundaries, they will inevitably drift out of sync. A password length requirement changed in one place but not another creates both bugs and security gaps.

## Decision

Centralize all Zod validation schemas in `src/schemas/`, organized by domain (one file per domain, matching the service files):

```
src/schemas/
  auth.schema.ts       -- registerSchema, loginSchema, passwordSchema
  chat.schema.ts       -- messageSchema, conversationTitleSchema
  history.schema.ts    -- historyQuerySchema, bulkActionSchema
  connection.schema.ts -- toolkitSlugSchema
  admin.schema.ts      -- toolkitToggleSchema, userQuerySchema
  workflow.schema.ts   -- createWorkflowSchema
  billing.schema.ts    -- checkoutSchema, portalSchema
```

Services import schemas from `schemas/` for mandatory server-side validation. Client components can optionally import the same schemas for UI validation.

## Consequences

### Positive

- Single source of truth for all validation rules
- Changing a validation rule (e.g., password minimum length) updates it everywhere automatically
- Zod schemas work on both server and client -- no need for separate validation libraries
- Zod provides TypeScript type inference (`z.infer<typeof schema>`) for free
- Client-side validation is optional UI convenience; server-side validation in services is mandatory security
- Easy to test schemas in isolation

### Negative

- Client components importing from `schemas/` pull Zod into the client bundle (Zod is ~13KB gzipped, acceptable)
- Developers must remember to import from `schemas/` rather than defining inline schemas
- Some schemas may grow complex with many refinements and transforms

### Neutral

- The `schemas/` directory mirrors the `services/` directory structure for easy navigation
- Schemas can compose (e.g., `passwordSchema` is used inside `registerSchema`)

## Alternatives considered

| Alternative | Why rejected |
|-------------|-------------|
| Inline schemas in each service | Duplication when multiple services need the same schema; no client-side reuse |
| Separate client/server validation libraries | Drift between client and server rules; two libraries to maintain |
| JSON Schema with ajv | Less TypeScript integration; no type inference; more verbose |
| Class-validator (decorators) | Requires experimental decorators; does not work in Server Components; less composable than Zod |
| yup | Less TypeScript-native than Zod; slower ecosystem adoption; weaker type inference |
