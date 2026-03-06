# Admin API Endpoints

## Endpoints

| Method | Path | Auth Required | Role | Description |
|--------|------|---------------|------|-------------|
| `GET` | `/api/admin/toolkits` | Yes | ADMIN | List all toolkit configurations |
| `PATCH` | `/api/admin/toolkits` | Yes | ADMIN | Enable or disable a toolkit |
| `POST` | `/api/admin/toolkits` | Yes | ADMIN | Add a new toolkit from Composio |
| `GET` | `/api/admin/users` | Yes | ADMIN | List all users (paginated) |
| `GET` | `/api/admin/audit-log` | Yes | ADMIN | Query the security audit log |

## Authentication

All endpoints require a valid session cookie AND the `ADMIN` role.

Non-admin users receive:

```json
HTTP 403 Forbidden

{
  "error": "Forbidden"
}
```

Unauthorized admin access attempts are logged as `ADMIN_ACCESS_DENIED` in the audit log.

## Rate Limits

All admin endpoints share the general rate limit: 100 / min per user.

## Endpoint Details

### GET /api/admin/toolkits

List all toolkit configurations.

**Response (200):**

```json
{
  "toolkits": [
    {
      "id": "clx...",
      "slug": "gmail",
      "name": "Gmail",
      "description": "Send and read emails",
      "icon": "gmail-icon",
      "category": "communication",
      "enabled": true
    }
  ]
}
```

### PATCH /api/admin/toolkits

Enable or disable a toolkit.

**Request body:**

```json
{
  "slug": "gmail",
  "enabled": false
}
```

**Response (200):** Updated toolkit configuration object.

### POST /api/admin/toolkits

Add a new toolkit by fetching its metadata from Composio.

**Request body:**

```json
{
  "slug": "linear"
}
```

**Response (201):** Created toolkit configuration object.

### GET /api/admin/users

List all users with pagination and filtering.

**Query parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer | 1 | Page number |
| `limit` | integer | 20 | Results per page (1-50) |
| `search` | string | — | Search by name or email |
| `role` | string | — | Filter by role (USER or ADMIN) |

**Response (200):**

```json
{
  "data": [
    {
      "id": "clx...",
      "name": "John Doe",
      "email": "john@example.com",
      "role": "USER",
      "isActive": true,
      "createdAt": "2025-01-15T10:30:00.000Z",
      "_count": { "conversations": 12, "connections": 3 }
    }
  ],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}
```

### GET /api/admin/audit-log

Query the security audit log with filtering.

**Query parameters:**

| Parameter | Type | Default | Description |
|-----------|------|---------|-------------|
| `page` | integer | 1 | Page number |
| `limit` | integer | 20 | Results per page (1-50) |
| `action` | string | — | Filter by action type (e.g., LOGIN_SUCCESS) |
| `userId` | string | — | Filter by user ID |
| `from` | string | — | Start date (ISO 8601) |
| `to` | string | — | End date (ISO 8601) |

**Response (200):**

```json
{
  "data": [
    {
      "id": "clx...",
      "userId": "usr...",
      "action": "LOGIN_SUCCESS",
      "resource": null,
      "metadata": { "ip": "1.2.3.4" },
      "ipAddress": "1.2.3.4",
      "userAgent": "Mozilla/5.0...",
      "createdAt": "2025-01-15T10:30:00.000Z",
      "user": { "name": "John Doe", "email": "john@example.com" }
    }
  ],
  "pagination": { ... }
}
```

## Notes

- Admin role is stored in the database (`User.role`), not in the session token
- Admin actions (toolkit toggle, user modification) are audit-logged
- See [architecture/data-model.md](../architecture/data-model.md) for the ToolkitConfig and AuditLog schemas
