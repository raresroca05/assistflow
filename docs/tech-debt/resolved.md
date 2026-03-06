# Resolved Tech Debt

Previously active tech debt items that have been resolved. Kept for historical reference.

| ID | Severity | Area | Description | Created | Resolved | Fix |
|----|----------|------|-------------|---------|----------|-----|
| TD-001 | Medium | Security | CSP used `unsafe-eval` in all environments; now only used in development mode. Production CSP omits `unsafe-eval`. | 2025-01-15 | 2025-02 | Conditional CSP in `src/middleware.ts` (`isDev` check) |

## Moving items here

When resolving a tech debt item from [current.md](current.md):

1. Remove the row from `current.md`
2. Add it to this table with the **Resolved** date and **Fix** details
3. Include both file changes in the same PR as the fix
