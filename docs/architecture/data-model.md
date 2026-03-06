# Data Model

AssistFlow uses PostgreSQL with Prisma ORM. The schema defines 14 models covering authentication, conversations, integrations, billing, workflows, and auditing.

## Entity Relationship Diagram

```
+-------------------+       +-------------------+       +-------------------+
|       User        |       |     Account       |       |   UserSession     |
+-------------------+       +-------------------+       +-------------------+
| id          (PK)  |<------| userId      (FK)  |       | id          (PK)  |
| name              |       | type              |       | sessionToken (UQ) |
| email       (UQ)  |       | provider          |       | userId      (FK)  |
| emailVerified     |       | providerAccountId |       | expires           |
| hashedPassword    |       | refresh_token     |       | userAgent         |
| image             |       | access_token      |       | ipAddress         |
| role (enum)       |       | expires_at        |       | createdAt         |
| isActive          |       | token_type        |       +-------------------+
| failedLogins      |       | scope             |              |
| lockedUntil       |       | id_token          |              |
| lastLoginAt       |       | session_state     |              |
| lastLoginIp       |       +-------------------+              |
| passwordChangedAt |              |                           |
| stripeCustomerId  |              | (provider,                |
| subscriptionPlan  |              |  providerAccountId) UQ    |
| createdAt         |                                          |
| updatedAt         |                                          |
+-------------------+                                          |
  |    |    |    |    |    |                                    |
  |    |    |    |    |    +------------------------------------+
  |    |    |    |    |
  |    |    |    |    +------------------------------------------+
  |    |    |    |                                               |
  |    |    |    +-------------------------------------------+   |
  |    |    |                                                |   |
  |    |    +-------------------------------------------+   |   |
  |    |                                                |   |   |
  |    v                                                v   |   |
  |  +-------------------+                    +-------------------+
  |  |   Conversation    |                    | UserConnection    |
  |  +-------------------+                    +-------------------+
  |  | id          (PK)  |                    | id          (PK)  |
  |  | title             |                    | userId      (FK)  |
  |  | userId      (FK)  |                    | toolkitSlug       |
  |  | status (enum)     |                    | composioAccountId |
  |  | pinned            |                    | status            |
  |  | createdAt         |                    | connectedAt       |
  |  | updatedAt         |                    | lastUsedAt        |
  |  +-------------------+                    | createdAt         |
  |         |                                 | updatedAt         |
  |         v                                 +-------------------+
  |  +-------------------+                       (userId,
  |  |     Message       |                        toolkitSlug) UQ
  |  +-------------------+
  |  | id          (PK)  |
  |  | conversationId(FK)|
  |  | role              |       +-------------------+
  |  | content           |       | ToolkitConfig     |
  |  | toolCalls (JSON)  |       +-------------------+
  |  | toolResults(JSON) |       | id          (PK)  |
  |  | tokenCount        |       | slug        (UQ)  |
  |  | createdAt         |       | name              |
  |  +-------------------+       | description       |
  |                              | icon              |
  v                              | category          |
+-------------------+            | enabled           |
|    AuditLog       |            | createdAt         |
+-------------------+            | updatedAt         |
| id          (PK)  |            +-------------------+
| userId      (FK?) |
| action            |       +-------------------+
| resource          |       | VerificationToken |
| metadata (JSON)   |       +-------------------+
| ipAddress         |       | identifier        |
| userAgent         |       | token       (UQ)  |
| createdAt         |       | expires           |
+-------------------+       +-------------------+
                               (identifier,
                                token) UQ

                            +--------------------+
                            | PasswordResetToken |
                            +--------------------+
                            | id           (PK)  |
                            | email              |
                            | token        (UQ)  |
                            | expires            |
                            | used               |
                            | createdAt          |
                            +--------------------+

+-------------------+       +----------------------+
|     Workflow      |       | WorkflowExecution    |
+-------------------+       +----------------------+
| id          (PK)  |<------| id           (PK)    |
| userId      (FK)  |       | workflowId   (FK)    |
| prompt            |       | conversationId       |
| intervalValue     |       | status               |
| intervalUnit(enum)|       | error                |
| status (enum)     |       | startedAt            |
| conversationId    |       | completedAt          |
| nextRunAt         |       +----------------------+
| lastRunAt         |
| createdAt         |
| updatedAt         |
+-------------------+

+-------------------+       +-------------------+
|   Subscription    |       |    TokenUsage     |
+-------------------+       +-------------------+
| id          (PK)  |       | id          (PK)  |
| userId (FK, UQ)   |       | userId      (FK)  |
| stripeSubId (UQ)  |       | year              |
| stripePriceId     |       | month             |
| status            |       | source (enum)     |
| periodStart       |       | inputTokens       |
| periodEnd         |       | outputTokens      |
| cancelAtPeriodEnd |       | totalTokens       |
| createdAt         |       | updatedAt         |
| updatedAt         |       +-------------------+
+-------------------+          (userId, year,
                                month, source) UQ
```

