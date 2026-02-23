# Connection API Endpoints

> **Status:** Endpoints will be fully documented when the `feature/connections` PR is merged.

## Planned Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/connections` | List user's connected apps and their status |
| `POST` | `/api/connections/:toolkit/authorize` | Initiate OAuth flow for a toolkit |
| `DELETE` | `/api/connections/:toolkit` | Disconnect (revoke) a toolkit connection |

## Authentication

All endpoints require a valid session cookie (authenticated user).

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| `POST /api/connections/:toolkit/authorize` | 10 / hour per user |
| All other connection endpoints | 100 / min per user |

## Notes

- Only toolkits enabled by an admin (via `ToolkitConfig.enabled`) can be connected
- OAuth flows are managed through our UI (`manageConnections: false` in Composio)
- Connection status values: `pending`, `active`, `expired`, `revoked`
- See [ADR-006](../adr/006-composio-manual-auth.md) for the manual auth decision
