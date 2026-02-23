# Rollback Runbook

How to revert a bad deployment or database migration.

## Vercel Deployment Rollback

### Option 1: Revert via Vercel Dashboard (Fastest)

1. Go to the [Vercel Dashboard](https://vercel.com/dashboard)
2. Select the AssistFlow project
3. Go to the **Deployments** tab
4. Find the last known-good deployment
5. Click the three-dot menu on that deployment
6. Select **Promote to Production**

This immediately routes all production traffic to the previous deployment. No code changes needed.

### Option 2: Revert via Git

```bash
# Identify the bad commit
git log --oneline -10

# Revert the bad commit
git revert <bad-commit-sha>

# Push to main -- Vercel will auto-deploy the revert
git push origin main
```

### Option 3: Revert via Vercel CLI

```bash
# List recent deployments
vercel ls

# Promote a specific deployment to production
vercel promote <deployment-url>
```

### Post-Rollback Verification

After rolling back, verify:

- [ ] Application loads at the production URL
- [ ] Login works
- [ ] Chat functionality works
- [ ] No errors in Vercel function logs
- [ ] Monitor error rates for 15-30 minutes

## Database Migration Rollback

Database rollbacks are more complex than application rollbacks because migrations may have altered table structures.

### Before Rolling Back

1. **Assess the damage**: Is the migration the root cause, or is it a code issue?
2. **Check if data was lost**: Some migrations are irreversible (e.g., dropping columns with data)
3. **Check if the migration was partially applied**: If it failed midway, the database may be in an inconsistent state

### Option 1: Revert Migration (Prisma)

Prisma does not have a built-in `migrate down` command. To revert a migration:

1. Create a new migration that undoes the changes:

```bash
# Manually write the SQL to undo the migration
# Save it as a new migration file

# Example: if the bad migration added a column
# Create SQL: ALTER TABLE "Conversation" DROP COLUMN "newColumn";
```

2. Apply the reversal:

```bash
npx prisma migrate deploy
```

### Option 2: Restore from Backup

If the migration caused data loss or corruption:

1. Identify the most recent backup before the migration
2. Restore the database from backup:

```bash
# PostgreSQL restore from dump
pg_restore -d assistflow -c backup_file.dump

# Or from SQL dump
psql -d assistflow < backup_file.sql
```

3. Verify data integrity after restore
4. Roll back the application to match the restored schema

### Option 3: Mark Migration as Rolled Back

If you manually fixed the database and need Prisma to recognize the state:

```bash
npx prisma migrate resolve --rolled-back <migration_name>
```

This tells Prisma that the named migration has been rolled back and should not be considered applied.

### Prevention

To minimize the need for migration rollbacks:

1. **Always back up before migrating** (see [data-migration.md](data-migration.md))
2. **Test migrations on a staging database first**
3. **Use additive migrations when possible** (add columns, not remove them)
4. **Deploy code that works with both old and new schema** during the transition
5. **Never run `prisma migrate dev` or `prisma migrate reset` in production**

## Incident Communication

During a rollback:

1. Notify the team immediately that a rollback is in progress
2. Share the reason for the rollback (what broke, what was the symptom)
3. After the rollback, confirm that service is restored
4. Schedule a post-mortem to analyze the root cause

## Related Documentation

- [Deploy Runbook](deploy.md)
- [Data Migration Runbook](data-migration.md)
- [Incident Response Runbook](incident-response.md)
