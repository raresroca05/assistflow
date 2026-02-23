# Deployment Runbook

## Vercel Deployment (Recommended)

### Initial Setup

1. Connect your GitHub repository to Vercel at [vercel.com/new](https://vercel.com/new)
2. Select the `assistflow` repository
3. Configure the project:
   - Framework Preset: **Next.js**
   - Root Directory: `.` (default)
   - Build Command: `npm run build` (default)
   - Output Directory: `.next` (default)

### Environment Variables

Set the following environment variables in the Vercel dashboard under **Settings > Environment Variables**:

| Variable | Required | Notes |
|----------|----------|-------|
| `DATABASE_URL` | Yes | Production PostgreSQL connection string |
| `NEXTAUTH_URL` | Yes | Your production URL (e.g., `https://assistflow.example.com`) |
| `NEXTAUTH_SECRET` | Yes | Generate with `openssl rand -base64 64` |
| `ANTHROPIC_API_KEY` | Yes | Production Anthropic API key |
| `COMPOSIO_API_KEY` | Yes | Production Composio API key |
| `GOOGLE_CLIENT_ID` | Optional | Google OAuth client ID (production redirect URIs) |
| `GOOGLE_CLIENT_SECRET` | Optional | Google OAuth client secret |
| `UPSTASH_REDIS_REST_URL` | Recommended | Upstash Redis for rate limiting |
| `UPSTASH_REDIS_REST_TOKEN` | Recommended | Upstash Redis auth token |
| `ALLOWED_ORIGINS` | Yes | Production domain(s), comma-separated |

### Deploy

Vercel automatically deploys on push to `main`:

1. Push your changes to the `main` branch
2. Vercel detects the push, runs `npm run build`, and deploys
3. Verify the deployment at the Vercel dashboard
4. Test the production URL

### Manual Deploy (CLI)

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy to preview
vercel

# Deploy to production
vercel --prod
```

### Post-Deploy Checklist

- [ ] Application loads at the production URL
- [ ] Login works (email/password and Google OAuth)
- [ ] Chat functionality works (message sends, AI responds)
- [ ] Admin dashboard loads for admin users
- [ ] Rate limiting is active (check Redis connection)
- [ ] Security headers are present (check with browser dev tools or `curl -I`)
- [ ] CSP header does NOT contain `unsafe-eval` in production

## Docker Deployment (Self-Hosting)

### Build the Docker Image

Create a `Dockerfile` in the project root:

```dockerfile
FROM node:20-alpine AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --only=production

# Build the application
FROM base AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx prisma generate
RUN npm run build

# Production image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=deps /app/node_modules ./node_modules
COPY --from=builder /app/prisma ./prisma

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
```

### Build and Run

```bash
# Build the image
docker build -t assistflow:latest .

# Run the container
docker run -d \
  --name assistflow \
  -p 3000:3000 \
  -e DATABASE_URL="postgresql://user:pass@host:5432/assistflow" \
  -e NEXTAUTH_URL="https://your-domain.com" \
  -e NEXTAUTH_SECRET="your-secret" \
  -e ANTHROPIC_API_KEY="sk-ant-..." \
  -e COMPOSIO_API_KEY="your-key" \
  assistflow:latest
```

### Run Migrations in Docker

```bash
# Run migrations against the production database
docker exec assistflow npx prisma migrate deploy

# Seed data (only for initial setup)
docker exec assistflow npx prisma db seed
```

### Docker Compose (with PostgreSQL)

```yaml
version: '3.8'
services:
  db:
    image: postgres:15
    environment:
      POSTGRES_USER: assistflow
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: assistflow
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://assistflow:${DB_PASSWORD}@db:5432/assistflow
      NEXTAUTH_URL: ${NEXTAUTH_URL}
      NEXTAUTH_SECRET: ${NEXTAUTH_SECRET}
      ANTHROPIC_API_KEY: ${ANTHROPIC_API_KEY}
      COMPOSIO_API_KEY: ${COMPOSIO_API_KEY}
    depends_on:
      - db

volumes:
  pgdata:
```

```bash
docker compose up -d
docker compose exec app npx prisma migrate deploy
```

## Database Migration During Deployment

See [data-migration.md](data-migration.md) for detailed production migration steps.

Key rules:

- Always run `prisma migrate deploy` (not `prisma migrate dev`) in production
- Back up the database before running migrations
- Verify the migration succeeded before directing traffic to the new deployment

## Related Documentation

- [Rollback Runbook](rollback.md)
- [Data Migration Runbook](data-migration.md)
- [Environment Variables](../setup/environment-vars.md)
