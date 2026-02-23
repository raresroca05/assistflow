# Active Tech Debt

Track technical debt items. Each entry has a severity, owner, and target resolution.

| ID | Severity | Area | Description | Created | Target | Owner |
|----|----------|------|-------------|---------|--------|-------|
| TD-001 | Medium | Security | CSP still uses `unsafe-eval` for development; must be tightened for production | 2025-01-15 | Before launch | -- |
| TD-002 | Low | Chat | No message pagination within a conversation (loads all messages at once) | 2025-01-15 | v1.1 | -- |
| TD-003 | Medium | Composio | No webhook for OAuth completion; relying on polling to detect connection status | 2025-01-15 | v1.1 | -- |
| TD-004 | Low | Admin | Toolkit list is not cached; refetched from database on every admin page load | 2025-01-15 | v1.1 | -- |

## Severity definitions

- **Critical**: Security vulnerability or data loss risk. Fix immediately.
- **High**: Major feature broken or significant performance issue. Fix this sprint.
- **Medium**: Non-ideal implementation that works but should be improved. Fix within 2 sprints.
- **Low**: Nice-to-have improvement. Fix when convenient.

## Adding new items

Add a row to the table above in your PR. Include:

1. **ID**: Increment from the last entry (e.g., TD-005)
2. **Severity**: Critical / High / Medium / Low
3. **Area**: Which part of the system (Security, Chat, Composio, Admin, Auth, etc.)
4. **Description**: What the debt is and why it matters
5. **Created**: Date the item was added
6. **Target**: When it should be resolved (sprint, version, or "Before launch")
7. **Owner**: Who is responsible (leave as "--" if unassigned)

## Resolving items

When a tech debt item is resolved:

1. Remove the row from this table
2. Add it to [resolved.md](resolved.md) with the fix PR number and resolution date
3. Include both file changes in the same PR as the fix
