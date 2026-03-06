# Getting Started -- New Developer Guide

Welcome to AssistFlow! This guide gets you from zero to running in approximately 15 minutes.

## Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | >= 20.x | [nodejs.org](https://nodejs.org) or `nvm install 20` |
| npm | >= 10.x | Comes with Node.js |
| PostgreSQL | >= 15 | `brew install postgresql@15` (macOS) / [postgresql.org](https://postgresql.org) |
| Git | >= 2.x | [git-scm.com](https://git-scm.com) |

You will also need accounts for:

- **Composio** -- [composio.dev](https://composio.dev) (for third-party app integrations)
- **Anthropic** -- [console.anthropic.com](https://console.anthropic.com) (for Claude AI)
- **Google Cloud Console** (optional) -- for Google OAuth login

## Step-by-step

### 1. Clone the repo

```bash
git clone <repo-url>
cd assistflow
```

### 2. Install dependencies

```bash
npm install
```

This installs all packages including the `argon2` native addon. If you see compilation errors, check [troubleshooting.md](troubleshooting.md).

### 3. Set up environment variables

```bash
cp .env.example .env.local
```

Open `.env.local` and fill in each value. See [environment-vars.md](environment-vars.md) for a detailed explanation of every variable.

At minimum, you need:

| Variable | What to put |
|----------|-------------|
| `DATABASE_URL` | `postgresql://your_user:your_pass@localhost:5432/assistflow` |
| `NEXTAUTH_URL` | `http://localhost:3000` |
| `NEXTAUTH_SECRET` | Generate with `openssl rand -base64 64` |
| `ANTHROPIC_API_KEY` | Your Claude API key |
| `COMPOSIO_API_KEY` | Your Composio API key |

### 4. Set up the database

See [database-setup.md](database-setup.md) for full PostgreSQL installation options (macOS, Ubuntu, Docker).

```bash
# Create the database (if not using Docker)
createdb assistflow

# Run migrations to create all tables
npx prisma migrate dev

# Seed with admin user + default toolkit configs
npx prisma db seed
```

### 5. Set up external services

See [external-services.md](external-services.md) for detailed guides on:

- Getting a Composio API key
- Getting an Anthropic API key
- Setting up Google OAuth credentials (optional)

### 6. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### 7. Log in with seeded credentials

> **Default admin credentials (local dev only):**
> Email: `admin@assistflow.local` / Password: `ChangeMe123456`
> WARNING: Change this password immediately after first login.

### 8. Verify everything works

- [ ] Can log in with admin credentials at `/login`
- [ ] Can create a new chat at `/chat`
- [ ] Can send a message and get an AI response
- [ ] Admin dashboard loads at `/admin`
- [ ] Prisma Studio works: `npx prisma studio` (opens at `localhost:5555`)
- [ ] Connections page loads at `/connections`
- [ ] Workflows page loads at `/workflows`
- [ ] Settings page loads at `/settings`
- [ ] Billing page loads at `/settings/billing`

## Project structure overview

```
assistflow/
  src/
    app/         -- Presentation layer (routes, pages, API handlers)
    services/    -- Service layer (all business logic, 11 services)
    repositories/-- Repository layer (data access via Prisma, 12 repositories)
    lib/         -- Infrastructure (SDK clients, configs, utilities)
    schemas/     -- Shared Zod validation schemas (7 schema files)
    components/  -- React UI components (chat, auth, layout, billing, ui)
    hooks/       -- Client-side React hooks (useChat, useConnections, useWorkflows)
    types/       -- TypeScript type definitions
  prisma/        -- Database schema (14 models) and migrations
  docs/          -- Project documentation
  public/        -- Static assets
```

See [docs/architecture/overview.md](../architecture/overview.md) for the full architecture guide.

## Common issues

See [troubleshooting.md](troubleshooting.md) for solutions to frequent setup problems.

## Next steps

- Read the [Architecture Overview](../architecture/overview.md) to understand how the codebase is organized
- Read the [Service Objects Pattern](../architecture/service-objects.md) to understand where business logic goes
- Browse the [Architecture Decision Records](../adr/) to understand why key decisions were made
- Review the [Security documentation](../security/casa-compliance.md) for CASA/ASVS compliance requirements
