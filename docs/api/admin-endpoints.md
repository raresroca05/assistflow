# Admin API Endpoints

> **Status:** Endpoints will be fully documented when the `feature/admin-dashboard` PR is merged.

## Planned Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/admin/toolkits` | List all toolkit configurations |
| `PATCH` | `/api/admin/toolkits` | Enable or disable a toolkit |
| `GET` | `/api/admin/users` | List all users (paginated) |
| `GET` | `/api/admin/audit-log` | Query the security audit log |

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

## Notes

- Admin role is stored in the database (`User.role`), not in the session token
- Admin actions (toolkit toggle, user modification) are audit-logged
- See [architecture/data-model.md](../architecture/data-model.md) for the ToolkitConfig and AuditLog schemas
