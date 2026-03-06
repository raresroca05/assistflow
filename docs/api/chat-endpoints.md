# Chat API Endpoints

## Chat

| Method | Path | Auth Required | Description |
|--------|------|---------------|-------------|
| `POST` | `/api/chat` | Yes | Create a new conversation |
| `GET` | `/api/chat` | Yes | List recent conversations (sidebar) |
| `GET` | `/api/chat/:id` | Yes | Get conversation messages |
| `PATCH` | `/api/chat/:id` | Yes | Update conversation (rename, pin) |
| `DELETE` | `/api/chat/:id` | Yes | Soft-delete a conversation |
| `POST` | `/api/chat/:id/messages` | Yes | Send a message (returns SSE stream) |

### History

| Method | Path | Auth Required | Description |
|--------|------|---------------|-------------|
| `GET` | `/api/history` | Yes | List conversations (paginated, searchable) |
| `POST` | `/api/history/bulk` | Yes | Bulk actions (delete, archive, unarchive) |
| `GET` | `/api/history/export` | Yes | Export all conversations as JSON |

## Authentication

All endpoints require a valid session cookie (authenticated user).

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| `POST /api/chat/:id/messages` | 30 / min per user |
| All other chat/history endpoints | 100 / min per user |

## Endpoint Details

### POST /api/chat

Create a new conversation.

**Request body:**

```json
{
  "title": "Optional title"
}
```

**Response (201):**

```json
{
  "id": "clx...",
  "title": "New Chat",
  "status": "ACTIVE",
  "pinned": false,
  "createdAt": "2025-01-15T10:30:00.000Z"
}
```

### GET /api/chat

List recent conversations for the sidebar.

**Response (200):**

```json
{
  "conversations": [
    {
      "id": "clx...",
      "title": "My Chat",
      "status": "ACTIVE",
      "pinned": true,
      "updatedAt": "2025-01-15T10:30:00.000Z",
      "messages": [{ "content": "Last message preview...", "createdAt": "..." }],
      "_count": { "messages": 12 }
    }
  ]
}
```

Conversations are ordered with pinned first, then by most recently updated.

### GET /api/chat/:id

Get all messages for a conversation.

**Response (200):**

```json
{
  "messages": [
    {
      "id": "msg...",
      "role": "user",
      "content": "Send an email to...",
      "toolCalls": null,
      "toolResults": null,
      "createdAt": "2025-01-15T10:30:00.000Z"
    },
    {
      "id": "msg...",
      "role": "assistant",
      "content": "I've sent the email...",
      "toolCalls": [{ "name": "gmail_send_email", "input": { ... } }],
      "toolResults": [{ "result": "success" }],
      "createdAt": "2025-01-15T10:30:01.000Z"
    }
  ]
}
```

### PATCH /api/chat/:id

Update conversation properties.

**Request body (rename):**

```json
{
  "title": "New Title"
}
```

**Request body (toggle pin):**

```json
{
  "pinned": true
}
```

**Response (200):** Updated conversation object.

### DELETE /api/chat/:id

Soft-delete a conversation (sets status to `DELETED`).

**Response (200):**

```json
{
  "message": "Conversation deleted"
}
```

### POST /api/chat/:id/messages

Send a message and receive the AI response as a Server-Sent Events (SSE) stream.

**Request body:**

```json
{
  "message": "Send an email to John about the meeting"
}
```

**Response headers:**

```
Content-Type: text/event-stream
Cache-Control: no-cache
Connection: keep-alive
```

**SSE event format:**

Each event is a JSON object on a `data:` line:

```
data: {"type":"text_delta","text":"I'll send"}

data: {"type":"text_delta","text":" that email"}

data: {"type":"tool_use","tool":"gmail_send_email"}

data: {"type":"text_delta","text":"Done! I've sent the email."}

data: {"type":"done","messageId":"msg_abc123"}
```

**Event types:**

| Type | Fields | Description |
|------|--------|-------------|
| `text_delta` | `text` | Incremental text token from Claude |
| `tool_use` | `tool` | Name of the tool being executed |
| `error` | `error` | Error message if streaming fails |
| `done` | `messageId` | Stream complete; includes the saved message ID |

**Error responses:**

| Status | Cause |
|--------|-------|
| `400` | Invalid message (empty, too long, validation failed) |
| `402` | Token quota exceeded for current plan |
| `404` | Conversation not found or not owned by caller |
| `429` | Rate limited (30 messages/min) |

## Notes

- Messages endpoint returns a Server-Sent Events stream for real-time AI response streaming
- All conversation queries are scoped to the authenticated user's `userId`
- Deleted conversations use soft delete (status set to `DELETED`)
- After the first message in a conversation, an auto-title is generated asynchronously
- See [architecture/data-model.md](../architecture/data-model.md) for the conversation and message schema
