# Chat API Endpoints

> **Status:** Endpoints will be fully documented when the `feature/chat-ui` PR is merged.

## Planned Endpoints

### Chat

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/chat` | Create a new conversation |
| `GET` | `/api/chat/:id` | Get conversation details |
| `PATCH` | `/api/chat/:id` | Update conversation (rename, pin, archive) |
| `DELETE` | `/api/chat/:id` | Soft-delete a conversation |
| `POST` | `/api/chat/:id/messages` | Send a message (returns SSE stream) |

### History

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/history` | List conversations (paginated, searchable) |
| `POST` | `/api/history/bulk` | Bulk actions (delete, archive, unarchive) |

## Authentication

All endpoints require a valid session cookie (authenticated user).

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| `POST /api/chat/:id/messages` | 30 / min per user |
| All other chat/history endpoints | 100 / min per user |

## Notes

- Messages endpoint returns a Server-Sent Events stream for real-time AI response streaming
- All conversation queries are scoped to the authenticated user's `userId`
- Deleted conversations use soft delete (status set to `DELETED`)
- See [architecture/data-model.md](../architecture/data-model.md) for the conversation and message schema
