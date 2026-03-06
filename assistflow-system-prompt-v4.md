# System Prompt: AI Automation Platform with Composio Integration

> **Project codename:** AssistFlow
> **Use this prompt with Claude Code or any AI coding agent to scaffold and build the entire application.**
> **Security target:** CASA Tier 2+ compliance (OWASP ASVS Level 2)

---

## 1. Project Overview

You are building **AssistFlow** — an AI-powered automation platform that provides a ChatGPT/Claude-like conversational UI where authenticated users can chat with an AI assistant AND trigger real-world actions across 800+ third-party apps (Gmail, GitHub, Notion, Slack, LinkedIn, Google Drive, etc.) via **Composio** (https://composio.dev).

### Core Value Proposition

Users log in, connect their apps via OAuth (powered by Composio), then interact with a single chat interface that can both converse naturally AND execute actions across all their connected services through AI function calling. All conversations are persisted with full history, search, and management capabilities.

---

## 2. Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | Next.js 15 (App Router, Server Components, Server Actions) |
| **Language** | TypeScript (strict mode) |
| **Frontend** | React 19, Tailwind CSS v4, Tailwind UI components |
| **Authentication** | NextAuth.js v5 (Auth.js) — credentials (email/password) + Google OAuth |
| **Database** | PostgreSQL (via Prisma ORM) |
| **AI Provider** | Anthropic Claude API (via `@anthropic-ai/sdk`) with streaming |
| **Tool Integration** | Composio TypeScript SDK (`@composio/core`) |
| **State Management** | React Server Components + `nuqs` for URL state, `zustand` for client state |
| **Real-time** | Server-Sent Events (SSE) for streaming AI responses |
| **Password Hashing** | `argon2` (winner of PHC, recommended by OWASP over bcrypt) |
| **Rate Limiting** | `@upstash/ratelimit` + Redis (or in-memory for dev) |
| **Input Validation** | `zod` on every boundary (client, server, API) |
| **Security Headers** | Custom Next.js middleware + `helmet`-equivalent headers |
| **CSRF Protection** | NextAuth.js built-in + custom double-submit cookie for API routes |
| **Audit Logging** | Structured JSON logs via `pino` |
| **Deployment** | Vercel (or Docker for self-hosting) |

---

## 3. Software Architecture: Service Objects Pattern

This project uses a **Service Object architecture** inspired by Rails service objects, adapted for TypeScript and Next.js. The core principle: **route handlers and server actions are thin controllers — all business logic lives in service objects**.

### 3.1 Architecture Layers

```
┌────────────────────────────────────────────────────────┐
│  PRESENTATION LAYER                                     │
│  app/ routes, pages, server actions (thin controllers)  │
│  components/ (React UI)                                 │
│  hooks/ (client-side state)                             │
├────────────────────────────────────────────────────────┤
│  SERVICE LAYER (business logic lives here)              │
│  services/ — one service class per domain               │
│  Each service: validates → authorizes → executes → logs │
├────────────────────────────────────────────────────────┤
│  REPOSITORY LAYER (data access)                         │
│  repositories/ — Prisma queries, scoped & reusable      │
│  Never called directly from routes — only via services  │
├────────────────────────────────────────────────────────┤
│  INFRASTRUCTURE LAYER                                   │
│  lib/ — clients, configs, utilities, no business logic  │
│  External SDKs: Prisma, Anthropic, Composio, NextAuth   │
└────────────────────────────────────────────────────────┘
```

### 3.2 Service Object Conventions

Every service object follows these rules (like Rails service objects):

1. **Single responsibility** — one service per domain (AuthService, ChatService, ConnectionService, etc.)
2. **Public methods are the interface** — each method = one use case (e.g., `ChatService.sendMessage()`)
3. **Services own validation** — Zod schemas live alongside the service or are imported from `schemas/`
4. **Services own authorization** — every public method verifies the caller has permission
5. **Services return typed Results** — use a `Result<T, E>` pattern, never throw from services (except auth errors)
6. **Services call repositories** — never Prisma directly
7. **Services call other services** — for cross-domain operations (e.g., ChatService calls ComposioService)
8. **Services log audit events** — all security-relevant actions are logged within the service method

```typescript
// Example: src/services/base.service.ts
import { AppError } from "@/lib/errors";

export type Result<T, E = AppError> =
  | { success: true; data: T }
  | { success: false; error: E };

export abstract class BaseService {
  protected ok<T>(data: T): Result<T> {
    return { success: true, data };
  }

  protected fail(message: string, statusCode: number = 400): Result<never> {
    return { success: false, error: new AppError(message, statusCode) };
  }
}
```

```typescript
// Example: src/services/chat.service.ts — thin route calls thick service
import { ChatRepository } from "@/repositories/chat.repository";
import { MessageRepository } from "@/repositories/message.repository";
import { AiService } from "@/services/ai.service";
import { auditLog } from "@/lib/audit";

class ChatService extends BaseService {

  async createConversation(userId: string): Promise<Result<Conversation>> {
    const conversation = await ChatRepository.create(userId);
    await auditLog({ userId, action: "CONVERSATION_CREATED", resource: `conversation:${conversation.id}` });
    return this.ok(conversation);
  }

  async sendMessage(params: {
    userId: string;
    conversationId: string;
    message: string;
  }): Promise<Result<{ stream: ReadableStream }>> {
    // 1. Validate
    const parsed = messageSchema.safeParse({ message: params.message });
    if (!parsed.success) return this.fail("Invalid message");

    // 2. Authorize — verify ownership
    const conversation = await ChatRepository.findByIdAndUser(params.conversationId, params.userId);
    if (!conversation) return this.fail("Not found", 404);

    // 3. Execute — delegate to AI service
    // ...business logic...
  }

  async listHistory(params: {
    userId: string;
    page: number;
    limit: number;
    search?: string;
    status: string;
    sort: string;
  }): Promise<Result<PaginatedConversations>> {
    // Validate + query via repository
    const result = await ChatRepository.findPaginated({
      userId: params.userId, // ALWAYS scoped
      ...params,
    });
    return this.ok(result);
  }
}

export const chatService = new ChatService();
```

```typescript
// Example: API route is a THIN CONTROLLER — no business logic
// src/app/api/chat/[id]/messages/route.ts

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = await auth();
  if (!session?.user) return unauthorized();

  const body = await req.json();
  const result = await chatService.sendMessage({
    userId: session.user.id,
    conversationId: params.id,
    message: body.message,
  });

  if (!result.success) return errorResponse(result.error);
  return new Response(result.data.stream, { headers: sseHeaders });
}
```

### 3.3 Project Structure

```
assistflow/
├── README.md                     # Project overview with links to all docs
├── .env.local                    # Environment variables (NEVER commit)
├── .env.example                  # Template with all required vars
├── .gitignore
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── docs/                           # PROJECT DOCUMENTATION HUB
│   ├── setup/
│   │   ├── getting-started.md      # Full setup guide for new devs
│   │   ├── environment-vars.md     # Every env var explained
│   │   ├── database-setup.md       # PostgreSQL install, migrate, seed
│   │   ├── external-services.md    # Composio, Anthropic, Google OAuth setup
│   │   └── troubleshooting.md      # Common setup issues + fixes
│   ├── architecture/
│   │   ├── overview.md             # High-level system architecture diagram
│   │   ├── service-objects.md      # Service layer pattern explained + rules
│   │   ├── repository-pattern.md   # Data access conventions
│   │   ├── auth-flow.md            # Authentication + authorization flow diagrams
│   │   ├── chat-streaming.md       # SSE streaming + tool call loop explained
│   │   ├── composio-integration.md # How Composio sessions, tools, OAuth work
│   │   └── data-model.md           # ER diagram + schema decisions
│   ├── adr/                        # Architecture Decision Records
│   │   ├── 000-template.md         # ADR template
│   │   ├── 001-nextjs-app-router.md
│   │   ├── 002-service-objects-pattern.md
│   │   ├── 003-argon2-over-bcrypt.md
│   │   ├── 004-sse-over-websockets.md
│   │   ├── 005-soft-delete-conversations.md
│   │   ├── 006-composio-manual-auth.md
│   │   ├── 007-database-sessions-over-jwt.md
│   │   └── 008-zod-shared-schemas.md
│   ├── security/
│   │   ├── casa-compliance.md      # CASA Tier 2 checklist + evidence
│   │   ├── threat-model.md         # STRIDE threat model for AssistFlow
│   │   ├── auth-security.md        # Password policy, lockout, enumeration prevention
│   │   └── api-security.md         # Rate limiting, CSRF, input validation, headers
│   ├── tech-debt/
│   │   ├── current.md              # Active tech debt items + severity + owner
│   │   └── resolved.md             # Closed tech debt items (for history)
│   ├── api/
│   │   ├── overview.md             # API conventions (REST, error format, pagination)
│   │   ├── auth-endpoints.md       # POST /api/auth/*
│   │   ├── chat-endpoints.md       # /api/chat/* + /api/history/*
│   │   ├── connection-endpoints.md # /api/connections/*
│   │   └── admin-endpoints.md      # /api/admin/*
│   └── runbooks/
│       ├── deploy.md               # Deployment steps (Vercel + Docker)
│       ├── rollback.md             # How to rollback a bad deploy
│       ├── incident-response.md    # What to do when things break
│       └── data-migration.md       # How to run Prisma migrations safely
├── prisma/
│   ├── schema.prisma             # Database schema
│   ├── migrations/               # Version-controlled migrations
│   └── seed.ts                   # Seed admin user + default toolkit config
├── src/
│   ├── app/                        # PRESENTATION — thin controllers only
│   │   ├── layout.tsx              # Root layout with providers
│   │   ├── page.tsx                # Landing / redirect to /chat
│   │   ├── (auth)/
│   │   │   ├── login/page.tsx
│   │   │   ├── register/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   ├── reset-password/page.tsx
│   │   │   └── layout.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx
│   │   │   ├── chat/
│   │   │   │   ├── page.tsx            # New chat → redirects to /chat/[id]
│   │   │   │   └── [id]/page.tsx       # Chat conversation view
│   │   │   ├── history/page.tsx        # Full chat history with search
│   │   │   ├── connections/page.tsx    # User's connected apps
│   │   │   └── settings/
│   │   │       ├── page.tsx            # Profile & preferences
│   │   │       ├── security/page.tsx   # Password, active sessions
│   │   │       └── data/page.tsx       # Export data, delete account
│   │   ├── admin/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                # Dashboard overview
│   │   │   ├── toolkits/page.tsx       # Enable/disable toolkits
│   │   │   ├── users/page.tsx          # User management
│   │   │   └── audit-log/page.tsx      # Security audit log
│   │   └── api/                        # Thin controllers → call services
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── chat/
│   │       │   ├── route.ts                    # POST → chatService.create()
│   │       │   └── [id]/
│   │       │       ├── route.ts                # GET/PATCH/DELETE → chatService.*()
│   │       │       └── messages/route.ts       # POST → chatService.sendMessage()
│   │       ├── history/
│   │       │   ├── route.ts                    # GET → chatService.listHistory()
│   │       │   └── bulk/route.ts               # POST → chatService.bulkAction()
│   │       ├── connections/
│   │       │   ├── route.ts                    # GET → connectionService.list()
│   │       │   └── [toolkit]/
│   │       │       ├── authorize/route.ts      # POST → connectionService.authorize()
│   │       │       └── route.ts                # DELETE → connectionService.disconnect()
│   │       └── admin/
│   │           ├── toolkits/route.ts           # GET/PATCH → adminService.toolkits()
│   │           ├── users/route.ts              # GET → adminService.listUsers()
│   │           └── audit-log/route.ts          # GET → adminService.queryAuditLog()
│   │
│   ├── services/                   # SERVICE LAYER — all business logic
│   │   ├── base.service.ts         # Result<T> type, base class
│   │   ├── auth.service.ts         # Register, login, password reset, lockout
│   │   ├── chat.service.ts         # Create, send message, rename, pin, delete
│   │   ├── history.service.ts      # Search, paginate, bulk actions, export
│   │   ├── ai.service.ts           # Anthropic completions, streaming, tool call loop
│   │   ├── connection.service.ts   # Composio OAuth, connect/disconnect, status check
│   │   ├── toolkit.service.ts      # Admin toolkit enable/disable, list all
│   │   ├── user.service.ts         # Profile updates, password change, session mgmt
│   │   ├── admin.service.ts        # User management, audit log queries
│   │   └── audit.service.ts        # Write + query audit logs
│   │
│   ├── repositories/               # REPOSITORY LAYER — data access only
│   │   ├── base.repository.ts      # Shared Prisma helpers (pagination, soft delete)
│   │   ├── user.repository.ts      # User CRUD, find by email, update login stats
│   │   ├── chat.repository.ts      # Conversation CRUD, search, paginate
│   │   ├── message.repository.ts   # Message CRUD, get by conversation
│   │   ├── connection.repository.ts # UserConnection CRUD, status updates
│   │   ├── toolkit.repository.ts   # ToolkitConfig CRUD, toggle
│   │   ├── session.repository.ts   # UserSession CRUD, terminate
│   │   └── audit.repository.ts     # AuditLog insert (append-only), query
│   │
│   ├── schemas/                    # ZOD SCHEMAS — shared validation
│   │   ├── auth.schema.ts          # registerSchema, loginSchema, passwordSchema
│   │   ├── chat.schema.ts          # messageSchema, conversationTitleSchema
│   │   ├── history.schema.ts       # historyQuerySchema, bulkActionSchema
│   │   ├── connection.schema.ts    # toolkitSlugSchema
│   │   └── admin.schema.ts         # toolkitToggleSchema, userQuerySchema
│   │
│   ├── components/                 # PRESENTATION — React UI
│   │   ├── ui/                     # Reusable primitives (Button, Input, Dialog, etc.)
│   │   ├── chat/
│   │   │   ├── ChatSidebar.tsx
│   │   │   ├── ChatWindow.tsx
│   │   │   ├── MessageBubble.tsx
│   │   │   ├── ToolCallCard.tsx
│   │   │   ├── ChatInput.tsx
│   │   │   └── StreamingText.tsx
│   │   ├── history/
│   │   │   ├── ChatHistoryList.tsx
│   │   │   ├── ChatHistorySearch.tsx
│   │   │   ├── ChatHistoryItem.tsx
│   │   │   └── BulkActions.tsx
│   │   ├── connections/
│   │   │   ├── ConnectionCard.tsx
│   │   │   └── ConnectionsGrid.tsx
│   │   ├── admin/
│   │   │   ├── ToolkitToggleCard.tsx
│   │   │   └── ToolkitGrid.tsx
│   │   └── layout/
│   │       ├── Sidebar.tsx
│   │       ├── Topbar.tsx
│   │       └── UserMenu.tsx
│   │
│   ├── lib/                        # INFRASTRUCTURE — clients, configs, no business logic
│   │   ├── prisma.ts               # Prisma client singleton
│   │   ├── auth.ts                 # NextAuth config (calls AuthService internally)
│   │   ├── anthropic.ts            # Anthropic SDK client singleton
│   │   ├── composio.ts             # Composio SDK client singleton
│   │   ├── rate-limit.ts           # Rate limiter instances
│   │   ├── audit.ts                # Low-level audit write (called by AuditService)
│   │   ├── sanitize.ts             # DOMPurify wrappers
│   │   ├── csrf.ts                 # CSRF token generation + validation
│   │   ├── errors.ts               # AppError, AuthError, errorResponse()
│   │   └── utils.ts                # cn(), formatDate, etc.
│   │
│   ├── middleware.ts                # Auth guards, security headers, rate limiting
│   │
│   ├── hooks/                      # Client-side React hooks
│   │   ├── useChat.ts
│   │   ├── useChatHistory.ts
│   │   ├── useConnections.ts
│   │   └── useToolkits.ts
│   │
│   └── types/                      # TypeScript type definitions
│       ├── chat.ts
│       ├── composio.ts
│       ├── service.ts              # Result<T>, ServiceError, PaginatedResult<T>
│       └── next-auth.d.ts
│
└── public/
    ├── icons/
    └── logo.svg
```

### 3.4 Architecture Rules

**Route handlers (thin controllers):**
- Parse request, extract session, call one service method, return response
- Maximum 10-15 lines of code per handler
- No Prisma imports, no business logic, no direct SDK calls
- Pattern: `authenticate → call service → map result to HTTP response`

**Services:**
- Own all business logic, validation, authorization, and audit logging
- Each public method = one use case (like a Rails service object `call` method)
- May call other services for cross-domain operations
- Return `Result<T>` — never throw (except re-throwing auth errors from `requireAuth()`)
- Stateless — no instance variables that persist across calls

**Repositories:**
- Pure data access — Prisma queries only
- Every query that touches user data MUST include `userId` in the where clause
- Return domain objects, not Prisma-specific types
- Reusable across services (e.g., `ChatRepository.findByIdAndUser()` used by ChatService and HistoryService)
- Never contain business logic — no conditionals beyond query building

**Schemas:**
- Centralized Zod schemas, imported by services and optionally by client components
- One file per domain, matching the service files

**Lib (infrastructure):**
- SDK client singletons, configuration, low-level utilities
- Zero business logic — if you're adding an `if` statement about domain rules, it belongs in a service

### 3.5 Documentation System

Every part of the codebase is documented. The `docs/` folder is the single source of truth and the `README.md` is the entry point that links to everything. Documentation is NOT optional — it ships with the code and is updated in the same PR.

---

## 4. Project Documentation (`docs/` + `README.md`)

### 4.1 README.md (Root — the entry point)

The root `README.md` is what new developers see first. It must contain:

```markdown
# AssistFlow

AI-powered automation platform with 800+ app integrations via Composio.

## Quick Start

> New to the project? Follow the [Getting Started Guide](docs/setup/getting-started.md).

### Prerequisites

- Node.js >= 20
- PostgreSQL >= 15
- A Composio account ([composio.dev](https://composio.dev))
- An Anthropic API key
- (Optional) Google OAuth credentials

### 1. Clone & install

\`\`\`bash
git clone <repo-url>
cd assistflow
npm install
\`\`\`

### 2. Configure environment

\`\`\`bash
cp .env.example .env.local
# Fill in all values — see docs/setup/environment-vars.md for details
\`\`\`

### 3. Set up database

\`\`\`bash
npx prisma migrate dev
npx prisma db seed     # Creates admin user + default toolkits
\`\`\`

> **Default admin credentials (local dev only):**
> Email: `admin@assistflow.local` / Password: `ChangeMe123456`
> ⚠️ Change immediately after first login.

### 4. Run

\`\`\`bash
npm run dev            # http://localhost:3000
\`\`\`

## Documentation

| Topic | Link |
|-------|------|
| **Setup & Installation** | [docs/setup/getting-started.md](docs/setup/getting-started.md) |
| **Environment Variables** | [docs/setup/environment-vars.md](docs/setup/environment-vars.md) |
| **Database Setup** | [docs/setup/database-setup.md](docs/setup/database-setup.md) |
| **External Services** | [docs/setup/external-services.md](docs/setup/external-services.md) |
| **Troubleshooting** | [docs/setup/troubleshooting.md](docs/setup/troubleshooting.md) |
| | |
| **Architecture Overview** | [docs/architecture/overview.md](docs/architecture/overview.md) |
| **Service Objects Pattern** | [docs/architecture/service-objects.md](docs/architecture/service-objects.md) |
| **Repository Pattern** | [docs/architecture/repository-pattern.md](docs/architecture/repository-pattern.md) |
| **Auth Flow** | [docs/architecture/auth-flow.md](docs/architecture/auth-flow.md) |
| **Chat & Streaming** | [docs/architecture/chat-streaming.md](docs/architecture/chat-streaming.md) |
| **Composio Integration** | [docs/architecture/composio-integration.md](docs/architecture/composio-integration.md) |
| **Data Model** | [docs/architecture/data-model.md](docs/architecture/data-model.md) |
| | |
| **Architecture Decisions** | [docs/adr/](docs/adr/) |
| **Security & CASA Compliance** | [docs/security/casa-compliance.md](docs/security/casa-compliance.md) |
| **API Reference** | [docs/api/overview.md](docs/api/overview.md) |
| **Tech Debt Tracker** | [docs/tech-debt/current.md](docs/tech-debt/current.md) |
| **Runbooks** | [docs/runbooks/](docs/runbooks/) |

## Architecture

\`\`\`
Presentation (app/, components/)  →  thin controllers, React UI
Service Layer (services/)         →  all business logic
Repository Layer (repositories/)  →  data access (Prisma)
Infrastructure (lib/)             →  SDK clients, configs, utilities
\`\`\`

> See [docs/architecture/service-objects.md](docs/architecture/service-objects.md) for full rules.

## Git Workflow

- `main` = stable foundation (protected, PRs only)
- Features: `git checkout -b feature/xxx main` → PR → squash merge
- Commits: `feat(scope):`, `fix(scope):`, `refactor(scope):`

## Tech Stack

Next.js 15 · React 19 · TypeScript · Tailwind CSS · PostgreSQL · Prisma
Anthropic Claude · Composio · NextAuth v5 · argon2 · Zod
```

### 4.2 Setup Docs (`docs/setup/`)

#### `getting-started.md` — The full new-developer onboarding guide

```markdown
# Getting Started — New Developer Guide

Welcome to AssistFlow! This guide gets you from zero to running in ~15 minutes.

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | >= 20.x | [nodejs.org](https://nodejs.org) or `nvm install 20` |
| npm | >= 10.x | Comes with Node.js |
| PostgreSQL | >= 15 | `brew install postgresql@15` / [postgresql.org](https://postgresql.org) |
| Git | >= 2.x | [git-scm.com](https://git-scm.com) |

## Step-by-step

### 1. Clone the repo
\`\`\`bash
git clone <repo-url>
cd assistflow
\`\`\`

### 2. Install dependencies
\`\`\`bash
npm install
\`\`\`

### 3. Set up environment
\`\`\`bash
cp .env.example .env.local
\`\`\`
Open `.env.local` and fill in each value.
See [environment-vars.md](environment-vars.md) for detailed explanation of every variable.

### 4. Set up the database
See [database-setup.md](database-setup.md) for PostgreSQL installation options.

\`\`\`bash
# Create the database
createdb assistflow

# Run migrations
npx prisma migrate dev

# Seed with admin user + default toolkit configs
npx prisma db seed
\`\`\`

### 5. Set up external services
See [external-services.md](external-services.md) for:
- Getting a Composio API key
- Getting an Anthropic API key
- Setting up Google OAuth credentials

### 6. Run the app
\`\`\`bash
npm run dev
\`\`\`
Open http://localhost:3000. Log in with the seeded admin credentials.

### 7. Verify everything works
- [ ] Can log in with admin credentials
- [ ] Can create a new chat
- [ ] Can send a message and get an AI response
- [ ] Admin dashboard loads at /admin
- [ ] Prisma Studio works: `npx prisma studio`

## Common issues
See [troubleshooting.md](troubleshooting.md).
```

#### `environment-vars.md`

```markdown
# Environment Variables

Every environment variable used by AssistFlow, explained.

## Required

| Variable | Description | How to get it |
|----------|-------------|---------------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/assistflow` |
| `NEXTAUTH_URL` | App base URL | `http://localhost:3000` (dev) |
| `NEXTAUTH_SECRET` | Session encryption key (>=256 bits) | `openssl rand -base64 64` |
| `ANTHROPIC_API_KEY` | Claude API key | [console.anthropic.com](https://console.anthropic.com) |
| `COMPOSIO_API_KEY` | Composio API key | [platform.composio.dev](https://platform.composio.dev) |

## Optional

| Variable | Description | Default |
|----------|-------------|---------|
| `ANTHROPIC_MODEL` | Claude model to use | `claude-sonnet-4-20250514` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | — (disables Google login) |
| `GOOGLE_CLIENT_SECRET` | Google OAuth secret | — |
| `UPSTASH_REDIS_REST_URL` | Redis for rate limiting | — (falls back to in-memory) |
| `UPSTASH_REDIS_REST_TOKEN` | Redis auth token | — |
| `ALLOWED_ORIGINS` | CORS origins (comma-separated) | `http://localhost:3000` |
| `PASSWORD_MIN_LENGTH` | Minimum password length | `12` |
| `ACCOUNT_LOCKOUT_THRESHOLD` | Failed login attempts before lockout | `5` |
| `ACCOUNT_LOCKOUT_DURATION_MINUTES` | Lockout cooldown | `15` |
| `SESSION_MAX_AGE_HOURS` | Session timeout | `24` |

## Security notes

- NEVER commit `.env.local` — it's in `.gitignore`
- In production, use your platform's secret management (Vercel env vars, AWS Secrets Manager, etc.)
- Rotate `NEXTAUTH_SECRET` periodically — this invalidates all sessions
- `COMPOSIO_API_KEY` and `ANTHROPIC_API_KEY` are server-side only — never exposed to the browser
```

#### `database-setup.md`

```markdown
# Database Setup

## Install PostgreSQL

**macOS:**
\`\`\`bash
brew install postgresql@15
brew services start postgresql@15
\`\`\`

**Ubuntu/Debian:**
\`\`\`bash
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
\`\`\`

**Docker (alternative):**
\`\`\`bash
docker run -d --name assistflow-db \
  -e POSTGRES_USER=assistflow \
  -e POSTGRES_PASSWORD=localdev \
  -e POSTGRES_DB=assistflow \
  -p 5432:5432 \
  postgres:15
\`\`\`

## Create the database

\`\`\`bash
createdb assistflow
# Or if using a specific user:
psql -c "CREATE DATABASE assistflow;"
\`\`\`

## Run migrations

\`\`\`bash
npx prisma migrate dev
\`\`\`

This creates all tables defined in `prisma/schema.prisma`.

## Seed data

\`\`\`bash
npx prisma db seed
\`\`\`

This creates:
- **Admin user**: `admin@assistflow.local` / `ChangeMe123456` (change immediately)
- **Default toolkit configs**: gmail, github, notion, slack, google-drive, linkedin,
  google-calendar, trello, jira, asana (all disabled by default — admin enables them)

## Useful commands

\`\`\`bash
npx prisma studio           # Visual database browser at localhost:5555
npx prisma migrate reset    # ⚠️ Drops all data, re-runs migrations + seed
npx prisma db push          # Push schema changes without creating a migration (dev only)
npx prisma generate         # Regenerate Prisma client after schema changes
\`\`\`

## Migrations workflow

When you change `prisma/schema.prisma`:
\`\`\`bash
npx prisma migrate dev --name describe_your_change
\`\`\`
This creates a migration file in `prisma/migrations/`. Commit it.
See [docs/runbooks/data-migration.md](../runbooks/data-migration.md) for production migration steps.
```

### 4.3 Architecture Decision Records (`docs/adr/`)

Every significant technical decision is recorded as an ADR. These are **append-only** — we never delete ADRs, only supersede them with new ones.

#### ADR Template (`docs/adr/000-template.md`)

```markdown
# ADR-NNN: [Title]

**Status:** Proposed | Accepted | Deprecated | Superseded by ADR-XXX
**Date:** YYYY-MM-DD
**Author:** [name]
**PR:** #NNN (if applicable)

## Context

What is the problem? What constraints exist?

## Decision

What did we decide to do?

## Consequences

### Positive
- What gets better?

### Negative
- What gets worse? What new problems does this create?

### Neutral
- What trade-offs are we accepting?

## Alternatives considered

| Alternative | Why rejected |
|-------------|-------------|
| Option A | Reason |
| Option B | Reason |
```

#### Example ADRs (create on `main`):

**`docs/adr/001-nextjs-app-router.md`**
- Context: Need a React framework with SSR, API routes, and edge support
- Decision: Next.js 15 with App Router (over Pages Router, Remix, SvelteKit)
- Consequences: Requires understanding of Server Components; RSC can't use hooks

**`docs/adr/002-service-objects-pattern.md`**
- Context: Need clear separation of business logic from route handlers
- Decision: Service Objects pattern adapted from Rails (over controller-heavy, or raw functions)
- Consequences: More files, but each file has a single clear purpose; easy to test services in isolation

**`docs/adr/003-argon2-over-bcrypt.md`**
- Context: Need secure password hashing for CASA/ASVS compliance
- Decision: argon2id (over bcrypt, scrypt)
- Consequences: Requires native Node addon; slower than bcrypt but more GPU-resistant; PHC winner; OWASP recommended

**`docs/adr/004-sse-over-websockets.md`**
- Context: Need real-time streaming for AI responses
- Decision: Server-Sent Events (over WebSockets, polling)
- Consequences: Simpler than WebSockets; one-directional (server→client) which is all we need for streaming; works through proxies/CDNs; no ws library needed

**`docs/adr/005-soft-delete-conversations.md`**
- Context: Users want to delete chats, but we need audit trail + admin recovery
- Decision: Soft delete with status enum (ACTIVE/ARCHIVED/DELETED) over hard delete
- Consequences: Queries must always filter by status; storage grows over time; need periodic cleanup job for truly old DELETED records

**`docs/adr/006-composio-manual-auth.md`**
- Context: Composio offers in-chat auth (AI prompts user to connect) or manual auth (our UI handles it)
- Decision: Manual auth with `manageConnections: false` (over in-chat auth)
- Consequences: We build our own Connections UI; users connect apps before chatting; cleaner UX; we control the OAuth flow entirely

**`docs/adr/007-database-sessions-over-jwt.md`**
- Context: Need session management for NextAuth — JWT strategy vs database strategy
- Decision: Database sessions (over JWT)
- Consequences: Requires DB lookup on every request (slight latency); enables session listing + termination UI; sessions can be invalidated server-side (critical for password change); ASVS compliant

**`docs/adr/008-zod-shared-schemas.md`**
- Context: Need input validation on both client and server
- Decision: Centralized Zod schemas in `schemas/` imported by both services and client components
- Consequences: Single source of truth for validation; client-side validation is optional UI sugar; server-side is mandatory security

### 4.4 Tech Debt Tracker (`docs/tech-debt/`)

#### `docs/tech-debt/current.md`

```markdown
# Active Tech Debt

Track technical debt items. Each entry has a severity, owner, and target resolution.

| ID | Severity | Area | Description | Created | Target | Owner |
|----|----------|------|-------------|---------|--------|-------|
| TD-001 | Medium | Security | CSP still uses `unsafe-eval` for dev; tighten for prod | 2025-XX-XX | Before launch | — |
| TD-002 | Low | Chat | No message pagination within a conversation (loads all messages) | 2025-XX-XX | v1.1 | — |
| TD-003 | Medium | Composio | No webhook for OAuth completion; relying on polling | 2025-XX-XX | v1.1 | — |
| TD-004 | Low | Admin | Toolkit list is not cached; refetch on every admin page load | 2025-XX-XX | v1.1 | — |

## Severity definitions

- **Critical**: Security vulnerability or data loss risk. Fix immediately.
- **High**: Major feature broken or significant perf issue. Fix this sprint.
- **Medium**: Non-ideal implementation, works but should be improved. Fix within 2 sprints.
- **Low**: Nice-to-have improvement. Fix when convenient.

## Adding new items

Add a row to the table above in your PR. Include: ID (increment), severity, area, description, date.
When resolved, move to [resolved.md](resolved.md) with the fix PR number.
```

### 4.5 API Documentation (`docs/api/`)

#### `docs/api/overview.md`

```markdown
# API Conventions

## Base URL

\`\`\`
Development: http://localhost:3000/api
Production:  https://your-domain.com/api
\`\`\`

## Authentication

All API routes (except `/api/auth/*`) require a valid session cookie.
Session cookies are set automatically by NextAuth after login.

## Error format

All errors follow a consistent shape:

\`\`\`json
{
  "error": "Human-readable error message"
}
\`\`\`

Status codes:
- `400` — Invalid input (validation failed)
- `401` — Not authenticated
- `403` — Not authorized (wrong role or not resource owner)
- `404` — Resource not found (or not owned by caller)
- `429` — Rate limited
- `500` — Internal server error (no details exposed)

## Pagination

All list endpoints return:

\`\`\`json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 142,
    "totalPages": 8
  }
}
\`\`\`

Query params: `?page=1&limit=20`

## Rate limits

| Endpoint | Limit |
|----------|-------|
| `POST /api/auth/login` | 5 / 15 min (per IP) |
| `POST /api/auth/register` | 3 / hour (per IP) |
| `POST /api/chat/*/messages` | 30 / min (per user) |
| `POST /api/connections/*/authorize` | 10 / hour (per user) |
| All other endpoints | 100 / min (per user) |
```

### 4.6 Runbooks (`docs/runbooks/`)

Operational guides for production scenarios:

- **`deploy.md`** — Vercel deploy steps, Docker build + push, environment config
- **`rollback.md`** — How to revert a Vercel deployment, how to rollback a Prisma migration
- **`incident-response.md`** — What to do when: API is down, database is unreachable, rate limiter blocks legitimate users, Composio outage
- **`data-migration.md`** — How to safely run `prisma migrate deploy` in production, backup before migrate, verify after migrate

### 4.7 Documentation Rules

1. **Docs ship with code** — if your PR adds a feature, update or create the relevant doc in the same PR.
2. **README links everything** — every doc file must be reachable from the root README.md's documentation table.
3. **ADRs are append-only** — never edit an accepted ADR. Supersede it with a new one.
4. **Tech debt is tracked** — if you knowingly ship something imperfect, add a row to `tech-debt/current.md`.
5. **Setup docs are testable** — follow your own getting-started guide on a clean machine before merging.
6. **API docs match reality** — if you change a route's input/output, update `docs/api/`.
7. **No orphan docs** — every file in `docs/` must be linked from at least one other doc or the README.

---

## 5. Database Schema (Prisma)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum Role {
  USER
  ADMIN
}

enum ConversationStatus {
  ACTIVE
  ARCHIVED
  DELETED
}

model User {
  id              String    @id @default(cuid())
  name            String?
  email           String    @unique
  emailVerified   DateTime?
  hashedPassword  String?   // null for OAuth-only users (argon2 hash)
  image           String?
  role            Role      @default(USER)
  isActive        Boolean   @default(true)  // Admin can deactivate
  failedLogins    Int       @default(0)     // Account lockout counter
  lockedUntil     DateTime?                 // Account lockout timestamp
  lastLoginAt     DateTime?
  lastLoginIp     String?
  passwordChangedAt DateTime?               // Force re-auth after password change
  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  accounts      Account[]
  sessions      UserSession[]
  conversations Conversation[]
  connections   UserConnection[]
  auditLogs     AuditLog[]
}

model Account {
  id                String  @id @default(cuid())
  userId            String
  type              String
  provider          String
  providerAccountId String
  refresh_token     String? @db.Text
  access_token      String? @db.Text
  expires_at        Int?
  token_type        String?
  scope             String?
  id_token          String? @db.Text
  session_state     String?

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([provider, providerAccountId])
}

// Persistent session tracking (not ephemeral JWT — enables "view active sessions")
model UserSession {
  id           String   @id @default(cuid())
  sessionToken String   @unique
  userId       String
  expires      DateTime
  userAgent    String?  // Browser/device info for session management UI
  ipAddress    String?
  createdAt    DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}

model VerificationToken {
  identifier String
  token      String   @unique
  expires    DateTime

  @@unique([identifier, token])
}

// Password reset tokens (separate from verification for clarity)
model PasswordResetToken {
  id        String   @id @default(cuid())
  email     String
  token     String   @unique
  expires   DateTime
  used      Boolean  @default(false)
  createdAt DateTime @default(now())

  @@index([email])
}

model Conversation {
  id        String             @id @default(cuid())
  title     String             @default("New Chat")
  userId    String
  status    ConversationStatus @default(ACTIVE)
  pinned    Boolean            @default(false)
  createdAt DateTime           @default(now())
  updatedAt DateTime           @updatedAt

  user     User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  messages Message[]

  @@index([userId, status, updatedAt(sort: Desc)])
  @@index([userId, pinned, updatedAt(sort: Desc)])
}

model Message {
  id             String   @id @default(cuid())
  conversationId String
  role           String   // "user" | "assistant" | "system" | "tool"
  content        String   @db.Text
  toolCalls      Json?    // Array of tool call objects if assistant used tools
  toolResults    Json?    // Results from tool executions
  tokenCount     Int?     // Track token usage per message
  createdAt      DateTime @default(now())

  conversation Conversation @relation(fields: [conversationId], references: [id], onDelete: Cascade)

  @@index([conversationId, createdAt])
}

// Tracks which toolkits a user has connected via Composio OAuth
model UserConnection {
  id                 String   @id @default(cuid())
  userId             String
  toolkitSlug        String   // e.g., "gmail", "github", "notion"
  composioAccountId  String?  // Composio connected_account_id
  status             String   @default("pending") // "pending" | "active" | "expired" | "revoked"
  connectedAt        DateTime?
  lastUsedAt         DateTime?
  createdAt          DateTime @default(now())
  updatedAt          DateTime @updatedAt

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@unique([userId, toolkitSlug])
  @@index([userId, status])
}

// Admin-controlled: which toolkits are available to users
model ToolkitConfig {
  id          String   @id @default(cuid())
  slug        String   @unique // Composio toolkit slug: "gmail", "github", etc.
  name        String             // Display name
  description String?
  icon        String?            // URL or icon identifier
  category    String?            // "communication", "dev_tools", "productivity", etc.
  enabled     Boolean  @default(false) // Admin toggle
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  @@index([enabled])
  @@index([category])
}

// Security audit log — append-only, never delete
model AuditLog {
  id        String   @id @default(cuid())
  userId    String?  // null for unauthenticated events (failed login attempts)
  action    String   // e.g., "LOGIN_SUCCESS", "LOGIN_FAILED", "PASSWORD_CHANGED", etc.
  resource  String?  // e.g., "conversation:abc123", "toolkit:gmail"
  metadata  Json?    // Additional context (IP, user-agent, old/new values, etc.)
  ipAddress String?
  userAgent String?
  createdAt DateTime @default(now())

  user User? @relation(fields: [userId], references: [id], onDelete: SetNull)

  @@index([userId, createdAt(sort: Desc)])
  @@index([action, createdAt(sort: Desc)])
  @@index([createdAt(sort: Desc)])
}
```

---

## 6. Environment Variables

```env
# .env.example

# Database
DATABASE_URL="postgresql://user:password@localhost:5432/assistflow"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="generate-with-openssl-rand-base64-64"  # >=256 bits entropy

# Google OAuth (for user login)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# Anthropic (AI)
ANTHROPIC_API_KEY=""
ANTHROPIC_MODEL="claude-sonnet-4-20250514"

# Composio (Tool integrations)
COMPOSIO_API_KEY=""

# Rate Limiting (optional — uses in-memory fallback in dev)
UPSTASH_REDIS_REST_URL=""
UPSTASH_REDIS_REST_TOKEN=""

# Security
ALLOWED_ORIGINS="http://localhost:3000"  # Comma-separated for CORS
PASSWORD_MIN_LENGTH="12"
ACCOUNT_LOCKOUT_THRESHOLD="5"            # Failed attempts before lockout
ACCOUNT_LOCKOUT_DURATION_MINUTES="15"
SESSION_MAX_AGE_HOURS="24"
```

---

## 7. Security Architecture (CASA / OWASP ASVS Compliance)

This section defines mandatory security controls aligned with **Google CASA Tier 2** requirements, which is built on **OWASP ASVS Level 2**. Every implementation detail below is non-negotiable.

### 6.1 Authentication (ASVS V2)

#### Password Policy (V2.1)
```typescript
// src/lib/auth-helpers.ts
import argon2 from "argon2";
import { z } from "zod";

// OWASP ASVS 2.1.1 — minimum 12 characters, no artificial max below 128
// OWASP ASVS 2.1.7 — check against breached password lists
export const passwordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .max(128, "Password must be at most 128 characters")
  .refine(
    (pw) => /[a-z]/.test(pw) && /[A-Z]/.test(pw) && /[0-9]/.test(pw),
    "Password must contain lowercase, uppercase, and a number"
  );

// OWASP ASVS 2.4.1 — use argon2id (recommended by OWASP, PHC winner)
// argon2id resists both side-channel and GPU attacks
export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,    // 64 MB
    timeCost: 3,          // 3 iterations
    parallelism: 4,
  });
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  return argon2.verify(hash, password);
}
```

#### Account Lockout (V2.2)
```typescript
// After ACCOUNT_LOCKOUT_THRESHOLD failed attempts, lock for ACCOUNT_LOCKOUT_DURATION_MINUTES
// Reset counter on successful login
// ASVS 2.2.1 — anti-automation controls

export async function handleFailedLogin(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return; // Do NOT reveal if user exists

  const threshold = parseInt(process.env.ACCOUNT_LOCKOUT_THRESHOLD || "5");
  const lockoutMinutes = parseInt(process.env.ACCOUNT_LOCKOUT_DURATION_MINUTES || "15");

  const newCount = user.failedLogins + 1;
  const updates: any = { failedLogins: newCount };

  if (newCount >= threshold) {
    updates.lockedUntil = new Date(Date.now() + lockoutMinutes * 60 * 1000);
  }

  await prisma.user.update({ where: { id: user.id }, data: updates });
}

export async function isAccountLocked(user: { lockedUntil: Date | null }): Promise<boolean> {
  if (!user.lockedUntil) return false;
  if (user.lockedUntil > new Date()) return true;
  return false; // Lockout expired
}

export async function handleSuccessfulLogin(userId: string, ip: string): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      failedLogins: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      lastLoginIp: ip,
    },
  });
}
```

#### Registration Security
```typescript
// ASVS 2.1.2 — do NOT reveal whether an email is already registered
// On duplicate email, show generic "check your email" message, same as successful registration
// This prevents user enumeration attacks

// ASVS 2.1.9 — no password composition rules beyond length (no "must have special char")
// ... but we do require mixed case + number above for practical strength

// ASVS 2.1.7 — check haveibeenpwned API for breached passwords (optional but recommended)
export async function isPasswordBreached(password: string): Promise<boolean> {
  const crypto = await import("crypto");
  const sha1 = crypto.createHash("sha1").update(password).digest("hex").toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);

  const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`);
  const text = await res.text();
  return text.includes(suffix);
}
```

#### Generic Error Messages
```typescript
// CRITICAL: Login errors MUST be generic to prevent user enumeration
// ASVS 2.2.2 — "Invalid email or password" — NEVER "user not found" or "wrong password"

const LOGIN_ERROR = "Invalid email or password";
const REGISTER_SUCCESS = "If that email is available, you'll receive a confirmation";
const RESET_SUCCESS = "If an account exists with that email, you'll receive a reset link";
```

### 6.2 Session Management (ASVS V3)

```typescript
// src/lib/auth.ts — NextAuth v5 configuration

import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  session: {
    strategy: "database",          // ASVS 3.2.1 — server-side session storage
    maxAge: 24 * 60 * 60,          // ASVS 3.3.1 — 24h absolute timeout
    updateAge: 15 * 60,            // Refresh session every 15 minutes
  },
  cookies: {
    sessionToken: {
      options: {
        httpOnly: true,            // ASVS 3.4.2 — no JS access to session cookie
        secure: process.env.NODE_ENV === "production",  // ASVS 3.4.1 — Secure flag
        sameSite: "lax",           // ASVS 3.4.3 — SameSite attribute
        path: "/",
      },
    },
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code",
        },
      },
    }),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        // Validate input shape
        const parsed = z.object({
          email: z.string().email(),
          password: z.string().min(1),
        }).safeParse(credentials);

        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });

        // ASVS 2.2.2 — generic rejection (don't reveal if user exists)
        if (!user?.hashedPassword) return null;
        if (!user.isActive) return null;
        if (await isAccountLocked(user)) return null;

        const valid = await verifyPassword(user.hashedPassword, parsed.data.password);
        if (!valid) {
          await handleFailedLogin(parsed.data.email);
          await auditLog({
            action: "LOGIN_FAILED",
            metadata: { email: parsed.data.email, reason: "invalid_password" },
          });
          return null;
        }

        // ASVS 3.2.1 — generate new session on authentication
        return { id: user.id, email: user.email, name: user.name, role: user.role };
      },
    }),
  ],
  callbacks: {
    async session({ session, user }) {
      // Augment session with user id and role
      session.user.id = user.id;
      session.user.role = (user as any).role;
      return session;
    },
    async signIn({ user, account }) {
      // Deactivated users cannot sign in
      const dbUser = await prisma.user.findUnique({ where: { id: user.id! } });
      if (dbUser && !dbUser.isActive) return false;
      return true;
    },
  },
  events: {
    async signIn({ user }) {
      await auditLog({ userId: user.id!, action: "LOGIN_SUCCESS" });
    },
    async signOut({ session }) {
      await auditLog({ userId: (session as any)?.userId, action: "LOGOUT" });
    },
  },
  pages: {
    signIn: "/login",
    error: "/login",  // Don't expose default NextAuth error page
  },
});
```

### 6.3 Authorization & Access Control (ASVS V4)

```typescript
// src/middleware.ts — ASVS 4.1.1: enforce access control on trusted service layer

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { auth } from "@/lib/auth";

// Security headers applied to ALL responses (ASVS 14.4)
const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-XSS-Protection": "0",  // Disabled per modern best practices (CSP replaces it)
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  "Strict-Transport-Security": "max-age=63072000; includeSubDomains; preload",
  "Content-Security-Policy": [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",  // Tighten in production
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: https:",
    "font-src 'self'",
    "connect-src 'self' https://api.anthropic.com https://backend.composio.dev",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; "),
};

export async function middleware(request: NextRequest) {
  const response = NextResponse.next();

  // Apply security headers to every response
  Object.entries(securityHeaders).forEach(([key, value]) => {
    response.headers.set(key, value);
  });

  // Remove server information headers
  response.headers.delete("X-Powered-By");
  response.headers.delete("Server");

  const path = request.nextUrl.pathname;
  const session = await auth();

  // --- Public routes (no auth needed) ---
  const publicRoutes = ["/login", "/register", "/forgot-password", "/reset-password"];
  if (publicRoutes.some((r) => path.startsWith(r))) {
    // Redirect authenticated users away from auth pages
    if (session?.user) {
      return NextResponse.redirect(new URL("/chat", request.url));
    }
    return response;
  }

  // --- Protected routes: must be authenticated ---
  const protectedPrefixes = ["/chat", "/history", "/connections", "/settings", "/api/chat", "/api/history", "/api/connections"];
  if (protectedPrefixes.some((p) => path.startsWith(p))) {
    if (!session?.user) {
      if (path.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  // --- Admin routes: must be ADMIN role ---
  if (path.startsWith("/admin") || path.startsWith("/api/admin")) {
    if (!session?.user) {
      if (path.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return NextResponse.redirect(new URL("/login", request.url));
    }
    if (session.user.role !== "ADMIN") {
      // ASVS 4.1.2 — deny by default, log the attempt
      await auditLog({
        userId: session.user.id,
        action: "ADMIN_ACCESS_DENIED",
        metadata: { path },
      });
      if (path.startsWith("/api/")) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      return NextResponse.redirect(new URL("/chat", request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons|logo.svg).*)"],
};
```

#### Server-Side Authorization Helper (defense in depth)
```typescript
// src/services/auth.service.ts (authorization methods)

// ASVS 4.1.1 — EVERY service method must verify authorization
// Never trust the middleware alone — enforce at the service + repository layer too

export async function requireAuth() {
  const session = await auth();
  if (!session?.user) {
    throw new AuthError("Unauthorized", 401);
  }
  return session.user;
}

export async function requireAdmin() {
  const user = await requireAuth();
  if (user.role !== "ADMIN") {
    await auditLog({ userId: user.id, action: "ADMIN_ACCESS_DENIED" });
    throw new AuthError("Forbidden", 403);
  }
  return user;
}

// ASVS 4.2.1 — verify resource ownership (used by ChatService, HistoryService, etc.)
// This pattern is used inside every service that accesses user-owned resources
export async function requireConversationOwner(conversationId: string) {
  const user = await requireAuth();
  const conversation = await ChatRepository.findByIdAndUser(conversationId, user.id);
  if (!conversation) {
    throw new AuthError("Not found", 404); // Don't reveal if it exists for another user
  }
  return { user, conversation };
}
```

### 6.4 Input Validation & Encoding (ASVS V5)

```typescript
// src/lib/sanitize.ts

import { z } from "zod";
import DOMPurify from "isomorphic-dompurify";

// ASVS 5.1.1 — validate all inputs on the server side
// ASVS 5.2.1 — sanitize all HTML to prevent XSS
// ASVS 5.3.1 — parameterized queries (Prisma does this by default)

// Chat message input schema
export const messageSchema = z.object({
  message: z
    .string()
    .min(1, "Message cannot be empty")
    .max(32000, "Message too long")
    .transform((s) => s.trim()),
});

// Conversation title schema
export const conversationTitleSchema = z.object({
  title: z
    .string()
    .min(1)
    .max(200)
    .transform((s) => DOMPurify.sanitize(s.trim(), { ALLOWED_TAGS: [] })),
});

// Registration schema
export const registerSchema = z.object({
  name: z.string().min(1).max(100).transform((s) => s.trim()),
  email: z.string().email().max(254).toLowerCase().trim(),
  password: passwordSchema,
});

// Login schema
export const loginSchema = z.object({
  email: z.string().email().max(254).toLowerCase().trim(),
  password: z.string().min(1).max(128),
});

// Admin toolkit toggle schema
export const toolkitToggleSchema = z.object({
  slug: z.string().regex(/^[a-z0-9_-]+$/).max(100),
  enabled: z.boolean(),
});

// Search / history query schema
export const historyQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  search: z.string().max(200).optional().transform((s) => s?.trim()),
  status: z.enum(["ACTIVE", "ARCHIVED", "ALL"]).default("ACTIVE"),
  sort: z.enum(["newest", "oldest", "title"]).default("newest"),
});

// Sanitize tool call results before displaying in UI
export function sanitizeToolResult(result: unknown): string {
  const str = typeof result === "string" ? result : JSON.stringify(result, null, 2);
  return DOMPurify.sanitize(str, { ALLOWED_TAGS: [] });
}
```

### 6.5 Rate Limiting (ASVS V2.2, V11)

```typescript
// src/lib/rate-limit.ts

import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

// Fallback to in-memory for dev
const redis = process.env.UPSTASH_REDIS_REST_URL
  ? new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN!,
    })
  : null;

// Different limiters for different routes
export const rateLimiters = {
  // Login: strict — 5 attempts per 15 minutes per IP (ASVS 2.2.1)
  login: new Ratelimit({
    redis: redis ?? new Map() as any,
    limiter: Ratelimit.slidingWindow(5, "15 m"),
    prefix: "rl:login",
  }),

  // Registration: 3 per hour per IP
  register: new Ratelimit({
    redis: redis ?? new Map() as any,
    limiter: Ratelimit.slidingWindow(3, "1 h"),
    prefix: "rl:register",
  }),

  // Chat messages: 30 per minute per user
  chatMessage: new Ratelimit({
    redis: redis ?? new Map() as any,
    limiter: Ratelimit.slidingWindow(30, "1 m"),
    prefix: "rl:chat",
  }),

  // API general: 100 per minute per user
  apiGeneral: new Ratelimit({
    redis: redis ?? new Map() as any,
    limiter: Ratelimit.slidingWindow(100, "1 m"),
    prefix: "rl:api",
  }),

  // Password reset: 3 per hour per IP
  passwordReset: new Ratelimit({
    redis: redis ?? new Map() as any,
    limiter: Ratelimit.slidingWindow(3, "1 h"),
    prefix: "rl:pwreset",
  }),

  // Composio OAuth: 10 per hour per user
  oauth: new Ratelimit({
    redis: redis ?? new Map() as any,
    limiter: Ratelimit.slidingWindow(10, "1 h"),
    prefix: "rl:oauth",
  }),
};

export async function checkRateLimit(
  limiter: Ratelimit,
  identifier: string
): Promise<{ success: boolean; remaining: number; reset: number }> {
  const result = await limiter.limit(identifier);
  return {
    success: result.success,
    remaining: result.remaining,
    reset: result.reset,
  };
}
```

### 6.6 Audit Logging (ASVS V7)

```typescript
// src/lib/audit.ts

import { prisma } from "./prisma";

// ASVS 7.1.1 — log all authentication events
// ASVS 7.1.2 — log all access control failures
// ASVS 7.2.1 — include who, what, when, where

type AuditAction =
  | "LOGIN_SUCCESS"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "REGISTER"
  | "PASSWORD_CHANGED"
  | "PASSWORD_RESET_REQUESTED"
  | "PASSWORD_RESET_COMPLETED"
  | "ACCOUNT_LOCKED"
  | "ACCOUNT_UNLOCKED"
  | "ACCOUNT_DEACTIVATED"
  | "ADMIN_ACCESS_DENIED"
  | "CONVERSATION_CREATED"
  | "CONVERSATION_DELETED"
  | "CONVERSATION_BULK_DELETED"
  | "CONNECTION_AUTHORIZED"
  | "CONNECTION_REVOKED"
  | "TOOLKIT_ENABLED"
  | "TOOLKIT_DISABLED"
  | "TOOL_EXECUTED"
  | "TOOL_EXECUTION_FAILED"
  | "DATA_EXPORT_REQUESTED"
  | "ACCOUNT_DELETED"
  | "RATE_LIMIT_EXCEEDED"
  | "SESSION_TERMINATED"
  | "ADMIN_USER_MODIFIED";

interface AuditLogInput {
  userId?: string;
  action: AuditAction;
  resource?: string;
  metadata?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
}

export async function auditLog(input: AuditLogInput): Promise<void> {
  try {
    // ASVS 7.3.1 — never log sensitive data (passwords, tokens, secrets)
    const sanitizedMetadata = input.metadata
      ? Object.fromEntries(
          Object.entries(input.metadata).filter(
            ([key]) => !["password", "token", "secret", "apiKey", "access_token"].includes(key)
          )
        )
      : undefined;

    await prisma.auditLog.create({
      data: {
        userId: input.userId,
        action: input.action,
        resource: input.resource,
        metadata: sanitizedMetadata,
        ipAddress: input.ipAddress,
        userAgent: input.userAgent?.substring(0, 500), // Truncate to prevent abuse
        createdAt: new Date(),
      },
    });
  } catch (error) {
    // Audit logging must never break the application
    console.error("[AUDIT] Failed to write audit log:", error);
  }
}
```

### 6.7 Error Handling (ASVS V7.4, V14)

```typescript
// src/lib/errors.ts

// ASVS 7.4.1 — generic error messages to users
// ASVS 14.2.1 — never leak stack traces, internal paths, or library versions

export class AppError extends Error {
  public statusCode: number;
  public isOperational: boolean;

  constructor(message: string, statusCode: number, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
  }
}

export class AuthError extends AppError {
  constructor(message: string = "Unauthorized", statusCode: number = 401) {
    super(message, statusCode);
  }
}

// Standardized error response — NEVER expose internal details
export function errorResponse(error: unknown) {
  if (error instanceof AppError) {
    return Response.json(
      { error: error.message },
      { status: error.statusCode }
    );
  }

  // Unknown errors — log full detail server-side, return generic to client
  console.error("[ERROR]", error);
  return Response.json(
    { error: "An unexpected error occurred" },
    { status: 500 }
  );
}
```

---

## 8. Chat History System (Complete Implementation)

### 7.1 Data Model

Chat history is powered by the `Conversation` and `Message` models (see schema above). Key features:

- **Per-user isolation**: Every query is scoped to `userId` — users NEVER see each other's chats
- **Soft delete**: `status: DELETED` instead of actual deletion (for admin recovery / audit trail)
- **Archiving**: Users can archive old chats to declutter without losing them
- **Pinning**: Pin important conversations to the top
- **Full-text search**: Search across conversation titles AND message content
- **Pagination**: Cursor-based pagination for infinite scroll

### 7.2 Chat History API Routes (thin controllers → services)

#### GET `/api/history` — Paginated chat list with search

```typescript
// THIN CONTROLLER — all logic delegated to historyService
import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { historyService } from "@/services/history.service";
import { errorResponse } from "@/lib/errors";
import { rateLimiters, checkRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const rl = await checkRateLimit(rateLimiters.apiGeneral, session.user.id);
    if (!rl.success) return Response.json({ error: "Too many requests" }, { status: 429 });

    const params = Object.fromEntries(req.nextUrl.searchParams);
    const result = await historyService.list({ userId: session.user.id, ...params });

    if (!result.success) return errorResponse(result.error);
    return Response.json(result.data);
  } catch (error) {
    return errorResponse(error);
  }
}
```

#### History Service (`src/services/history.service.ts`)

```typescript
// SERVICE LAYER — owns validation, authorization, business logic
import { BaseService, Result } from "./base.service";
import { ChatRepository } from "@/repositories/chat.repository";
import { historyQuerySchema, bulkActionSchema } from "@/schemas/history.schema";
import { auditLog } from "@/lib/audit";

class HistoryService extends BaseService {

  async list(params: Record<string, any>): Promise<Result<PaginatedConversations>> {
    // 1. Validate
    const parsed = historyQuerySchema.safeParse(params);
    if (!parsed.success) return this.fail("Invalid query parameters");

    const query = parsed.data;

    // 2. Query via repository (ALWAYS scoped to userId)
    const { conversations, total } = await ChatRepository.findPaginated({
      userId: params.userId,
      page: query.page,
      limit: query.limit,
      search: query.search,
      status: query.status,
      sort: query.sort,
    });

    return this.ok({
      conversations: conversations.map((c) => ({
        id: c.id,
        title: c.title,
        status: c.status,
        pinned: c.pinned,
        messageCount: c._count.messages,
        lastMessage: c.messages[0]
          ? {
              preview: c.messages[0].content.substring(0, 150),
              role: c.messages[0].role,
              createdAt: c.messages[0].createdAt,
            }
          : null,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      })),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    });
  }

  async bulkAction(params: {
    userId: string;
    action: string;
    conversationIds: string[];
  }): Promise<Result<{ affected: number }>> {
    // 1. Validate
    const parsed = bulkActionSchema.safeParse(params);
    if (!parsed.success) return this.fail("Invalid request");

    // 2. Authorize — verify ALL conversations belong to this user
    const ownedIds = await ChatRepository.filterOwnedIds(params.userId, params.conversationIds);
    if (ownedIds.length === 0) return this.ok({ affected: 0 });

    // 3. Execute
    const statusMap = { delete: "DELETED", archive: "ARCHIVED", unarchive: "ACTIVE" } as const;
    await ChatRepository.updateManyStatus(ownedIds, statusMap[params.action as keyof typeof statusMap]);

    // 4. Audit
    await auditLog({
      userId: params.userId,
      action: params.action === "delete" ? "CONVERSATION_BULK_DELETED" : "CONVERSATION_CREATED",
      resource: `conversations:${ownedIds.length} items`,
      metadata: { action: params.action, count: ownedIds.length },
    });

    return this.ok({ affected: ownedIds.length });
  }

  async exportAll(userId: string): Promise<Result<object[]>> {
    const conversations = await ChatRepository.findAllWithMessages(userId);
    await auditLog({ userId, action: "DATA_EXPORT_REQUESTED" });
    return this.ok(conversations);
  }
}

export const historyService = new HistoryService();
```

#### Chat Repository (`src/repositories/chat.repository.ts`)

```typescript
// REPOSITORY LAYER — pure data access, no business logic
import { prisma } from "@/lib/prisma";

export class ChatRepository {

  static async findPaginated(params: {
    userId: string;
    page: number;
    limit: number;
    search?: string;
    status: string;
    sort: string;
  }) {
    const where: any = { userId: params.userId };

    if (params.status !== "ALL") {
      where.status = params.status;
    } else {
      where.status = { not: "DELETED" };
    }

    if (params.search) {
      where.OR = [
        { title: { contains: params.search, mode: "insensitive" } },
        { messages: { some: { content: { contains: params.search, mode: "insensitive" } } } },
      ];
    }

    const orderBy =
      params.sort === "oldest" ? { createdAt: "asc" as const }
      : params.sort === "title" ? { title: "asc" as const }
      : { updatedAt: "desc" as const };

    const [conversations, total] = await Promise.all([
      prisma.conversation.findMany({
        where,
        orderBy: [{ pinned: "desc" }, orderBy],
        skip: (params.page - 1) * params.limit,
        take: params.limit,
        include: {
          messages: { orderBy: { createdAt: "desc" }, take: 1, select: { content: true, role: true, createdAt: true } },
          _count: { select: { messages: true } },
        },
      }),
      prisma.conversation.count({ where }),
    ]);

    return { conversations, total };
  }

  static async filterOwnedIds(userId: string, ids: string[]): Promise<string[]> {
    const owned = await prisma.conversation.findMany({
      where: { id: { in: ids }, userId },
      select: { id: true },
    });
    return owned.map((c) => c.id);
  }

  static async updateManyStatus(ids: string[], status: string) {
    await prisma.conversation.updateMany({ where: { id: { in: ids } }, data: { status } });
  }

  static async findAllWithMessages(userId: string) {
    return prisma.conversation.findMany({
      where: { userId, status: { not: "DELETED" } },
      include: { messages: { orderBy: { createdAt: "asc" } } },
      orderBy: { createdAt: "desc" },
    });
  }

  static async findByIdAndUser(id: string, userId: string) {
    return prisma.conversation.findFirst({ where: { id, userId } });
  }
}
```

### 7.3 Chat Sidebar Component

```typescript
// src/components/chat/ChatSidebar.tsx
// Shows recent conversations with search, grouped by date

// Features:
// - Search bar at top (filters by title, debounced 300ms)
// - "New Chat" button (prominent, top)
// - Conversation list grouped: "Today", "Yesterday", "Previous 7 Days", "Older"
// - Each item shows: title (truncated), last message preview, timestamp
// - Right-click or "..." menu: Rename, Pin, Archive, Delete
// - Active chat highlighted
// - Pinned chats shown at top with pin icon
// - Infinite scroll for older conversations
// - Loading skeletons during fetch
```

### 7.4 Full History Page (`/history`)

```typescript
// src/app/(dashboard)/history/page.tsx
// Dedicated page for comprehensive chat history management

// Features:
// - Full-page search with filters (Active/Archived/All, sort by date/title)
// - Grid or list view toggle
// - Each card: title, message count, first/last message date, preview snippet
// - Multi-select checkboxes for bulk actions
// - Bulk actions bar: "Delete Selected", "Archive Selected", "Unarchive Selected"
// - Confirmation dialog before bulk delete
// - Pagination controls at bottom (page numbers or infinite scroll)
// - "Export All" button (downloads JSON of all chats — for GDPR-style data portability)
// - Empty states: "No conversations yet" / "No results match your search"
```

### 7.5 Auto-Titling Logic

```typescript
// After the first AI response in a conversation, auto-generate a title

export async function autoTitleConversation(
  conversationId: string,
  firstUserMessage: string,
  firstAssistantResponse: string
): Promise<void> {
  try {
    const titleResponse = await anthropic.messages.create({
      model: "claude-sonnet-4-20250514",
      max_tokens: 50,
      system: "Generate a short, descriptive title (3-7 words) for this conversation. Return ONLY the title, nothing else.",
      messages: [
        { role: "user", content: firstUserMessage },
        { role: "assistant", content: firstAssistantResponse.substring(0, 500) },
      ],
    });

    const title = (titleResponse.content[0] as any).text?.trim().substring(0, 200);
    if (title) {
      await prisma.conversation.update({
        where: { id: conversationId },
        data: { title },
      });
    }
  } catch {
    // Non-critical — silently fail, keep default title
  }
}
```

---

## 9. Composio Integration

### Infrastructure Client (`src/lib/composio.ts`)

```typescript
// INFRASTRUCTURE ONLY — no business logic. Just the SDK singleton.
import { Composio } from "@composio/core";

let composioInstance: Composio | null = null;

export function getComposio(): Composio {
  if (!composioInstance) {
    composioInstance = new Composio({
      apiKey: process.env.COMPOSIO_API_KEY!,
    });
  }
  return composioInstance;
}
```

### Connection Service (`src/services/connection.service.ts`)

```typescript
// SERVICE LAYER — business logic for managing Composio connections
import { BaseService, Result } from "./base.service";
import { getComposio } from "@/lib/composio";
import { ConnectionRepository } from "@/repositories/connection.repository";
import { ToolkitRepository } from "@/repositories/toolkit.repository";
import { auditLog } from "@/lib/audit";

class ConnectionService extends BaseService {

  async authorize(userId: string, toolkitSlug: string): Promise<Result<{ redirectUrl: string }>> {
    // 1. Verify admin has enabled this toolkit
    const config = await ToolkitRepository.findBySlug(toolkitSlug);
    if (!config?.enabled) return this.fail("This integration is not available", 403);

    // 2. Initiate Composio OAuth
    const composio = getComposio();
    const session = await composio.create(userId);
    const connectionRequest = await session.authorize(toolkitSlug);

    // 3. Upsert connection record as pending
    await ConnectionRepository.upsertPending(userId, toolkitSlug);

    await auditLog({ userId, action: "CONNECTION_AUTHORIZED", resource: `toolkit:${toolkitSlug}` });

    return this.ok({ redirectUrl: connectionRequest.redirectUrl });
  }

  async disconnect(userId: string, toolkitSlug: string): Promise<Result<void>> {
    await ConnectionRepository.revoke(userId, toolkitSlug);
    await auditLog({ userId, action: "CONNECTION_REVOKED", resource: `toolkit:${toolkitSlug}` });
    return this.ok(undefined);
  }

  async listForUser(userId: string): Promise<Result<ToolkitStatus[]>> {
    const composio = getComposio();
    const session = await composio.create(userId, { manageConnections: false });
    const toolkits = await session.toolkits();
    return this.ok(
      toolkits.items.map((tk) => ({
        slug: tk.slug,
        name: tk.name,
        isConnected: !!tk.connection?.connectedAccount?.id,
        connectedAccountId: tk.connection?.connectedAccount?.id ?? null,
      }))
    );
  }

  // Used by AiService to determine which toolkits are available for a user
  async getActiveToolkitSlugs(userId: string): Promise<string[]> {
    const [userConnections, enabledToolkits] = await Promise.all([
      ConnectionRepository.findActiveByUser(userId),
      ToolkitRepository.findAllEnabled(),
    ]);
    const enabledSlugs = new Set(enabledToolkits.map((t) => t.slug));
    return userConnections
      .map((c) => c.toolkitSlug)
      .filter((slug) => enabledSlugs.has(slug));
  }
}

export const connectionService = new ConnectionService();
```

---

## 10. AI Chat with Function Calling (`src/services/ai.service.ts`)

```typescript
// SERVICE LAYER — owns the AI completion + tool call loop logic
import Anthropic from "@anthropic-ai/sdk";
import { getComposio } from "@/lib/composio";
import { auditLog } from "@/lib/audit";

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY!,
});

const MAX_TOOL_ITERATIONS = 5; // Prevent infinite tool call loops

export async function createChatCompletion({
  messages,
  userId,
  enabledToolkitSlugs,
  onTextDelta,
  onToolCall,
  onToolResult,
}: {
  messages: Array<{ role: string; content: string }>;
  userId: string;
  enabledToolkitSlugs: string[];
  onTextDelta?: (text: string) => void;
  onToolCall?: (toolName: string, input: any) => void;
  onToolResult?: (toolName: string, result: any) => void;
}) {
  const composio = getComposio();

  // Get tools only for connected + admin-enabled toolkits
  const composioTools = enabledToolkitSlugs.length > 0
    ? await composio.tools.get(userId, { toolkits: enabledToolkitSlugs })
    : [];

  const anthropicTools = composioTools.map((tool: any) => ({
    name: tool.name,
    description: tool.description,
    input_schema: tool.inputSchema ?? tool.input_schema,
  }));

  const systemPrompt = `You are AssistFlow, a helpful AI assistant with access to the user's connected applications.

You can both have normal conversations AND take actions through connected apps.

When the user asks you to do something requiring an external service, use the available tools. Always confirm before destructive actions (delete, send, publish).

If a tool call fails due to authentication, tell the user to reconnect that app in their Connections page.

Connected toolkits: ${enabledToolkitSlugs.join(", ") || "None — suggest the user visits Connections to link apps."}

Be concise, helpful, and proactive.`;

  let allMessages = messages.map((m) => ({
    role: m.role as "user" | "assistant",
    content: m.content,
  }));

  let fullResponse = "";
  const toolCalls: any[] = [];
  const toolResults: any[] = [];
  let iterations = 0;

  // Tool call loop — Claude may need multiple tool calls
  while (iterations < MAX_TOOL_ITERATIONS) {
    iterations++;

    const response = await anthropic.messages.create({
      model: process.env.ANTHROPIC_MODEL || "claude-sonnet-4-20250514",
      max_tokens: 4096,
      system: systemPrompt,
      messages: allMessages,
      tools: anthropicTools.length > 0 ? anthropicTools : undefined,
    });

    // Process response blocks
    let hasToolUse = false;
    const toolResultsForThisIteration: any[] = [];

    for (const block of response.content) {
      if (block.type === "text") {
        fullResponse += block.text;
        onTextDelta?.(block.text);
      }

      if (block.type === "tool_use") {
        hasToolUse = true;
        onToolCall?.(block.name, block.input);
        toolCalls.push({ name: block.name, input: block.input, id: block.id });

        try {
          const result = await composio.tools.execute(block.name, {
            userId,
            arguments: block.input as Record<string, unknown>,
          });

          toolResults.push({ toolCallId: block.id, result });
          toolResultsForThisIteration.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: JSON.stringify(result),
          });
          onToolResult?.(block.name, result);

          await auditLog({
            userId,
            action: "TOOL_EXECUTED",
            resource: `tool:${block.name}`,
            metadata: { toolkitSlug: block.name.split("_")[0]?.toLowerCase() },
          });
        } catch (error: any) {
          const errorResult = { error: error.message || "Tool execution failed" };
          toolResults.push({ toolCallId: block.id, result: errorResult });
          toolResultsForThisIteration.push({
            type: "tool_result",
            tool_use_id: block.id,
            content: JSON.stringify(errorResult),
            is_error: true,
          });

          await auditLog({
            userId,
            action: "TOOL_EXECUTION_FAILED",
            resource: `tool:${block.name}`,
            metadata: { error: error.message },
          });
        }
      }
    }

    // If no tool calls, we're done
    if (!hasToolUse || response.stop_reason === "end_turn") {
      break;
    }

    // Feed tool results back for next iteration
    allMessages = [
      ...allMessages,
      { role: "assistant" as const, content: response.content as any },
      { role: "user" as const, content: toolResultsForThisIteration as any },
    ];
  }

  return { fullResponse, toolCalls, toolResults };
}
```

---

## 11. UI/UX Design Guidelines

### 10.1 Overall Design Language

- Use **Tailwind UI** components as the foundation (Application UI shell, stacked layouts, forms)
- Color scheme: **Neutral grays** with a single brand accent (indigo-600 or your choice)
- Dark mode support via Tailwind's `dark:` variants
- Responsive: mobile-first, sidebar collapses to bottom nav on mobile
- Smooth transitions on page changes and sidebar open/close

### 10.2 Chat Interface (`/chat/[id]`)

Model after Claude.ai / ChatGPT:

- **Left sidebar**: Conversation history with search, "New Chat" button at top, user menu at bottom. Grouped by date: Today, Yesterday, Previous 7 Days, This Month, Older. Pinned chats at top. Right-click context menu: Rename, Pin, Archive, Delete.
- **Main area**: Scrollable message feed, auto-scrolls on new messages
- **Message bubbles**: User messages right-aligned (indigo bg), assistant left-aligned (white/gray)
- **Tool call cards**: Inline between messages — collapsed shows icon + name + status; expandable for details
- **Input area**: Fixed bottom, auto-resize textarea, Cmd/Ctrl+Enter to send
- **Streaming**: Character-by-character with blinking cursor
- **Empty state**: Suggestions like "Send an email", "Check my GitHub issues"

### 10.3 Chat History Page (`/history`)

- Full-page dedicated history management (separate from sidebar)
- Search bar with debounced input + filter chips (Active, Archived)
- Sort: Newest, Oldest, Alphabetical
- List view with: checkbox, title, message count, last active, preview snippet
- Bulk action bar appears when items selected
- Pagination at bottom
- "Export My Data" button

### 10.4 Connections Page (`/connections`)

- Grid of available toolkits (only admin-enabled shown)
- Cards: icon, name, description, connection status badge
- Connected = green badge + "Disconnect" button
- Not connected = "Connect" button → OAuth popup
- Grouped by category

### 10.5 Admin Dashboard (`/admin/toolkits`)

- Searchable grid of ALL Composio toolkits
- Toggle switch per toolkit + category filters
- User count per toolkit
- Audit log tab for security events

### 10.6 Settings — Security Page (`/settings/security`)

- Change password form (requires current password)
- Active sessions list: device, IP, last active, "Terminate" button
- "Terminate all other sessions" button
- Account deletion (requires password confirmation, shows warning)

---

## 12. Key Implementation Rules

### Architecture (Service Objects)

1. **Route handlers are thin controllers** — max 10-15 lines. Authenticate → call service → return response.
2. **All business logic in services** — validation, authorization, execution, audit logging.
3. **All data access in repositories** — no Prisma imports in services or routes.
4. **Schemas are centralized** in `schemas/` — imported by services and optionally client components.
5. **Services return `Result<T>`** — routes map `success` to 200 and `error` to the appropriate HTTP status.
6. **Services can call other services** — for cross-domain operations (ChatService → AiService → ConnectionService).
7. **No circular dependencies** between services. If two services need each other, extract shared logic to a third.

### General

8. **Always use Server Components by default.** Only add `"use client"` when interactivity is needed.
9. **Use Server Actions** for mutations instead of API routes where possible.
10. **Validate all inputs** with Zod on both client and server. EVERY service method starts with schema validation.
11. **Handle errors gracefully** — toast notifications for failures, never expose raw errors.
12. **Loading states everywhere** — Suspense boundaries with skeleton loaders.

### Security (CASA / ASVS Critical)

13. **Never expose API keys to the client.** All Composio and Anthropic calls are server-side only.
14. **Verify ownership at the data layer** — every repository query includes `userId`.
15. **Admin routes** check `role === "ADMIN"` in BOTH middleware AND the admin service (defense in depth).
16. **Rate limit** every public endpoint and every expensive operation.
17. **Sanitize all output** — tool results, user names, conversation titles rendered with DOMPurify.
18. **Audit log all security events** — logins, failures, password changes, admin actions, data deletions.
19. **Generic error messages** — login failures say "Invalid email or password", never reveal specifics.
20. **No user enumeration** — registration and password reset always show the same success message.
21. **Password hashing with argon2id** — NOT bcrypt, NOT MD5, NOT SHA (OWASP recommendation).
22. **Session cookies**: HttpOnly, Secure, SameSite=Lax, server-side storage.
23. **Security headers on every response**: CSP, HSTS, X-Frame-Options DENY, no MIME sniffing.
24. **No sensitive data in URLs** — session tokens, API keys, passwords must never appear in query strings.
25. **No sensitive data in logs** — audit logger filters out passwords, tokens, secrets.
26. **Account lockout** after 5 failed login attempts, 15-minute cooldown.
27. **Force re-authentication** after password change (invalidate all other sessions).

### Composio-Specific

28. **Map user IDs**: Use `session.user.id` as Composio's `user_id`.
29. **Disable in-chat auth** (`manageConnections: false`) — all OAuth in your Connections UI.
30. **Only pass connected + enabled toolkits** to the AI.
31. **Handle Composio errors gracefully** — expired tokens, rate limits, permissions.
32. **Cache toolkit metadata** with ISR or in-memory TTL.

### Chat History

33. **Soft delete only** — `status: DELETED`, not actual row deletion.
34. **Scope every query to userId** — this is the primary authorization check for chat data.
35. **Auto-title after first exchange** using a cheap Claude call.
36. **Paginate all list endpoints** — never return unbounded results.
37. **Debounce search** — 300ms on the client before hitting the API.

### Git & Branching

38. **Foundation on `main`** — scaffolding, deps, schema, lib/, middleware, base services, schemas, repositories, docs/ structure. No feature logic.
39. **One feature per branch** — branch from `main`, submit as PR. Never push directly to `main`.
40. **Each PR is self-contained** — includes its services + repositories + schemas + routes + components + docs.
41. **Rebase before PR** — `git rebase main` to keep history clean.
42. **Squash merge into main** — one clean commit per feature.
43. **PR checklist** — every PR must confirm: inputs validated, auth checked, audit logged, no Prisma in routes, thin handlers, no leaked secrets, docs updated.
44. **Conventional commits** — `feat(scope):`, `fix(scope):`, `refactor(scope):`, `chore(scope):`.

### Documentation

45. **Docs ship with code** — if your PR adds a feature, update the relevant docs in the same PR. No exceptions.
46. **ADRs for every significant decision** — chose a library? Changed an architectural pattern? Write an ADR.
47. **Tech debt is tracked** — knowingly shipped something imperfect? Add a row to `docs/tech-debt/current.md`.
48. **API docs match reality** — if you change a route's input/output, update `docs/api/`.
49. **README links everything** — every doc file is reachable from the root README documentation table.
50. **Setup docs are testable** — a new developer should be able to follow `docs/setup/getting-started.md` on a clean machine and have the app running in 15 minutes.

---

## 13. CASA Tier 2 Compliance Checklist

Use this as a self-assessment before submitting for CASA review:

| ASVS Area | Requirement | Implementation |
|-----------|-------------|----------------|
| **V2 Auth** | Passwords >= 12 chars | `passwordSchema` with zod |
| **V2 Auth** | argon2id hashing | `auth-helpers.ts` |
| **V2 Auth** | Account lockout | `handleFailedLogin()` |
| **V2 Auth** | No user enumeration | Generic error messages everywhere |
| **V2 Auth** | Breached password check | HaveIBeenPwned API integration |
| **V3 Session** | Server-side sessions | NextAuth database strategy |
| **V3 Session** | HttpOnly, Secure, SameSite cookies | NextAuth cookie config |
| **V3 Session** | Session timeout (24h) | `maxAge: 86400` |
| **V3 Session** | New session on auth | NextAuth handles this |
| **V3 Session** | Session termination UI | `/settings/security` page |
| **V4 Access** | Server-side enforcement | `requireAuth()`, `requireConversationOwner()` |
| **V4 Access** | Deny by default | Middleware blocks all, allows explicitly |
| **V4 Access** | Resource ownership check | `userId` in every Prisma where clause |
| **V5 Input** | Server-side validation | Zod on every endpoint |
| **V5 Input** | Parameterized queries | Prisma ORM (automatic) |
| **V5 Input** | Output encoding / XSS | DOMPurify on all rendered content |
| **V7 Logging** | Auth event logging | `auditLog()` on every auth event |
| **V7 Logging** | No sensitive data in logs | Filtered in `auditLog()` |
| **V7 Logging** | Access failure logging | `ADMIN_ACCESS_DENIED` events |
| **V11 Business** | Rate limiting | Per-route rate limiters |
| **V14 Config** | Security headers | Middleware applies CSP, HSTS, etc. |
| **V14 Config** | No stack traces exposed | `errorResponse()` catches all |
| **V14 Config** | No server version headers | Stripped in middleware |

---

## 14. NPM Dependencies

```json
{
  "dependencies": {
    "next": "^15.0.0",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "@anthropic-ai/sdk": "latest",
    "@composio/core": "latest",
    "next-auth": "^5.0.0",
    "@auth/prisma-adapter": "latest",
    "@prisma/client": "latest",
    "prisma": "latest",
    "argon2": "latest",
    "zod": "^3.23.0",
    "zustand": "^5.0.0",
    "nuqs": "latest",
    "@upstash/ratelimit": "latest",
    "@upstash/redis": "latest",
    "isomorphic-dompurify": "latest",
    "pino": "latest",
    "sonner": "latest",
    "tailwind-merge": "latest",
    "clsx": "latest",
    "lucide-react": "latest",
    "date-fns": "latest",
    "react-markdown": "latest",
    "remark-gfm": "latest"
  },
  "devDependencies": {
    "typescript": "^5.5.0",
    "@types/react": "^19.0.0",
    "@types/node": "latest",
    "tailwindcss": "^4.0.0",
    "@tailwindcss/typography": "latest",
    "eslint": "latest",
    "eslint-config-next": "latest",
    "eslint-plugin-security": "latest"
  }
}
```

---

## 15. Git Branching Strategy & Development Workflow

### 14.1 Branch Model

```
main (protected)
│   ├── Foundation: scaffolding, deps, prisma schema, lib/, middleware, base services
│   │
│   ├── PR ← feature/auth
│   ├── PR ← feature/chat-ui
│   ├── PR ← feature/chat-history
│   ├── PR ← feature/ai-integration
│   ├── PR ← feature/connections
│   ├── PR ← feature/admin-dashboard
│   ├── PR ← feature/settings-security
│   └── PR ← feature/rate-limiting-hardening
```

**`main` branch** — the stable foundation. Contains:
- Next.js scaffolding, all dependencies installed, TypeScript configured
- Prisma schema + migrations + seed script
- All `lib/` infrastructure (prisma.ts, errors.ts, rate-limit.ts, audit.ts, sanitize.ts, csrf.ts, utils.ts)
- All `schemas/` (Zod validation schemas)
- All `repositories/` (data access layer)
- Base service class (`services/base.service.ts`)
- `middleware.ts` (security headers, auth guards, rate limiting)
- NextAuth configuration (`lib/auth.ts`)
- Basic `app/layout.tsx` and providers
- Empty placeholder pages for all routes
- `.env.example` with all required variables
- **No feature logic** — just the foundation that everything builds on

**Feature branches** — one per feature, each submitted as a PR into `main`:

| Branch | What it delivers | Depends on |
|--------|-----------------|------------|
| `feature/auth` | Login, register, forgot/reset password pages + `auth.service.ts` + `user.repository.ts` | `main` |
| `feature/chat-ui` | Chat interface, sidebar, message bubbles, streaming, input + `chat.service.ts` + `chat.repository.ts` + `message.repository.ts` | `main` |
| `feature/chat-history` | History page, search, bulk actions, pinning + `history.service.ts` + history components | `main` |
| `feature/ai-integration` | Anthropic integration, tool call loop + `ai.service.ts` + `connection.service.ts` | `main` |
| `feature/connections` | Connections page, Composio OAuth flow, connect/disconnect UI + `connection.service.ts` | `main` |
| `feature/admin-dashboard` | Admin toolkits page, users page, audit log viewer + `admin.service.ts` + `toolkit.service.ts` | `main` |
| `feature/settings-security` | Password change, active sessions, data export, account deletion + `user.service.ts` updates | `main` |
| `feature/rate-limiting-hardening` | Rate limiting wired to all routes, CSP tightening, security scan fixes | `main` |

### 14.2 Branch Rules

```
MAIN BRANCH RULES:
- Protected: no direct pushes, all changes via PR
- Every PR requires: passing lint, passing type-check, passing build
- Squash merge preferred (clean history)
- main must always be deployable

FEATURE BRANCH RULES:
- Branch from latest main: git checkout -b feature/xxx main
- Rebase onto main before PR: git rebase main
- Small, focused PRs — one feature per branch
- Each PR includes: services + repositories + schemas + routes + components + tests for that feature
- PR description must list: what it adds, what services it introduces, what routes it affects
```

### 14.3 Commit Convention

```
feat(auth): implement login with argon2 and account lockout
feat(chat): add streaming chat with SSE and tool call cards
feat(history): add paginated search and bulk actions
feat(admin): add toolkit enable/disable with audit logging
fix(security): sanitize tool results before rendering
refactor(chat): extract message formatting to ChatService
chore(deps): update @composio/core to latest
```

### 14.4 PR Template

```markdown
## What does this PR do?

<!-- Brief description -->

## Services introduced/modified

- `ChatService.sendMessage()` — handles message send + AI streaming
- `ChatRepository.findPaginated()` — paginated conversation query

## Routes affected

- `POST /api/chat/[id]/messages` — new
- `GET /api/history` — new

## Checklist

- [ ] All inputs validated with Zod schema
- [ ] Authorization check in every service method
- [ ] Audit logging for security-relevant actions
- [ ] No Prisma calls outside repositories
- [ ] Route handlers are thin (< 15 lines)
- [ ] No API keys or secrets exposed to client
- [ ] Error responses use `errorResponse()` (no stack traces)
- [ ] Rate limiting applied to new endpoints
- [ ] **Docs updated**: API docs, architecture docs, or ADRs as needed
- [ ] **Tech debt tracked**: any known shortcuts added to `docs/tech-debt/current.md`
- [ ] **README links**: any new doc files are linked from README.md
```

---

## 16. Getting Started — Foundation on `main`

This is the exact order of operations for setting up the `main` branch foundation. **Everything below happens on `main` before any feature branches are created.**

### Phase 1: Scaffold + Dependencies

```bash
# 1. Create project
npx create-next-app@latest assistflow --typescript --tailwind --app --src-dir --eslint
cd assistflow

# 2. Initialize git (already done by create-next-app)
git branch -M main

# 3. Install all dependencies
npm install next-auth@5 @auth/prisma-adapter @prisma/client \
  @anthropic-ai/sdk @composio/core \
  argon2 zod zustand nuqs \
  @upstash/ratelimit @upstash/redis \
  isomorphic-dompurify pino sonner \
  tailwind-merge clsx lucide-react date-fns \
  react-markdown remark-gfm

npm install -D prisma @types/react @types/node \
  @tailwindcss/typography eslint-plugin-security

# 4. Set up .env.example and .env.local
# 5. Configure tsconfig.json strict mode + path aliases
```

### Phase 2: Database Schema + Migrations

```bash
npx prisma init
# Copy the full Prisma schema from Section 4
npx prisma migrate dev --name init
# Create seed.ts — admin user + default ToolkitConfig entries
npx prisma db seed
```

### Phase 3: Infrastructure Layer (`lib/`)

Create these files on `main` — they contain ZERO business logic, only SDK clients and utilities:

```
src/lib/prisma.ts          → Prisma client singleton
src/lib/auth.ts            → NextAuth config (providers, callbacks, events)
src/lib/anthropic.ts       → Anthropic SDK client singleton
src/lib/composio.ts        → Composio SDK client singleton
src/lib/rate-limit.ts      → Rate limiter instances (login, register, chat, api, oauth)
src/lib/audit.ts           → Low-level auditLog() write function
src/lib/sanitize.ts        → DOMPurify wrappers
src/lib/csrf.ts            → CSRF token helpers
src/lib/errors.ts          → AppError, AuthError, errorResponse()
src/lib/utils.ts           → cn(), formatDate(), etc.
```

### Phase 4: Schemas, Repositories, Base Service

```
src/schemas/auth.schema.ts
src/schemas/chat.schema.ts
src/schemas/history.schema.ts
src/schemas/connection.schema.ts
src/schemas/admin.schema.ts

src/repositories/base.repository.ts
src/repositories/user.repository.ts
src/repositories/chat.repository.ts
src/repositories/message.repository.ts
src/repositories/connection.repository.ts
src/repositories/toolkit.repository.ts
src/repositories/session.repository.ts
src/repositories/audit.repository.ts

src/services/base.service.ts       → Result<T> type, ok(), fail()
```

### Phase 5: Middleware + Security Headers

```
src/middleware.ts   → Security headers, auth guards, rate limiting shell
```

### Phase 6: Layout Shell + Placeholder Pages

```
src/app/layout.tsx                          → Providers wrapper
src/app/(auth)/layout.tsx                   → Centered card layout
src/app/(auth)/login/page.tsx               → "Login page coming soon"
src/app/(auth)/register/page.tsx            → placeholder
src/app/(dashboard)/layout.tsx              → Sidebar + topbar shell
src/app/(dashboard)/chat/page.tsx           → placeholder
src/app/(dashboard)/history/page.tsx        → placeholder
src/app/(dashboard)/connections/page.tsx    → placeholder
src/app/(dashboard)/settings/page.tsx       → placeholder
src/app/admin/layout.tsx                    → Admin shell
src/app/admin/page.tsx                      → placeholder
```

### Phase 7: Documentation Foundation

Create the entire `docs/` folder structure on `main`:

```
docs/setup/getting-started.md       → Full new-dev onboarding guide
docs/setup/environment-vars.md      → Every env var explained
docs/setup/database-setup.md        → PostgreSQL install, migrate, seed
docs/setup/external-services.md     → Composio, Anthropic, Google OAuth setup
docs/setup/troubleshooting.md       → Common issues + fixes (start empty, grow over time)

docs/architecture/overview.md       → High-level diagram + layer descriptions
docs/architecture/service-objects.md → Service pattern rules (copy from Section 3)
docs/architecture/repository-pattern.md
docs/architecture/data-model.md     → ER diagram + schema decisions

docs/adr/000-template.md           → ADR template
docs/adr/001-nextjs-app-router.md
docs/adr/002-service-objects-pattern.md
docs/adr/003-argon2-over-bcrypt.md
docs/adr/004-sse-over-websockets.md
docs/adr/005-soft-delete-conversations.md
docs/adr/006-composio-manual-auth.md
docs/adr/007-database-sessions-over-jwt.md
docs/adr/008-zod-shared-schemas.md

docs/security/casa-compliance.md    → CASA checklist (copy from Section 13)
docs/security/threat-model.md       → STRIDE model placeholder
docs/security/auth-security.md
docs/security/api-security.md

docs/tech-debt/current.md           → Empty table, ready for entries
docs/tech-debt/resolved.md          → Empty

docs/api/overview.md                → API conventions
docs/api/auth-endpoints.md          → Placeholder (populated by feature/auth PR)
docs/api/chat-endpoints.md          → Placeholder
docs/api/connection-endpoints.md    → Placeholder
docs/api/admin-endpoints.md         → Placeholder

docs/runbooks/deploy.md             → Deployment steps
docs/runbooks/rollback.md
docs/runbooks/incident-response.md
docs/runbooks/data-migration.md

README.md                           → Root readme with links to all docs
```

### Phase 8: Commit + Push Foundation

```bash
git add -A
git commit -m "chore: foundation — scaffold, deps, schema, lib, middleware, base architecture"
git push origin main

# Protect main branch in GitHub/GitLab settings:
# - Require PR reviews
# - Require status checks (lint, typecheck, build)
# - No direct pushes
```

---

## 17. Feature Branch Build Order

After `main` is set up, create feature branches in this recommended order (each as a separate PR):

### PR #1: `feature/auth`
```bash
git checkout -b feature/auth main
```
**Delivers:**
- `services/auth.service.ts` — register, login, password reset, lockout logic
- `repositories/user.repository.ts` — user CRUD, find by email
- Login page with credentials + Google OAuth button
- Register page with password strength indicator
- Forgot password + reset password pages
- Session management in NextAuth
- Audit logging for all auth events

**Docs updated in this PR:**
- `docs/architecture/auth-flow.md` — complete auth flow diagrams (login, register, OAuth, password reset)
- `docs/api/auth-endpoints.md` — full endpoint docs for `/api/auth/*`
- `docs/security/auth-security.md` — password policy, lockout, enumeration prevention details
- `docs/adr/009-*.md` — any new ADRs for auth decisions (e.g., if password rules change)
- `docs/tech-debt/current.md` — add any known debt (e.g., "no email verification yet")

### PR #2: `feature/chat-ui`
```bash
git checkout -b feature/chat-ui main
```
**Delivers:**
- `services/chat.service.ts` — create conversation, send message, rename, pin, delete
- `repositories/chat.repository.ts` + `repositories/message.repository.ts`
- Chat sidebar with conversation list
- Chat window with message bubbles
- Chat input with auto-resize + Cmd+Enter
- Streaming text renderer
- Tool call cards (UI only — AI wired in later)
- API routes: `/api/chat/*`

**Docs updated in this PR:**
- `docs/architecture/chat-streaming.md` — SSE streaming architecture, message flow
- `docs/api/chat-endpoints.md` — full endpoint docs for `/api/chat/*`
- `docs/tech-debt/current.md` — add any known debt

### PR #3: `feature/chat-history`
```bash
git checkout -b feature/chat-history main
```
**Delivers:**
- `services/history.service.ts` — search, paginate, bulk actions, export
- `/history` page with search, filters, pagination
- Bulk select + delete/archive actions
- Chat sidebar date grouping (Today, Yesterday, etc.)
- Pinning conversations
- Data export (JSON download)

**Docs updated in this PR:**
- `docs/api/chat-endpoints.md` — add `/api/history/*` endpoints
- `docs/tech-debt/current.md` — add any known debt (e.g., "no full-text search index yet")

### PR #4: `feature/ai-integration`
```bash
git checkout -b feature/ai-integration main
```
**Delivers:**
- `services/ai.service.ts` — Anthropic completion, streaming, tool call loop (max 5 iterations)
- `services/connection.service.ts` — get user's connected toolkits for AI context
- SSE streaming endpoint wired to Anthropic
- Tool execution via Composio SDK
- Auto-titling after first exchange
- Dynamic system prompt with user's connected apps

**Docs updated in this PR:**
- `docs/architecture/chat-streaming.md` — update with AI tool call loop diagram
- `docs/architecture/composio-integration.md` — complete Composio session/tool execution flow
- `docs/adr/` — any new ADRs (e.g., tool call iteration cap, model selection)
- `docs/tech-debt/current.md` — add any known debt

### PR #5: `feature/connections`
```bash
git checkout -b feature/connections main
```
**Delivers:**
- `services/connection.service.ts` — Composio OAuth flow, connect, disconnect, status
- `/connections` page with toolkit grid
- OAuth popup flow (redirect → callback → status update)
- Connection status badges
- Category grouping
- Disconnect with confirmation

**Docs updated in this PR:**
- `docs/architecture/composio-integration.md` — update with OAuth popup flow details
- `docs/api/connection-endpoints.md` — full endpoint docs for `/api/connections/*`
- `docs/setup/external-services.md` — update with Composio OAuth redirect URL config
- `docs/tech-debt/current.md` — add any known debt

### PR #6: `feature/admin-dashboard`
```bash
git checkout -b feature/admin-dashboard main
```
**Delivers:**
- `services/admin.service.ts` — user management, audit log queries
- `services/toolkit.service.ts` — enable/disable toolkits, list all
- `/admin/toolkits` page with toggle switches
- `/admin/users` page with user list
- `/admin/audit-log` page with filterable event log
- Admin authorization checks (RBAC)

**Docs updated in this PR:**
- `docs/api/admin-endpoints.md` — full endpoint docs for `/api/admin/*`
- `docs/tech-debt/current.md` — add any known debt

### PR #7: `feature/settings-security`
```bash
git checkout -b feature/settings-security main
```
**Delivers:**
- `services/user.service.ts` updates — password change, session management
- `/settings/security` — change password (requires current), active sessions list, terminate sessions
- `/settings/data` — export all data, delete account with confirmation
- Force re-auth after password change
- Session termination audit logging

**Docs updated in this PR:**
- `docs/security/auth-security.md` — update with session termination + password change flow
- `docs/api/auth-endpoints.md` — update with settings/security endpoints
- `docs/tech-debt/current.md` — add any known debt

### PR #8: `feature/rate-limiting-hardening`
```bash
git checkout -b feature/rate-limiting-hardening main
```
**Delivers:**
- Rate limiting wired to ALL routes (not just shell)
- CSP header tightened (remove `unsafe-eval` if possible)
- HaveIBeenPwned breached password check
- ZAP proxy scan + fix any findings
- Final security review pass

**Docs updated in this PR:**
- `docs/security/casa-compliance.md` — final checklist update with scan results
- `docs/security/api-security.md` — rate limit table, CSP final config
- `docs/tech-debt/current.md` — close resolved items, move to `resolved.md`
- `docs/tech-debt/resolved.md` — document what was fixed

---

## 18. Commands Quick Reference

```bash
# Development
npm run dev
npx prisma studio                    # Database GUI
npx prisma migrate dev --name xxx    # Run migrations
npx prisma db seed                   # Seed database

# Git workflow
git checkout -b feature/xxx main     # New feature branch
git rebase main                      # Rebase before PR
git push origin feature/xxx          # Push for PR

# Quality checks (run before every PR)
npx tsc --noEmit                     # Type check
npx eslint src/ --ext .ts,.tsx       # Lint (includes security plugin)
npm run build                        # Verify production build

# Security scanning (CASA Tier 2)
docker run -t zaproxy/zap-weekly zap-full-scan.py -t http://localhost:3000

# Composio CLI (debugging)
npx composio login
npx composio generate
```
