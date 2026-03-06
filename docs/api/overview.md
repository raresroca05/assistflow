# API Conventions

This document describes the conventions used across all AssistFlow API endpoints.

## Base URL

```
Development: http://localhost:3000/api
Production:  https://your-domain.com/api
```

## Authentication

All API routes (except `/api/auth/*`) require a valid session cookie. Session cookies are set automatically by NextAuth after successful login.

Unauthenticated requests receive:

```json
HTTP 401 Unauthorized

{
  "error": "Unauthorized"
}
```

Admin-only routes (`/api/admin/*`) additionally require the `ADMIN` role:

```json
HTTP 403 Forbidden

{
  "error": "Forbidden"
}
```

## Error Format

All errors follow a consistent JSON shape:

```json
{
  "error": "Human-readable error message"
}
```

### Status Codes

| Code | Meaning |
|------|---------|
| `200` | Success |
| `201` | Created |
| `400` | Invalid input (validation failed) |
| `401` | Not authenticated |
| `403` | Not authorized (wrong role or not resource owner) |
| `404` | Resource not found (or not owned by caller) |
| `429` | Rate limited |
| `500` | Internal server error (no details exposed to client) |

Note: A `404` is returned instead of `403` when a user tries to access another user's resource. This prevents information leakage about resource existence.

## Pagination

All list endpoints return paginated results with a consistent structure:

```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 142,
    "totalPages": 8
  }
}
```

### Query Parameters

| Parameter | Type | Default | Constraints |
|-----------|------|---------|-------------|
| `page` | integer | 1 | >= 1 |
| `limit` | integer | 20 | 1-50 |

Example: `GET /api/history?page=2&limit=10`

## Rate Limits

| Endpoint | Limit | Scope |
|----------|-------|-------|
| `POST /api/auth/login` | 5 / 15 min | Per IP |
| `POST /api/auth/register` | 3 / hour | Per IP |
| `POST /api/auth/forgot-password` | 3 / hour | Per IP |
| `POST /api/chat/*/messages` | 30 / min | Per user |
| `POST /api/connections/*/authorize` | 10 / hour | Per user |
| All other endpoints | 100 / min | Per user |

Rate-limited requests receive a `429` response. Rate limit headers are included:

| Header | Description |
|--------|-------------|
| `X-RateLimit-Limit` | Maximum requests in window |
| `X-RateLimit-Remaining` | Remaining requests |
| `X-RateLimit-Reset` | Window reset timestamp (Unix) |

## Request Format

- Content-Type: `application/json` for all POST/PATCH/PUT requests
- URL parameters for GET requests (query string)
- Path parameters for resource identification (e.g., `/api/chat/:id`)

## Response Format

All successful responses return JSON. The structure varies by endpoint:

### Single resource

```json
{
  "id": "clx...",
  "title": "My Chat",
  "status": "ACTIVE",
  "createdAt": "2025-01-15T10:30:00.000Z"
}
```

### List of resources

```json
{
  "data": [
    { "id": "clx...", "title": "My Chat", ... },
    { "id": "cly...", "title": "Another Chat", ... }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 2,
    "totalPages": 1
  }
}
```

### Streaming (SSE)

The chat message endpoint returns a Server-Sent Events stream:

```
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
```

## API Endpoint Groups

| Group | Base Path | Documentation |
|-------|-----------|---------------|
| Authentication | `/api/auth/*` | [auth-endpoints.md](auth-endpoints.md) |
| Chat | `/api/chat/*` | [chat-endpoints.md](chat-endpoints.md) |
| History | `/api/history/*` | [chat-endpoints.md](chat-endpoints.md) |
| Connections | `/api/connections/*` | [connection-endpoints.md](connection-endpoints.md) |
| Workflows | `/api/workflows/*` | [workflow-endpoints.md](workflow-endpoints.md) |
| Billing & Settings | `/api/checkout`, `/api/billing/*`, `/api/settings/*`, `/api/webhooks/*` | [billing-endpoints.md](billing-endpoints.md) |
| Admin | `/api/admin/*` | [admin-endpoints.md](admin-endpoints.md) |
