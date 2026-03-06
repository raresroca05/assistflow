# AssistFlow — AI-Powered Automation Platform

AI automation platform with 800+ app integrations via Composio. Users chat with Claude AI that can take real actions across connected apps (Gmail, GitHub, Notion, Slack, etc.), schedule recurring workflows, and manage everything from a single interface.

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Framework | Next.js 16 (App Router, Server Components) |
| Language | TypeScript 5 (strict) |
| Database | PostgreSQL 15+ via Prisma 7 (`@prisma/adapter-pg`) |
| Auth | NextAuth v5 (Credentials + Google OAuth), Argon2id passwords |
| AI | Anthropic Claude (`@anthropic-ai/sdk`), streaming via SSE |
| Integrations | Composio TypeScript SDK (`@composio/core`) — 800+ apps |
| UI | React 19, Tailwind CSS 4, Lucide React |
| State | Server Components + nuqs (URL state) + Zustand (client state) |
| Billing | Stripe (Checkout, Customer Portal, Webhooks) |
| Rate Limiting | Upstash Redis (in-memory fallback for dev) |
| Validation | Zod at every boundary |
| Logging | Pino |
| Security | Argon2id, CSRF, DOMPurify sanitization |

## Quick Start

```bash
npm install
cp .env.example .env   # Fill in secrets
npx prisma migrate dev
npx prisma db seed
npm run dev
```

## Architecture

```
Presentation Layer (app/, components/)
    ↓
Service Layer (services/) — validation, authorization, audit logging, Result<T>
    ↓
Repository Layer (repositories/) — Prisma queries, userId-scoped
    ↓
Infrastructure Layer (lib/) — SDK clients (Anthropic, Composio, Stripe)
```

**Key rules:**
- Route handlers: 10–15 lines max, no Prisma, no business logic
- Services: extend `BaseService`, return `Result<T>` (never throw), own Zod validation
- Repositories: every user-data query includes `userId` in WHERE clause
- All services: validate → authorize → execute → audit → return Result

## Key Patterns

- **Result<T> pattern** — `{ success: true, data: T } | { success: false, error: AppError }`
- **No third-party branding** visible to end users (Claude, Composio hidden behind UI)
- **Audit logging** — 44 action types, append-only, IP + user-agent tracked
- **Rate limiting** — per-route limits (login 5/15m, chat 30/1m, general 100/1m)
- **Zod schemas** — centralized in `src/schemas/`, one file per domain
- **Sanitization** — DOMPurify strips HTML from all user input
- **Feature branches** merged to main with `--no-ff`
- **Commit author**: `Rares Roca <rares.roca05@gmail.com>`

## Project Structure

```
src/
├── app/
│   ├── (auth)/           # login, register, forgot-password, reset-password + actions.ts
│   ├── (dashboard)/      # chat, history, connections, settings, workflows
│   ├── admin/            # users, toolkits, audit-log
│   ├── api/              # auth, chat, settings, connections, workflows, admin, checkout, billing
│   ├── privacy/ terms/   # Legal pages
│   └── globals.css
├── components/
│   ├── auth/             # Auth UI
│   ├── chat/             # Chat UI (streaming, tool calls)
│   ├── billing/          # Billing components
│   ├── layout/           # Layout components
│   └── ui/               # Reusable UI
├── hooks/                # useChat, useConnections, useWorkflows
├── services/             # Business logic (12 services extending BaseService)
├── repositories/         # Data access (12 repos, userId-scoped)
├── schemas/              # Zod validation schemas
├── lib/                  # auth, prisma, anthropic, composio, stripe, audit, rate-limit, plans
├── types/                # Result<T>, NextAuth extensions
└── middleware.ts         # Edge: session check, route guards, security headers
```

## Database Models