Legend: PK = Primary Key, FK = Foreign Key, UQ = Unique, ? = nullable

## Enums

### Role

```
USER   -- Regular authenticated user
ADMIN  -- Platform administrator
```

### ConversationStatus

```
ACTIVE    -- Normal, visible conversation
ARCHIVED  -- Hidden from default view, can be restored
DELETED   -- Soft-deleted, only visible to admins
```

### SubscriptionPlan

```
FREE   -- Default plan (100K tokens/month, 2 connections)
BASIC  -- Paid plan (1.5M tokens/month, 10 connections)
PRO    -- Premium plan (10M tokens/month, 50 connections)
```

### TokenSource

```
CHAT      -- Tokens used in interactive chat conversations
WORKFLOW  -- Tokens used by scheduled workflow executions
```

### WorkflowStatus

```
ACTIVE   -- Workflow is scheduled and will execute on time
PAUSED   -- Workflow is paused, will not execute until resumed
DELETED  -- Soft-deleted workflow
```

### WorkflowInterval

```
HOUR   -- Execute every N hours
DAY    -- Execute every N days
WEEK   -- Execute every N weeks
MONTH  -- Execute every N months
```

## Model Details

### User

The central identity model. Supports both credential-based (email/password) and OAuth (Google) authentication.

| Field | Purpose |
|-------|---------|
| `hashedPassword` | argon2id hash; null for OAuth-only users |
| `role` | USER or ADMIN; controls access to admin routes |
| `isActive` | Admin can deactivate accounts without deleting them |
| `failedLogins` | Counter for account lockout (resets on successful login) |
| `lockedUntil` | Timestamp; account is locked until this time |
| `passwordChangedAt` | Used to force re-authentication after password change |
| `stripeCustomerId` | Stripe customer ID for billing (unique, nullable) |
| `subscriptionPlan` | Current plan: FREE, BASIC, or PRO (default FREE) |

### Account

NextAuth adapter model for OAuth providers. Links external provider accounts (Google) to internal User records. The `@@unique([provider, providerAccountId])` constraint prevents duplicate provider links.

### UserSession

Database-backed sessions (not JWT). Enables the "Active Sessions" UI where users can view and terminate sessions.

| Field | Purpose |
|-------|---------|
| `userAgent` | Browser/device info shown in session management UI |
| `ipAddress` | Location info for session identification |
| `expires` | Absolute session timeout (default 24h) |

See [ADR-007](../adr/007-database-sessions-over-jwt.md) for why database sessions were chosen over JWT.

### Conversation

Chat conversations with soft-delete support.

| Field | Purpose |
|-------|---------|
| `status` | ACTIVE/ARCHIVED/DELETED -- soft delete pattern |
| `pinned` | User can pin important conversations to the top |

Key indexes:
- `(userId, status, updatedAt DESC)` -- main listing query
- `(userId, pinned, updatedAt DESC)` -- pinned conversations view

See [ADR-005](../adr/005-soft-delete-conversations.md) for the soft-delete decision.

### Message

Individual messages within a conversation.

| Field | Purpose |
|-------|---------|
| `role` | "user", "assistant", "system", or "tool" |
| `content` | Message text content |
| `toolCalls` | JSON array of tool call objects when assistant invokes tools |
| `toolResults` | JSON results from Composio tool executions |
| `tokenCount` | Token usage tracking per message |

### UserConnection

Tracks which third-party apps a user has connected via Composio OAuth.

| Field | Purpose |
|-------|---------|
| `toolkitSlug` | Composio toolkit identifier (e.g., "gmail", "github") |
| `composioAccountId` | Composio's internal connected account ID |
| `status` | "pending", "active", "expired", or "revoked" |

The `@@unique([userId, toolkitSlug])` constraint ensures a user can only have one connection per toolkit.

### ToolkitConfig

Admin-managed configuration for which toolkits are available to users.

| Field | Purpose |
|-------|---------|
| `slug` | Composio toolkit slug (unique identifier) |
| `enabled` | Admin toggle -- users can only connect enabled toolkits |
| `category` | Grouping: "communication", "dev_tools", "productivity", etc. |

### Workflow

Scheduled AI tasks that execute on a recurring basis with persistent conversation history.

