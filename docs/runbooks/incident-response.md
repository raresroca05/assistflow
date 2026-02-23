# Incident Response Runbook

What to do when things break. Each section covers a specific failure scenario with diagnosis steps and remediation.

## General Incident Process

1. **Detect**: Identify the symptom (alerts, user reports, monitoring)
2. **Assess**: Determine severity and scope
3. **Communicate**: Notify the team; update status page if applicable
4. **Mitigate**: Apply the quickest fix to restore service
5. **Resolve**: Apply the proper fix
6. **Review**: Conduct a post-mortem

## Scenario: API is Down (HTTP 500 errors)

### Symptoms

- Users see "An unexpected error occurred" messages
- Vercel function logs show 500 errors
- Application partially or fully unresponsive

### Diagnosis

1. Check Vercel function logs for error details:
   - Go to Vercel Dashboard > Project > Functions tab
   - Look for recent errors with stack traces

2. Check if the issue is specific to certain endpoints or all endpoints

3. Check recent deployments:
   - Was a deploy pushed recently? The new code may have a bug.

### Remediation

- **If caused by a bad deploy**: Roll back immediately (see [rollback.md](rollback.md))
- **If caused by a transient error**: Vercel serverless functions auto-recover; monitor for resolution
- **If caused by dependency failure**: Check external service status (Anthropic, Composio, database)

## Scenario: Database Unreachable

### Symptoms

- All authenticated features fail
- Login fails
- Vercel logs show `P1001: Can't reach database server`
- API returns 500 errors for all database-dependent endpoints

### Diagnosis

1. Check database provider status (e.g., Supabase, Neon, AWS RDS status page)
2. Verify `DATABASE_URL` in Vercel environment variables is correct
3. Check if the database has hit connection limits
4. Check if the database requires a restart or is undergoing maintenance

### Remediation

- **Connection limit exceeded**: Scale up the database or add connection pooling (e.g., PgBouncer, Prisma Accelerate)
- **Provider outage**: Wait for provider resolution; communicate downtime to users
- **Credential issue**: Verify and update `DATABASE_URL` in Vercel environment variables; redeploy
- **Network issue**: Check if the database's IP allowlist includes Vercel's IP ranges

### Prevention

- Use connection pooling in production
- Set up database monitoring and alerts
- Maintain a read replica for critical queries if needed

## Scenario: Rate Limiter Blocks Legitimate Users

### Symptoms

- Users report "Too many requests" errors during normal usage
- 429 responses in logs for legitimate user activity
- Audit log shows `RATE_LIMIT_EXCEEDED` events for many users

### Diagnosis

1. Check if rate limits are misconfigured (too aggressive)
2. Check if Redis (Upstash) is experiencing issues
3. Check if a specific IP or user is causing disproportionate traffic
4. Verify that rate limit identifiers are correct (per-user, not per-deployment)

### Remediation

- **Rate limits too aggressive**: Temporarily increase limits via environment variables or code change and redeploy
- **Redis down**: If using Upstash Redis, check Upstash status; the in-memory fallback may not work in serverless (each function invocation has its own memory)
- **Single bad actor**: Block the specific IP at the infrastructure level (CDN/WAF)
- **Identifier issue**: Ensure rate limits use the correct identifier (user ID for authenticated endpoints, IP for unauthenticated)

### Temporary Override

If legitimate users are blocked and you need an immediate fix:

1. Increase rate limits in the code
2. Push a hotfix deployment
3. Investigate the root cause after service is restored

## Scenario: Composio Outage

### Symptoms

- Users cannot connect new apps on the `/connections` page
- Tool calls in chat fail (AI says it cannot execute actions)
- Composio API returns errors or times out
- Audit log shows `TOOL_EXECUTION_FAILED` events

### Diagnosis

1. Check Composio's status page
2. Check Vercel function logs for Composio-specific errors
3. Test the Composio API directly (if possible)

### Remediation

- **Composio is down**: Composio tool calls will fail; chat still works for conversation-only use
- **API key issue**: Verify `COMPOSIO_API_KEY` in environment variables
- **Rate limited by Composio**: Check Composio dashboard for usage limits

### User Communication

- Inform users that third-party integrations are temporarily unavailable
- Chat continues to work for general AI conversation (without tool calls)
- Previously connected apps are not affected (connections are stored in our database)

## Scenario: Anthropic API Outage

### Symptoms

- Chat messages fail to get AI responses
- SSE streams fail or return errors
- Vercel logs show Anthropic API errors

### Diagnosis

1. Check [Anthropic's status page](https://status.anthropic.com)
2. Check if the API key has been revoked or billing limits reached
3. Test the Anthropic API directly

### Remediation

- **Anthropic is down**: Chat is fully unavailable; inform users
- **Billing limit**: Add credits at [console.anthropic.com](https://console.anthropic.com)
- **API key revoked**: Generate a new key and update `ANTHROPIC_API_KEY`

## Scenario: Security Incident (Suspected Breach)

### Symptoms

- Unusual audit log entries (mass login attempts, unauthorized admin access)
- Users report unauthorized activity in their accounts
- External notification of compromised credentials

### Immediate Actions

1. **Do NOT delete evidence** -- preserve all logs and database state
2. Rotate all secrets:
   - `NEXTAUTH_SECRET` (invalidates all sessions)
   - `ANTHROPIC_API_KEY`
   - `COMPOSIO_API_KEY`
   - Database credentials
3. Review audit logs for the scope of the incident:
   - Which accounts were affected?
   - What data was accessed?
   - What actions were taken?
4. Force logout all users (delete all sessions from the database)
5. If specific accounts are compromised, deactivate them (`isActive: false`)
6. Notify affected users

### Post-Incident

1. Conduct a thorough investigation
2. Document findings in an incident report
3. Implement additional controls to prevent recurrence
4. Notify authorities if required by regulation (e.g., GDPR)

## Post-Incident Review Template

After any incident, document:

1. **Timeline**: When was it detected? When was it resolved?
2. **Impact**: How many users affected? What features were down?
3. **Root cause**: What caused the incident?
4. **Resolution**: What was done to fix it?
5. **Prevention**: What changes will prevent recurrence?
6. **Action items**: Specific tasks with owners and deadlines

## Related Documentation

- [Deploy Runbook](deploy.md)
- [Rollback Runbook](rollback.md)
- [Data Migration Runbook](data-migration.md)
- [Security Threat Model](../security/threat-model.md)
