# Environment Variables

Every environment variable used by AssistFlow, explained.

## Required

These variables must be set for the application to start.

| Variable | Description | How to get it |
|----------|-------------|---------------|
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:pass@localhost:5432/assistflow` |
| `NEXTAUTH_URL` | Application base URL | `http://localhost:3000` for local dev |
| `NEXTAUTH_SECRET` | Session encryption key (minimum 256 bits entropy) | `openssl rand -base64 64` |
| `ANTHROPIC_API_KEY` | Anthropic Claude API key | [console.anthropic.com](https://console.anthropic.com) |
| `COMPOSIO_API_KEY` | Composio platform API key | [platform.composio.dev](https://platform.composio.dev) |
| `STRIPE_SECRET_KEY` | Stripe secret API key | [dashboard.stripe.com/apikeys](https://dashboard.stripe.com/apikeys) |

## Optional

These variables have sensible defaults or enable optional features.

| Variable | Description | Default |
|----------|-------------|---------|
| `ANTHROPIC_MODEL` | Claude model identifier to use | `claude-sonnet-4-20250514` |
| `GOOGLE_CLIENT_ID` | Google OAuth 2.0 client ID | -- (disables Google login) |
| `GOOGLE_CLIENT_SECRET` | Google OAuth 2.0 client secret | -- |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST URL for production rate limiting | -- (falls back to in-memory) |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST auth token | -- |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret | Stripe Dashboard > Webhooks |
| `STRIPE_BASIC_PRICE_ID` | Stripe Price ID for the Basic plan | Stripe Dashboard > Products |
| `STRIPE_PRO_PRICE_ID` | Stripe Price ID for the Pro plan | Stripe Dashboard > Products |
| `CRON_SECRET` | Bearer token for workflow cron endpoint authentication | Generate with `openssl rand -hex 32` |
| `ALLOWED_ORIGINS` | CORS allowed origins (comma-separated) | `http://localhost:3000` |
| `PASSWORD_MIN_LENGTH` | Minimum password length for registration | `12` |
| `ACCOUNT_LOCKOUT_THRESHOLD` | Failed login attempts before account lockout | `5` |
| `ACCOUNT_LOCKOUT_DURATION_MINUTES` | Minutes to lock account after threshold is reached | `15` |
| `SESSION_MAX_AGE_HOURS` | Session timeout in hours | `24` |

## Example `.env.local`

```env
# Database
DATABASE_URL="postgresql://user:password@localhost:5432/assistflow"

# NextAuth
NEXTAUTH_URL="http://localhost:3000"
NEXTAUTH_SECRET="generate-with-openssl-rand-base64-64"

# Google OAuth (optional -- for user login via Google)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# Anthropic (AI)
ANTHROPIC_API_KEY=""
ANTHROPIC_MODEL="claude-sonnet-4-20250514"

# Composio (Tool integrations)
COMPOSIO_API_KEY=""

# Stripe (billing -- optional for dev, required for billing features)
STRIPE_SECRET_KEY=""
STRIPE_WEBHOOK_SECRET=""
STRIPE_BASIC_PRICE_ID=""
STRIPE_PRO_PRICE_ID=""

# Rate Limiting (optional -- uses in-memory fallback in dev)
UPSTASH_REDIS_REST_URL=""
UPSTASH_REDIS_REST_TOKEN=""

# Workflows (optional -- required for cron execution)
CRON_SECRET=""

# Security
ALLOWED_ORIGINS="http://localhost:3000"
PASSWORD_MIN_LENGTH="12"
ACCOUNT_LOCKOUT_THRESHOLD="5"
ACCOUNT_LOCKOUT_DURATION_MINUTES="15"
SESSION_MAX_AGE_HOURS="24"
```

## Security notes

- **Never commit `.env.local`** -- it is listed in `.gitignore`.
- In production, use your platform's secret management (Vercel environment variables, AWS Secrets Manager, etc.).
- **Rotate `NEXTAUTH_SECRET` periodically** -- this invalidates all active sessions when changed.
- `COMPOSIO_API_KEY` and `ANTHROPIC_API_KEY` are **server-side only** -- they are never exposed to the browser.
- `NEXTAUTH_SECRET` must have at least 256 bits of entropy. The `openssl rand -base64 64` command generates 512 bits, which is more than sufficient.
- `DATABASE_URL` may contain credentials -- treat it as a secret in all environments.

## Variable categories

### Database

| Variable | Server/Client | Sensitive |
|----------|--------------|-----------|
| `DATABASE_URL` | Server only | Yes |

### Authentication

| Variable | Server/Client | Sensitive |
|----------|--------------|-----------|
| `NEXTAUTH_URL` | Server only | No |
| `NEXTAUTH_SECRET` | Server only | Yes |
| `GOOGLE_CLIENT_ID` | Server only | No |
| `GOOGLE_CLIENT_SECRET` | Server only | Yes |

### AI / Integrations

| Variable | Server/Client | Sensitive |
|----------|--------------|-----------|
| `ANTHROPIC_API_KEY` | Server only | Yes |
| `ANTHROPIC_MODEL` | Server only | No |
| `COMPOSIO_API_KEY` | Server only | Yes |

### Billing (Stripe)

| Variable | Server/Client | Sensitive |
|----------|--------------|-----------|
| `STRIPE_SECRET_KEY` | Server only | Yes |
| `STRIPE_WEBHOOK_SECRET` | Server only | Yes |
| `STRIPE_BASIC_PRICE_ID` | Server only | No |
| `STRIPE_PRO_PRICE_ID` | Server only | No |

### Workflows

| Variable | Server/Client | Sensitive |
|----------|--------------|-----------|
| `CRON_SECRET` | Server only | Yes |

### Rate Limiting

| Variable | Server/Client | Sensitive |
|----------|--------------|-----------|
| `UPSTASH_REDIS_REST_URL` | Server only | No |
| `UPSTASH_REDIS_REST_TOKEN` | Server only | Yes |

### Security Configuration

| Variable | Server/Client | Sensitive |
|----------|--------------|-----------|
| `ALLOWED_ORIGINS` | Server only | No |
| `PASSWORD_MIN_LENGTH` | Server only | No |
| `ACCOUNT_LOCKOUT_THRESHOLD` | Server only | No |
| `ACCOUNT_LOCKOUT_DURATION_MINUTES` | Server only | No |
| `SESSION_MAX_AGE_HOURS` | Server only | No |
