# ADR-001: Next.js with App Router

**Status:** Accepted
**Date:** 2025-01-15
**Author:** AssistFlow Team

## Context

AssistFlow needs a React framework that provides:

- Server-side rendering (SSR) for initial page loads and SEO
- API routes for backend endpoints (auth, chat, connections, admin)
- Edge runtime support for middleware (security headers, auth guards)
- Built-in routing with layouts and nested routes
- Strong TypeScript support
- Active ecosystem and community
- Vercel deployment support with zero-config

We evaluated several React meta-frameworks.

## Decision

Use **Next.js 15 with the App Router** (Server Components, Server Actions, Route Handlers) as the application framework.

## Consequences

### Positive

- App Router provides React Server Components (RSC), reducing client-side JavaScript bundle size
- Server Actions simplify form handling without separate API endpoints
- Route Handlers provide a clean API layer that maps well to our service objects pattern
- Layouts and nested routes map naturally to our auth/dashboard/admin route groups
- Middleware runs at the edge for fast security header injection and auth guards
- First-class Vercel deployment support
- Largest React framework ecosystem with extensive documentation and community resources

### Negative

- App Router requires understanding Server Components vs Client Components boundaries
- Server Components cannot use React hooks -- requires careful component architecture
- Some third-party libraries do not yet fully support Server Components
- App Router is newer than Pages Router and has some rough edges in error handling

### Neutral

- The team needs to learn App Router conventions (file-based routing, `layout.tsx`, `page.tsx`, `route.ts`)
- Migration from Pages Router patterns is one-directional

## Alternatives considered

| Alternative | Why rejected |
|-------------|-------------|
| Next.js Pages Router | Legacy architecture; App Router is the recommended approach going forward; lacks Server Components |
| Remix | Smaller ecosystem; less Vercel integration; loader/action pattern is less familiar to the team |
| SvelteKit | Would require the team to learn Svelte; smaller ecosystem for enterprise features; fewer UI component libraries |
| Express + React SPA | No SSR out of the box; requires separate frontend/backend repos; more infrastructure complexity |