**Auth**: User (roles: USER/ADMIN, lockout, Stripe fields), Account, UserSession, VerificationToken, PasswordResetToken
**Chat**: Conversation (ACTIVE/ARCHIVED/DELETED), Message (role: user/assistant/system/tool, tokenCount)
**Connections**: UserConnection (Composio OAuth), ToolkitConfig (admin-controlled, 10 default)
**Workflows**: Workflow (scheduled prompts, interval), WorkflowExecution (pending/success/failed)
**Billing**: Subscription (Stripe), TokenUsage (monthly by source: CHAT/WORKFLOW)
**Security**: AuditLog (44 action types, append-only)

## Services

| Service | Responsibility |
|---------|---------------|
| AuthService | Register, login, password reset, account lockout |
| ChatService | Conversations CRUD, message handling |
| AiService | Anthropic streaming, tool call loop (max 5), Composio integration |
| ConnectionService | Composio OAuth, connect/disconnect, health checks |
| ToolkitService | Admin toolkit enable/disable |
| UserService | Profile, password change, session management |
| AdminService | User management, audit log queries |
| HistoryService | Search, paginate, bulk actions, data export |
| WorkflowService | Scheduled workflow CRUD |
| UsageService | Token/connection quota enforcement |
| BillingService | Stripe checkout, portal, webhook handling |

## Billing Plans

| Plan | Tokens/mo | Connections | Price |
|------|-----------|-------------|-------|
| FREE | 100K | 2 | €0 |
| BASIC | 1.5M | 10 | €5/mo |
| PRO | 10M | 50 | €20/mo |

## Middleware

- Edge Runtime (no Node.js built-ins)
- Public: /login, /register, /forgot-password, /reset-password
- Protected: /chat, /history, /connections, /settings, /workflows
- Admin: /admin/* (role checked server-side)
- Skip: /api/auth/*, /api/workflows/execute (cron), /api/webhooks (Stripe)
- Security headers: CSP, HSTS, X-Frame-Options: DENY, nosniff
- Health check: GET /elb-ping

## Environment Variables

```
DATABASE_URL              # PostgreSQL connection string
NEXTAUTH_URL              # Base URL
NEXTAUTH_SECRET           # openssl rand -base64 64
GOOGLE_CLIENT_ID/SECRET   # Google OAuth
ANTHROPIC_API_KEY         # Claude API
ANTHROPIC_MODEL           # claude-sonnet-4-20250514
COMPOSIO_API_KEY          # Composio integrations
UPSTASH_REDIS_REST_URL/TOKEN  # Rate limiting (optional)
STRIPE_SECRET_KEY         # Stripe billing
STRIPE_BASIC_PRICE_ID     # Stripe price ID for Basic
STRIPE_PRO_PRICE_ID       # Stripe price ID for Pro
ALLOWED_ORIGINS           # CORS
PASSWORD_MIN_LENGTH       # Default: 12
ACCOUNT_LOCKOUT_THRESHOLD # Default: 5
```

## Seeded Data

- **Admin**: admin@assistflow.local / ChangeMe123456
- **Toolkits**: 10 default (gmail, github, notion, slack, google-drive, linkedin, google-calendar, trello, jira, asana) — all disabled by default

## Security (ASVS Level 2)

- Argon2id (64MB, 3 iterations, 4 parallelism)
- Account lockout: 5 fails → 15 min lock
- Generic errors (prevents user enumeration)
- Password reset: unique, time-limited, single-use tokens
- userId in every repository WHERE clause (defense-in-depth)
- Audit logging: 44 action types with sanitized metadata
- CSP, HSTS, X-Frame-Options, nosniff headers

## Documentation

Comprehensive docs in `docs/`:
- `setup/` — getting-started, environment-vars, database-setup, external-services
- `architecture/` — overview, service-objects, repository-pattern, data-model
- `security/` — CASA compliance, threat model, auth security, API security
- `adr/` — 8+ architecture decision records
- `tech-debt/` — current + resolved
- `runbooks/` — operational guides
