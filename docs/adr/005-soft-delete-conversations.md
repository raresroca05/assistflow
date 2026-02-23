# ADR-005: Soft Delete for Conversations

**Status:** Accepted
**Date:** 2025-01-15
**Author:** AssistFlow Team

## Context

Users need the ability to delete conversations they no longer want. However, we also need:

- An audit trail for compliance and security investigations
- The ability for admins to recover accidentally deleted conversations
- A way for users to archive conversations without permanently losing them
- Data that supports analytics and usage reporting

We need to decide between hard delete (removing rows from the database) and soft delete (marking rows as deleted while keeping the data).

## Decision

Use **soft delete with a status enum** (`ConversationStatus: ACTIVE | ARCHIVED | DELETED`) instead of hard deleting conversation records.

When a user "deletes" a conversation:

1. The conversation's `status` is set to `DELETED`
2. The conversation disappears from the user's view
3. The conversation and its messages remain in the database
4. Admins can see and recover deleted conversations
5. A periodic cleanup job can permanently remove very old `DELETED` records

## Consequences

### Positive

- Full audit trail preserved for security investigations
- Admins can recover accidentally deleted conversations
- Users can archive conversations (set to `ARCHIVED`) and restore them later
- Data is available for analytics and usage metrics
- No risk of cascade-deleting messages and tool call history
- Simpler to implement than hard delete with a separate archive table

### Negative

- All queries must filter by status (easy to forget -- enforce via repository pattern)
- Database storage grows over time with deleted records
- Need to implement a periodic cleanup job for truly old `DELETED` records
- Slightly more complex queries than simple existence checks

### Neutral

- The repository layer handles status filtering by default, so services and routes do not need to worry about it
- Users see the same behavior as hard delete (conversations disappear from their view)
- GDPR "right to erasure" requests require a separate hard-delete path for complete data removal

## Alternatives considered

| Alternative | Why rejected |
|-------------|-------------|
| Hard delete | Loses audit trail; no recovery option; cascade deletes messages permanently |
| Soft delete with boolean `isDeleted` flag | Does not support the ARCHIVED state; less expressive than an enum |
| Separate archive table | More complex to implement; requires moving data between tables; harder to query |
| Hard delete + audit log backup | Audit log alone does not contain full message content; cannot restore conversations |