| Field | Purpose |
|-------|---------|
| `prompt` | The instruction text sent to Claude on each execution |
| `intervalValue` | Numeric interval (e.g., 1, 6, 24) |
| `intervalUnit` | HOUR, DAY, WEEK, or MONTH |
| `status` | ACTIVE, PAUSED, or DELETED (soft-delete) |
| `conversationId` | Links to a persistent Conversation for history across executions |
| `nextRunAt` | When the workflow should next execute |
| `lastRunAt` | When the workflow last executed |

Key indexes:
- `(status, nextRunAt)` -- cron query for due workflows
- `(userId, status)` -- user's workflow listing

### WorkflowExecution

Records each execution of a workflow for audit and debugging.

| Field | Purpose |
|-------|---------|
| `workflowId` | FK to parent Workflow |
| `conversationId` | The conversation used for this execution |
| `status` | "pending", "success", or "failed" |
| `error` | Error message if execution failed (Text, nullable) |
| `startedAt` | When execution began |
| `completedAt` | When execution finished (null if still running) |

Key index:
- `(workflowId, startedAt DESC)` -- recent executions for a workflow

### Subscription

Syncs Stripe subscription state with the local database.

| Field | Purpose |
|-------|---------|
| `userId` | One subscription per user (unique FK) |
| `stripeSubscriptionId` | Stripe's subscription ID (unique) |
| `stripePriceId` | Which Stripe price the user is on |
| `status` | "active", "past_due", "canceled", "incomplete", or "trialing" |
| `currentPeriodStart` | Billing period start date |
| `currentPeriodEnd` | Billing period end date |
| `cancelAtPeriodEnd` | Whether the subscription will cancel at period end |

### TokenUsage

Tracks monthly token consumption per user, split by source (chat vs workflow).

| Field | Purpose |
|-------|---------|
| `userId` | FK to User |
| `year` | Calendar year (e.g., 2025) |
| `month` | Calendar month (1-12) |
| `source` | CHAT or WORKFLOW -- enables per-source analytics |
| `inputTokens` | Cumulative input tokens (BigInt) |
| `outputTokens` | Cumulative output tokens (BigInt) |
| `totalTokens` | Cumulative total tokens (BigInt) |

The `@@unique([userId, year, month, source])` constraint enables atomic upserts (increment if exists, create if not).

### AuditLog

Append-only security audit trail. Records all security-relevant events.

| Field | Purpose |
|-------|---------|
| `userId` | Nullable -- null for unauthenticated events (e.g., failed login) |
| `action` | Event type (LOGIN_SUCCESS, PASSWORD_CHANGED, etc.) |
| `resource` | What was affected (e.g., "conversation:abc123") |
| `metadata` | Additional JSON context (never contains secrets) |

Sensitive data (passwords, tokens, API keys) is never stored in audit log metadata.

### PasswordResetToken

Separate from VerificationToken for clarity and different expiration policies.

| Field | Purpose |
|-------|---------|
| `used` | Prevents token reuse after successful reset |
| `expires` | Short-lived (typically 1 hour) |

### VerificationToken

Standard NextAuth verification token model for email verification flows.

## Schema Design Decisions

| Decision | Rationale |
|----------|-----------|
| Soft delete for conversations | Audit trail + admin recovery. See [ADR-005](../adr/005-soft-delete-conversations.md) |
| Database sessions over JWT | Server-side invalidation, session listing UI. See [ADR-007](../adr/007-database-sessions-over-jwt.md) |
| Separate PasswordResetToken model | Different lifecycle and security requirements than VerificationToken |
| JSON fields for toolCalls/toolResults | Flexible schema for varying tool call structures |
| Append-only AuditLog | Immutable audit trail; `onDelete: SetNull` on User FK preserves logs after user deletion |
| cuid() for IDs | URL-safe, collision-resistant, sortable by creation time |
| Composite indexes | Optimized for the most common query patterns (user-scoped, status-filtered, time-sorted) |
| BigInt for token counts | Token counts can exceed JavaScript's `Number.MAX_SAFE_INTEGER` over time; BigInt ensures precision |
| Composite unique on TokenUsage | `(userId, year, month, source)` enables atomic upserts for concurrent increment operations |
| Persistent workflow conversations | Workflows reuse a single conversationId across executions, giving the AI full history context |
| Stripe subscription sync via upsert | Webhooks may arrive out of order; upsert pattern ensures idempotent state sync |

## Related Documentation

- [Architecture Overview](overview.md)
- [Repository Pattern](repository-pattern.md)
- [Database Setup](../setup/database-setup.md)
