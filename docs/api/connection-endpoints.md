# Connection API Endpoints

## Endpoints

| Method | Path | Auth Required | Description |
|--------|------|---------------|-------------|
| `GET` | `/api/connections` | Yes | List all toolkits with user's connection status |
| `POST` | `/api/connections/:slug` | Yes | Initiate OAuth flow for a toolkit |
| `DELETE` | `/api/connections/:slug` | Yes | Disconnect (revoke) a toolkit connection |
| `GET` | `/api/connections/:slug/callback` | Yes | OAuth callback (handles redirect from provider) |

## Authentication

All endpoints require a valid session cookie (authenticated user).

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| `POST /api/connections/:slug` | 10 / hour per user |
| All other connection endpoints | 100 / min per user |

## Endpoint Details

### GET /api/connections

List all enabled toolkits along with the current user's connection status for each.

**Response (200):**

```json
{
  "toolkits": [
    {
      "slug": "gmail",
      "name": "Gmail",
      "description": "Send and read emails",
      "icon": "gmail-icon",
      "category": "communication",
      "enabled": true,
      "connectionStatus": "active",
      "connectedAt": "2025-01-15T10:30:00.000Z",
      "lastUsedAt": "2025-01-16T08:00:00.000Z"
    },
    {
      "slug": "github",
      "name": "GitHub",
      "description": "Manage repositories and issues",
      "icon": "github-icon",
      "category": "dev_tools",
      "enabled": true,
      "connectionStatus": "none"
    }
  ]
}
```

**Connection status values:** `none`, `pending`, `active`, `expired`, `revoked`

### POST /api/connections/:slug

Initiate the OAuth flow for a toolkit. Returns a redirect URL that the client opens in a popup window.

**Response (200):**

```json
{
  "redirectUrl": "https://accounts.google.com/o/oauth2/v2/auth?..."
}
```

**Error responses:**

| Status | Cause |
|--------|-------|
| `400` | Toolkit not found or not enabled |
| `402` | Connection quota exceeded for current plan |
| `429` | Rate limited (10 authorizations/hour) |

### DELETE /api/connections/:slug

Disconnect (revoke) a toolkit connection.

**Response (200):**

```json
{
  "message": "Connection revoked"
}
```

### GET /api/connections/:slug/callback

OAuth callback endpoint. The OAuth provider redirects here after the user authorizes the connection.

**Query parameters:**

| Parameter | Description |
|-----------|-------------|
| `composioAccountId` | The Composio connected account ID (set by Composio redirect) |

This endpoint activates the connection and closes the popup window.

## OAuth Flow

The connection flow uses a popup window pattern:

1. User clicks "Connect" on a toolkit card
2. Client sends `POST /api/connections/:slug` and receives `redirectUrl`
3. Client opens `redirectUrl` in a popup window
4. User authorizes the app with the OAuth provider
5. Provider redirects to `/api/connections/:slug/callback`
6. Callback activates the connection and renders a page that closes the popup
7. Client detects popup closure and refreshes the toolkit list

## Notes

- Only toolkits enabled by an admin (via `ToolkitConfig.enabled`) can be connected
- OAuth flows are managed through our UI (`manageConnections: false` in Composio)
- Connection status values: `pending`, `active`, `expired`, `revoked`
- Connection limits depend on the user's subscription plan (FREE: 2, BASIC: 10, PRO: 50)
- See [ADR-006](../adr/006-composio-manual-auth.md) for the manual auth decision
