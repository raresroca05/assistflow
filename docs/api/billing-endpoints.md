# Billing & Settings API Endpoints

## Billing Endpoints

| Method | Path | Auth Required | Description |
|--------|------|---------------|-------------|
| `POST` | `/api/checkout` | Yes (session) | Create a Stripe checkout session |
| `POST` | `/api/billing/portal` | Yes (session) | Create a Stripe billing portal session |
| `GET` | `/api/settings/billing` | Yes (session) | Get usage summary and subscription info |
| `POST` | `/api/webhooks/stripe` | No (signature) | Handle Stripe webhook events |

## Settings Endpoints

| Method | Path | Auth Required | Description |
|--------|------|---------------|-------------|
| `GET` | `/api/settings/profile` | Yes | Get user profile |
| `PATCH` | `/api/settings/profile` | Yes | Update user profile (name) |
| `GET` | `/api/settings/sessions` | Yes | List active sessions |
| `DELETE` | `/api/settings/sessions` | Yes | Terminate all other sessions |
| `DELETE` | `/api/settings/sessions/:id` | Yes | Terminate a specific session |
| `GET` | `/api/settings/export` | Yes | Export all user data as JSON download |
| `DELETE` | `/api/settings/account` | Yes | Delete (deactivate) account |
| `POST` | `/api/auth/change-password` | Yes | Change password |

## Authentication

All endpoints require a valid session cookie, except the Stripe webhook which uses signature verification.

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| All billing/settings endpoints | 100 / min per user |
| `POST /api/auth/change-password` | 100 / min per user |

## Billing Endpoint Details

### POST /api/checkout

Create a Stripe checkout session for upgrading to a paid plan.

**Request body:**

```json
{
  "plan": "BASIC"
}
```

**Valid plans:** `BASIC`, `PRO`

**Response (200):**

```json
{
  "url": "https://checkout.stripe.com/c/pay/cs_..."
}
```

The client redirects to the Stripe checkout URL. On success, Stripe redirects back to `/settings/billing?success=true`.

### POST /api/billing/portal

Create a Stripe billing portal session for managing an existing subscription.

**Response (200):**

```json
{
  "url": "https://billing.stripe.com/p/session/..."
}
```

### GET /api/settings/billing

Get the current user's usage summary, subscription info, and plan limits.

**Response (200):**

```json
{
  "plan": "BASIC",
  "limits": {
    "maxConnections": 10,
    "monthlyTokens": 1500000
  },
  "usage": {
    "totalTokens": 450000,
    "chatTokens": 400000,
    "workflowTokens": 50000
  },
  "connections": {
    "active": 3,
    "max": 10
  },
  "subscription": {
    "status": "active",
    "currentPeriodEnd": "2025-02-15T00:00:00.000Z",
    "cancelAtPeriodEnd": false
  }
}
```

### POST /api/webhooks/stripe

Handles Stripe webhook events. Authenticated via Stripe signature verification (not session cookies).

**Webhook events handled:**

| Event | Action |
|-------|--------|
| `checkout.session.completed` | Create subscription record, update user's plan |
| `customer.subscription.updated` | Sync subscription status and period |
| `customer.subscription.deleted` | Revert user to FREE plan |
| `invoice.payment_failed` | Mark subscription as `past_due` |

**Response (200):**

```json
{
  "received": true
}
```

## Settings Endpoint Details

### GET /api/settings/profile

Get the current user's profile.

**Response (200):**

```json
{
  "id": "clx...",
  "name": "John Doe",
  "email": "john@example.com",
  "role": "USER",
  "subscriptionPlan": "BASIC",
  "createdAt": "2025-01-15T10:30:00.000Z"
}
```

### PATCH /api/settings/profile

Update the user's display name.

**Request body:**

```json
{
  "name": "Jane Doe"
}
```

### GET /api/settings/sessions

List the user's active sessions.

**Response (200):**

```json
{
  "sessions": [
    {
      "id": "sess_...",
      "userAgent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)...",
      "ipAddress": "1.2.3.4",
      "createdAt": "2025-01-15T10:30:00.000Z",
      "expires": "2025-01-16T10:30:00.000Z"
    }
  ]
}
```

### DELETE /api/settings/sessions

Terminate all sessions except the current one.

### DELETE /api/settings/sessions/:id

Terminate a specific session by ID.

### GET /api/settings/export

Export all user data as a JSON file download (GDPR data portability).

**Response:** JSON file with `Content-Disposition: attachment` header, containing all conversations, messages, connections, and profile data.

### DELETE /api/settings/account

Delete (deactivate) the user's account. Requires password confirmation for credential-based users.

**Request body (if user has a password):**

```json
{
  "password": "current_password"
}
```

OAuth-only users do not need to provide a password.

### POST /api/auth/change-password

Change the user's password. Requires the current password for verification.

**Request body:**

```json
{
  "currentPassword": "old_password",
  "newPassword": "new_secure_password"
}
```

On success, all other sessions are terminated (forces re-authentication on other devices).

## Subscription Plans

| Plan | Monthly Tokens | Max Connections | Price |
|------|---------------|-----------------|-------|
| FREE | 100,000 | 2 | Free |
| BASIC | 1,500,000 | 10 | Paid |
| PRO | 10,000,000 | 50 | Paid |

## Notes

- Stripe webhook secret (`STRIPE_WEBHOOK_SECRET`) must be configured for webhook verification
- The checkout endpoint determines success/cancel redirect URLs from the request origin
- Subscription state is synced bidirectionally: Stripe webhooks update the local database, and the billing page reads from the local database
- See [architecture/data-model.md](../architecture/data-model.md) for the Subscription and TokenUsage schemas
