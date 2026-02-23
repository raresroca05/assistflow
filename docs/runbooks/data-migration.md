# Data Migration Runbook

How to safely run database migrations in production.

## Key Rules

- **Never** run `prisma migrate dev` in production (it resets the database if migrations diverge)
- **Never** run `prisma migrate reset` in production (it drops all data)
- **Always** use `prisma migrate deploy` for production migrations
- **Always** back up the database before running migrations
- **Always** test migrations on a staging environment first

## Pre-Migration Checklist

- [ ] Migration has been tested on a staging database with production-like data
- [ ] Database backup has been created
- [ ] The team has been notified of the migration
- [ ] Rollback plan has been documented for this specific migration
- [ ] Estimated downtime has been communicated (if any)

## Step-by-Step: Production Migration

### 1. Back Up the Database

```bash
# PostgreSQL dump (full database)
pg_dump -Fc -d assistflow -f backup_$(date +%Y%m%d_%H%M%S).dump

# Or SQL format
pg_dump -d assistflow > backup_$(date +%Y%m%d_%H%M%S).sql
```

For managed databases (Supabase, Neon, AWS RDS), use the provider's backup feature:

- **Supabase**: Dashboard > Database > Backups
- **Neon**: Automatic point-in-time recovery
- **AWS RDS**: Create a manual snapshot

### 2. Check Migration Status

```bash
npx prisma migrate status
```

This shows which migrations have been applied and which are pending.

### 3. Review Pending Migrations

Before applying, review the SQL that will be executed:

```bash
# Look at the migration files in prisma/migrations/
ls -la prisma/migrations/

# Read the SQL for each pending migration
cat prisma/migrations/<migration_name>/migration.sql
```

Check for:

- `DROP` statements (irreversible data loss)
- `ALTER COLUMN` with type changes (may fail if data cannot be converted)
- Large table modifications (may lock the table during migration)

### 4. Apply Migrations

```bash
npx prisma migrate deploy
```

This command:

1. Reads all migration files in `prisma/migrations/`
2. Compares against the `_prisma_migrations` table in the database
3. Applies any unapplied migrations in order
4. Does NOT generate new migrations or modify the schema file

### 5. Verify

After migration:

```bash
# Check that all migrations are applied
npx prisma migrate status

# Verify the schema is correct
npx prisma db pull --print
```

Test critical paths:

- [ ] Users can log in
- [ ] Chat functionality works
- [ ] History loads correctly
- [ ] Admin dashboard functions

### 6. Deploy the Application

If the migration adds new columns or tables that the application code expects, deploy the application code after the migration:

```bash
# Vercel auto-deploys on push to main
git push origin main

# Or manually trigger
vercel --prod
```

## Migration Strategies for Zero-Downtime

### Additive Migrations (Safe)

Adding new columns with defaults, adding new tables, or adding new indexes can be applied while the application is running:

```sql
-- Safe: new column with default
ALTER TABLE "User" ADD COLUMN "preference" TEXT DEFAULT 'default';

-- Safe: new table
CREATE TABLE "NewFeature" (...);

-- Safe: new index (may be slow on large tables)
CREATE INDEX CONCURRENTLY "idx_name" ON "Table" ("column");
```

### Breaking Migrations (Requires Care)

Removing columns, renaming columns, or changing types requires a multi-step approach:

1. **Deploy code that works with both old and new schema**
2. **Apply the migration**
3. **Deploy code that only uses the new schema**
4. **Clean up the old column in a later migration**

Example: Renaming a column

```
Step 1: Add new column, deploy code that writes to both old and new
Step 2: Backfill data from old column to new column
Step 3: Deploy code that reads from new column only
Step 4: Remove old column in a future migration
```

## Handling Migration Failures

### Migration Partially Applied

If a migration fails midway:

1. Check the error message in the migration output
2. Check the database state to see what was applied
3. Fix the issue manually if possible
4. Mark the migration as resolved:

```bash
# If you manually fixed the database to match the migration
npx prisma migrate resolve --applied <migration_name>

# If you reverted the database to before the migration
npx prisma migrate resolve --rolled-back <migration_name>
```

### Reverting a Migration

Prisma does not have a built-in `migrate down` command. To revert:

1. Write a new migration with the reverse SQL
2. Or restore from backup (see [rollback.md](rollback.md))

## Seed Data in Production

The seed script (`npx prisma db seed`) is typically only run during initial setup. If you need to add seed data in production:

1. Create a dedicated migration with `INSERT` statements
2. Or create a one-time script that runs the necessary inserts
3. Never run the full seed script in production (it may create duplicate data or reset existing records)

## Related Documentation

- [Database Setup](../setup/database-setup.md)
- [Deploy Runbook](deploy.md)
- [Rollback Runbook](rollback.md)
