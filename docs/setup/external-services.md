# External Services Setup

AssistFlow integrates with several external services. This guide explains how to obtain the necessary API keys and credentials.

## Composio (Required)

Composio provides the integration layer that allows AssistFlow to connect with 800+ third-party apps (Gmail, GitHub, Notion, Slack, etc.) via OAuth.

### Getting your Composio API key

1. Go to [composio.dev](https://composio.dev) and create an account
2. Navigate to the dashboard at [platform.composio.dev](https://platform.composio.dev)
3. Go to **Settings** (or **API Keys** in the sidebar)
4. Copy your API key
5. Add it to `.env.local`:

```env
COMPOSIO_API_KEY="your_composio_api_key_here"
```

### Composio configuration notes

- AssistFlow uses `manageConnections: false` -- our UI handles OAuth flows, not Composio's in-chat auth. See [ADR-006](../adr/006-composio-manual-auth.md) for the rationale.
- Each user connects their own apps via the `/connections` page. The OAuth flow is initiated from our UI and completed through Composio's redirect flow.
- Toolkit availability is controlled by admins via the `/admin/toolkits` page. Users can only connect toolkits that an admin has enabled.

## Anthropic (Required)

Anthropic provides the Claude AI model that powers the chat assistant.

### Getting your Anthropic API key

1. Go to [console.anthropic.com](https://console.anthropic.com) and create an account
2. Navigate to **API Keys** in the left sidebar
3. Click **Create Key**
4. Give it a descriptive name (e.g., "AssistFlow Development")
5. Copy the key immediately -- it will not be shown again
6. Add it to `.env.local`:

```env
ANTHROPIC_API_KEY="sk-ant-..."
ANTHROPIC_MODEL="claude-sonnet-4-20250514"
```

### Anthropic configuration notes

- The default model is `claude-sonnet-4-20250514`. You can change this via the `ANTHROPIC_MODEL` environment variable.
- AssistFlow uses streaming via Server-Sent Events (SSE) for real-time AI responses.
- The Anthropic SDK is used directly (`@anthropic-ai/sdk`), not through a wrapper or proxy.
- API key usage is server-side only and never exposed to the browser.

### Billing and usage

- Anthropic charges per token (input and output). Monitor your usage at [console.anthropic.com/usage](https://console.anthropic.com/usage).
- Set up usage alerts to avoid unexpected charges during development.
- For local development, consider using a separate API key with spending limits.

## Google OAuth (Optional)

Google OAuth allows users to sign in with their Google account in addition to email/password credentials.

### Setting up Google OAuth credentials

1. Go to the [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project (or select an existing one)
3. Navigate to **APIs & Services** > **Credentials**
4. Click **Create Credentials** > **OAuth client ID**
5. Configure the OAuth consent screen if prompted:
   - Application type: **Web application**
   - App name: "AssistFlow" (or your preferred name)
   - Authorized JavaScript origins: `http://localhost:3000`
   - Authorized redirect URIs: `http://localhost:3000/api/auth/callback/google`
6. Copy the **Client ID** and **Client Secret**
7. Add them to `.env.local`:

```env
GOOGLE_CLIENT_ID="your_client_id.apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="your_client_secret"
```

### Google OAuth notes

- If `GOOGLE_CLIENT_ID` is not set, Google login is automatically disabled and only email/password login is available.
- For production, update the authorized origins and redirect URIs to match your production domain.
- The consent screen must be verified by Google before external users can sign in (unless you are in testing mode with explicitly added test users).

## Upstash Redis (Optional)

Upstash Redis is used for production-grade rate limiting. In development, an in-memory fallback is used automatically.

### Setting up Upstash

1. Go to [upstash.com](https://upstash.com) and create an account
2. Create a new Redis database
3. Copy the **REST URL** and **REST Token** from the database details page
4. Add them to `.env.local`:

```env
UPSTASH_REDIS_REST_URL="https://your-instance.upstash.io"
UPSTASH_REDIS_REST_TOKEN="your_token"
```

### Upstash notes

- Not required for local development -- the rate limiter falls back to an in-memory store.
- Recommended for production to ensure rate limits persist across serverless function invocations (e.g., on Vercel).
- The free tier is sufficient for most development and small-scale production use.

## Stripe (Optional -- required for billing)

Stripe handles subscription billing, plan upgrades, and payment processing.

### Setting up Stripe

1. Go to [stripe.com](https://stripe.com) and create an account
2. Navigate to **Developers** > **API Keys**
3. Copy the **Secret key** (starts with `sk_test_` for test mode or `sk_live_` for production)
4. Create your subscription products:
   - Go to **Products** > **Add product**
   - Create a "Basic" product with a recurring monthly price
   - Create a "Pro" product with a recurring monthly price
   - Copy the **Price ID** for each (starts with `price_`)
5. Set up the webhook endpoint:
   - Go to **Developers** > **Webhooks** > **Add endpoint**
   - URL: `https://your-domain.com/api/webhooks/stripe` (or use Stripe CLI for local dev)
   - Events to listen for: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.payment_failed`
   - Copy the **Signing secret** (starts with `whsec_`)
6. Add to `.env.local`:

```env
STRIPE_SECRET_KEY="sk_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
STRIPE_BASIC_PRICE_ID="price_..."
STRIPE_PRO_PRICE_ID="price_..."
```

### Stripe notes

- For local development, use [Stripe CLI](https://stripe.com/docs/stripe-cli) to forward webhooks: `stripe listen --forward-to localhost:3000/api/webhooks/stripe`
- Use test mode keys during development (`sk_test_*`)
- The free tier does not require Stripe -- billing features are simply unavailable without Stripe configuration
- Subscription state is synced via webhooks (plan changes, cancellations, payment failures)

## Summary of required accounts

| Service | Required | Purpose | Free tier |
|---------|----------|---------|-----------|
| Composio | Yes | Third-party app integrations (800+ apps) | Yes |
| Anthropic | Yes | Claude AI for chat assistant | Pay-per-use (credits available) |
| Google Cloud | No | OAuth login with Google | Yes |
| Stripe | No | Subscription billing and payments | Test mode available |
| Upstash | No | Production rate limiting (Redis) | Yes |
