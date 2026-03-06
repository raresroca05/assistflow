# Workflow API Endpoints

## Endpoints

| Method | Path | Auth Required | Description |
|--------|------|---------------|-------------|
| `GET` | `/api/workflows` | Yes (session) | List user's workflows |
| `POST` | `/api/workflows` | Yes (session) | Create a new workflow |
| `GET` | `/api/workflows/:id` | Yes (session) | Get workflow detail with executions |
| `PATCH` | `/api/workflows/:id` | Yes (session) | Pause, resume, or run a workflow |
| `DELETE` | `/api/workflows/:id` | Yes (session) | Soft-delete a workflow |
| `POST` | `/api/workflows/execute` | Yes (CRON_SECRET) | Cron trigger to execute due workflows |

## Authentication

All user-facing endpoints require a valid session cookie. The cron execution endpoint uses a `CRON_SECRET` bearer token instead of session auth.

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| All workflow endpoints (except cron) | 100 / min per user |

## Endpoint Details

### GET /api/workflows

List all workflows for the current user (excludes soft-deleted).

**Response (200):**

```json
{
  "workflows": [
    {
      "id": "wf_...",
      "prompt": "Check my Gmail for urgent emails and summarize them",
      "intervalValue": 6,
      "intervalUnit": "HOUR",
      "status": "ACTIVE",
      "conversationId": "clx...",
      "nextRunAt": "2025-01-15T16:00:00.000Z",
      "lastRunAt": "2025-01-15T10:00:00.000Z",
      "createdAt": "2025-01-10T08:00:00.000Z",
      "_count": { "executions": 24 },
      "executions": [
        {
          "id": "exec_...",
          "status": "success",
          "startedAt": "2025-01-15T10:00:00.000Z",
          "completedAt": "2025-01-15T10:00:15.000Z"
        }
      ]
    }
  ]
}
```

### POST /api/workflows

Create a new scheduled workflow.

**Request body:**

```json
{
  "prompt": "Check my Gmail for urgent emails and summarize them",
  "intervalValue": 6,
  "intervalUnit": "HOUR",
  "active": true
}
```

**Validation rules:**

| Field | Constraints |
|-------|-------------|
| `prompt` | 1-32,000 characters |
| `intervalValue` | Integer 1-365 |
| `intervalUnit` | One of: `HOUR`, `DAY`, `WEEK`, `MONTH` |
| `active` | Boolean (default true) |

**Response (201):** Created workflow object.

### GET /api/workflows/:id

Get a single workflow with its recent execution history (up to 50 executions).

**Response (200):**

```json
{
  "workflow": {
    "id": "wf_...",
    "prompt": "...",
    "intervalValue": 6,
    "intervalUnit": "HOUR",
    "status": "ACTIVE",
    "conversationId": "clx...",
    "nextRunAt": "2025-01-15T16:00:00.000Z",
    "lastRunAt": "2025-01-15T10:00:00.000Z",
    "executions": [
      {
        "id": "exec_...",
        "status": "success",
        "conversationId": "clx...",
        "startedAt": "2025-01-15T10:00:00.000Z",
        "completedAt": "2025-01-15T10:00:15.000Z",
        "error": null
      }
    ]
  }
}
```

### PATCH /api/workflows/:id

Perform an action on a workflow. The `action` field determines the operation.

**Request body (pause):**

```json
{
  "action": "pause"
}
```

**Request body (resume):**

```json
{
  "action": "resume"
}
```

**Request body (run manually):**

```json
{
  "action": "run"
}
```

**Response (200):** Updated workflow object. For `run`, also includes `conversationId` of the execution.

**Error responses:**

| Status | Cause |
|--------|-------|
| `400` | Invalid action (must be "pause", "resume", or "run") |
| `402` | Token quota exceeded (for "run" action) |
| `404` | Workflow not found or not owned by caller |

### DELETE /api/workflows/:id

Soft-delete a workflow (sets status to `DELETED`).

**Response (200):** Updated workflow object.

### POST /api/workflows/execute

Cron endpoint that executes all due workflows. Not session-authenticated — uses `CRON_SECRET` bearer token.

**Request headers:**

```
Authorization: Bearer <CRON_SECRET>
```

**Response (200):**

```json
{
  "executed": 3,
  "failed": 0
}
```

This endpoint is designed to be called by an external cron job (e.g., Vercel Cron, GitHub Actions, or any scheduler).

## Persistent Conversation Pattern

Each workflow maintains a persistent conversation across executions:

1. On first execution, a new `Conversation` is created and its ID is stored in `Workflow.conversationId`
2. On subsequent executions, the same conversation is reused
3. The full message history (capped at the last 40 messages) is loaded and sent to Claude
4. This gives the AI context from previous runs, enabling it to detect trends and avoid repeating work

## Notes

- Workflows use soft delete (status set to `DELETED`)
- Token usage from workflow executions is tracked separately as `WORKFLOW` source
- The `nextRunAt` timestamp advances even if execution fails (prevents infinite retry loops)
- Workflow execution checks the user's token quota before calling the AI
- See [architecture/data-model.md](../architecture/data-model.md) for the Workflow and WorkflowExecution schemas
