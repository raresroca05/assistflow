# Data Model

AssistFlow uses PostgreSQL with Prisma ORM. The schema defines 10 models covering authentication, conversations, integrations, and auditing.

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
| createdAt         |              | (provider,                |
| updatedAt         |              |  providerAccountId) UQ    |
+-------------------+                                          |
  |    |    |    |                                              |
  |    |    |    +----------------------------------------------+
  |    |    |
  |    |    +-------------------------------------------+
  |    |                                                |
  |    v                                                v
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

## Related Documentation

- [Architecture Overview](overview.md)
- [Repository Pattern](repository-pattern.md)
- [Database Setup](../setup/database-setup.md)
