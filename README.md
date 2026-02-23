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

```bash
git clone <repo-url>
cd assistflow
npm install
```

### 2. Configure environment

```bash
cp .env.example .env.local
# Fill in all values -- see docs/setup/environment-vars.md for details
```

### 3. Set up database

```bash
npx prisma migrate dev
npx prisma db seed     # Creates admin user + default toolkits
```

> **Default admin credentials (local dev only):**
> Email: `admin@assistflow.local` / Password: `ChangeMe123456`
> WARNING: Change immediately after first login.

### 4. Run

```bash
npm run dev            # http://localhost:3000
```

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
| **Data Model** | [docs/architecture/data-model.md](docs/architecture/data-model.md) |
| | |
| **Architecture Decisions** | [docs/adr/](docs/adr/) |
| **Security & CASA Compliance** | [docs/security/casa-compliance.md](docs/security/casa-compliance.md) |
| **Threat Model** | [docs/security/threat-model.md](docs/security/threat-model.md) |
| **Auth Security** | [docs/security/auth-security.md](docs/security/auth-security.md) |
| **API Security** | [docs/security/api-security.md](docs/security/api-security.md) |
| | |
| **API Reference** | [docs/api/overview.md](docs/api/overview.md) |
| **Tech Debt Tracker** | [docs/tech-debt/current.md](docs/tech-debt/current.md) |
| **Runbooks** | [docs/runbooks/](docs/runbooks/) |

## Architecture

```
Presentation (app/, components/)  -->  thin controllers, React UI
Service Layer (services/)         -->  all business logic
Repository Layer (repositories/)  -->  data access (Prisma)
Infrastructure (lib/)             -->  SDK clients, configs, utilities
```

> See [docs/architecture/service-objects.md](docs/architecture/service-objects.md) for full rules.

Route handlers are thin controllers (10-15 lines max). All business logic, validation, authorization, and audit logging lives in service objects. Repositories handle data access with every user-data query scoped to `userId`.

## Git Workflow

- `main` = stable foundation (protected, PRs only)
- Features: `git checkout -b feature/xxx main` --> PR --> squash merge
- Commits: `feat(scope):`, `fix(scope):`, `refactor(scope):`
- Docs ship with code: if your PR adds a feature, update relevant docs in the same PR

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Framework** | Next.js 15 (App Router, Server Components, Server Actions) |
| **Language** | TypeScript (strict mode) |
| **Frontend** | React 19, Tailwind CSS v4, Tailwind UI components |
| **Authentication** | NextAuth.js v5 (Auth.js) -- credentials + Google OAuth |
| **Database** | PostgreSQL (via Prisma ORM) |
| **AI Provider** | Anthropic Claude API (`@anthropic-ai/sdk`) with streaming |
| **Tool Integration** | Composio TypeScript SDK (`@composio/core`) |
| **State Management** | React Server Components + `nuqs` for URL state, `zustand` for client state |
| **Real-time** | Server-Sent Events (SSE) for streaming AI responses |
| **Password Hashing** | `argon2` (PHC winner, OWASP recommended) |
| **Rate Limiting** | `@upstash/ratelimit` + Redis (in-memory fallback for dev) |
| **Input Validation** | `zod` on every boundary (client, server, API) |
| **Security Target** | CASA Tier 2 / OWASP ASVS Level 2 |
| **Deployment** | Vercel (or Docker for self-hosting) |
