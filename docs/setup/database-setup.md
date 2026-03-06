# Database Setup

AssistFlow uses PostgreSQL (>= 15) as its primary database, accessed through Prisma ORM.

## Install PostgreSQL

### macOS (Homebrew)

```bash
brew install postgresql@15
brew services start postgresql@15
```

Verify it is running:

```bash
psql -l
```

### Ubuntu / Debian

```bash
sudo apt update
sudo apt install postgresql postgresql-contrib
sudo systemctl start postgresql
sudo systemctl enable postgresql
```

### Docker (alternative)

If you prefer not to install PostgreSQL locally:

```bash
docker run -d --name assistflow-db \
  -e POSTGRES_USER=assistflow \
  -e POSTGRES_PASSWORD=localdev \
  -e POSTGRES_DB=assistflow \
  -p 5432:5432 \
  postgres:15
```

Your `DATABASE_URL` would be:

```
postgresql://assistflow:localdev@localhost:5432/assistflow
```

## Create the database

If not using the Docker approach (which creates the database automatically):

```bash
createdb assistflow
```

Or using `psql` directly:

```bash
psql -c "CREATE DATABASE assistflow;"
```

Update your `.env.local` with the connection string:

```env
DATABASE_URL="postgresql://your_user:your_password@localhost:5432/assistflow"
```

## Run migrations

Migrations create all the tables defined in `prisma/schema.prisma`:

```bash
npx prisma migrate dev
```

This command:

1. Reads the schema from `prisma/schema.prisma`
2. Compares it against the current database state
3. Generates and applies any new migration files
4. Regenerates the Prisma client

## Seed data

The seed script creates initial data needed for development:

```bash
npx prisma db seed
```

This creates:

- **Admin user**: `admin@assistflow.local` / `ChangeMe123456` (change immediately)
- **Default toolkit configs**: gmail, github, notion, slack, google-drive, linkedin, google-calendar, trello, jira, asana (all disabled by default -- admin enables them via the admin dashboard)

## Useful Prisma commands

| Command | Description |
|---------|-------------|
| `npx prisma studio` | Opens a visual database browser at `localhost:5555` |
| `npx prisma migrate dev` | Apply pending migrations in development |
| `npx prisma migrate dev --name describe_change` | Create a new migration from schema changes |
| `npx prisma migrate reset` | Drop all data, re-run all migrations + seed (WARNING: destructive) |
| `npx prisma db push` | Push schema changes without creating a migration file (dev only) |
| `npx prisma generate` | Regenerate the Prisma client after schema changes |
| `npx prisma migrate status` | Check which migrations have been applied |
| `npx prisma db pull` | Introspect an existing database and update schema |

## Migrations workflow

When you change `prisma/schema.prisma`:

```bash
# 1. Make your schema changes in prisma/schema.prisma

# 2. Generate a migration
npx prisma migrate dev --name describe_your_change

# 3. Review the generated SQL in prisma/migrations/

# 4. Commit the migration file along with your code changes
git add prisma/migrations/ prisma/schema.prisma
```

The migration file in `prisma/migrations/` must be committed to version control. This ensures all developers and environments apply the same migrations in the same order.

## Resetting the database

If your local database gets into a bad state:

```bash
npx prisma migrate reset
```

This drops all tables, re-runs all migrations from scratch, and re-runs the seed script. All data is lost.

## Production migrations

For production migration steps, see [docs/runbooks/data-migration.md](../runbooks/data-migration.md).

Never run `prisma migrate dev` or `prisma migrate reset` in production. Use `prisma migrate deploy` instead.

## Database schema overview

The schema defines 14 models:

| Model | Purpose |
|-------|---------|
| `User` | User accounts with roles, lockout tracking, login history |
| `Account` | OAuth provider accounts (Google, etc.) linked to users |
| `UserSession` | Database-backed sessions for session listing and termination |
| `VerificationToken` | Email verification tokens |
| `PasswordResetToken` | Password reset tokens (separate from verification) |
| `Conversation` | Chat conversations with soft-delete status |
| `Message` | Individual messages within conversations |
| `UserConnection` | User-to-toolkit OAuth connections via Composio |
| `ToolkitConfig` | Admin-managed toolkit availability settings |
| `AuditLog` | Append-only security audit trail |
| `Workflow` | Scheduled AI workflows with recurring execution |
| `WorkflowExecution` | Execution history for each workflow run |
| `Subscription` | Stripe subscription state synced via webhooks |
| `TokenUsage` | Monthly token consumption tracking by source (chat/workflow) |

See [docs/architecture/data-model.md](../architecture/data-model.md) for the full ER diagram and schema design decisions.
