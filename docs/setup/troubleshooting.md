# Troubleshooting

Common setup issues and their solutions.

## Database Connection Issues

### Error: `Can't reach database server at localhost:5432`

**Cause:** PostgreSQL is not running or not listening on the expected port.

**Fix:**

```bash
# macOS (Homebrew)
brew services start postgresql@15

# Ubuntu / Debian
sudo systemctl start postgresql

# Docker
docker start assistflow-db
```

Verify PostgreSQL is running:

```bash
pg_isready
# Should output: /tmp:5432 - accepting connections
```

### Error: `database "assistflow" does not exist`

**Cause:** The database has not been created yet.

**Fix:**

```bash
createdb assistflow
```

Or with Docker:

```bash
docker exec -it assistflow-db psql -U assistflow -c "CREATE DATABASE assistflow;"
```

### Error: `password authentication failed for user "..."`

**Cause:** The credentials in `DATABASE_URL` do not match the PostgreSQL user.

**Fix:**

1. Check your `DATABASE_URL` in `.env.local`
2. Verify the user exists and the password is correct:

```bash
psql -U your_user -d assistflow
```

3. If using Docker, the user/password are set by `POSTGRES_USER` and `POSTGRES_PASSWORD` when the container was created.

## Migration Errors

### Error: `P3009: migrate found failed migrations`

**Cause:** A previous migration failed partway through and left the database in an inconsistent state.

**Fix (development only):**

```bash
# Reset the database entirely (WARNING: deletes all data)
npx prisma migrate reset
```

If you cannot reset (e.g., important test data), manually fix the migration state:

```bash
npx prisma migrate resolve --rolled-back <migration_name>
```

### Error: `P1001: Can't reach database server`

Same as the database connection issue above. Ensure PostgreSQL is running before running migrations.

### Error: `P3014: Prisma Migrate could not create the shadow database`

**Cause:** The database user does not have permission to create databases.

**Fix:**

```bash
# Grant createdb permission to your user
psql -c "ALTER USER your_user CREATEDB;"
```

Or use a superuser for local development.

## argon2 Compilation Errors

### Error: `node-gyp rebuild failed` or `cannot find module 'argon2'`

**Cause:** The `argon2` package requires a native C++ addon to be compiled. This can fail if build tools are missing.

**Fix (macOS):**

```bash
# Install Xcode command-line tools
xcode-select --install
```

**Fix (Ubuntu / Debian):**

```bash
sudo apt install build-essential python3
```

**Fix (general):**

Ensure you have a working C++ compiler and Python 3 installed. `node-gyp` (used by `argon2`) requires:

- Python >= 3.6
- A C/C++ compiler (gcc, clang, or MSVC)
- make

If the issue persists, try clearing the npm cache:

```bash
rm -rf node_modules
npm cache clean --force
npm install
```

## NextAuth / Authentication Issues

### Error: `[next-auth][error][NO_SECRET]`

**Cause:** `NEXTAUTH_SECRET` is not set in `.env.local`.

**Fix:**

Generate a secret and add it to `.env.local`:

```bash
openssl rand -base64 64
```

```env
NEXTAUTH_SECRET="paste_the_generated_value_here"
```

### Error: Login always fails with "Invalid email or password"

**Possible causes:**

1. The seed script has not been run (no admin user exists)
2. The password hash is corrupted
3. The `argon2` library is not installed correctly

**Fix:**

```bash
# Re-run the seed script
npx prisma db seed

# Verify the user exists
npx prisma studio
# Open the User table and check for admin@assistflow.local
```

### Error: Google OAuth callback fails

**Cause:** The redirect URI in Google Cloud Console does not match.

**Fix:**

In the Google Cloud Console, ensure the authorized redirect URI is exactly:

```
http://localhost:3000/api/auth/callback/google
```

For production, it would be:

```
https://your-domain.com/api/auth/callback/google
```

## Composio Integration Issues

### Error: `Invalid API key` from Composio

**Cause:** The `COMPOSIO_API_KEY` is incorrect or expired.

**Fix:**

1. Log in to [platform.composio.dev](https://platform.composio.dev)
2. Navigate to Settings / API Keys
3. Verify the key matches what is in `.env.local`
4. If in doubt, generate a new key

### OAuth connection hangs or fails

**Cause:** The Composio toolkit may not be enabled, or the OAuth app configuration may be incomplete.

**Fix:**

1. Ensure the toolkit is enabled in the admin dashboard (`/admin/toolkits`)
2. Check the Composio dashboard for any error logs on the integration
3. Some toolkits require additional configuration (e.g., custom OAuth app for GitHub)

## General Issues

### Port 3000 already in use

**Fix:**

```bash
# Find and kill the process using port 3000
lsof -i :3000
kill -9 <PID>

# Or start on a different port
npm run dev -- -p 3001
```

### TypeScript errors after pulling new changes

**Fix:**

```bash
# Regenerate Prisma client (schema may have changed)
npx prisma generate

# Clear Next.js cache
rm -rf .next

# Reinstall dependencies (package.json may have changed)
npm install
```

### `Module not found` errors

**Cause:** Dependencies are out of date or `node_modules` is corrupted.

**Fix:**

```bash
rm -rf node_modules .next
npm install
```

## Still stuck?

1. Check the project [Architecture Decision Records](../adr/) for context on why certain choices were made
2. Search existing issues in the repository
3. Ask in the project's communication channel with:
   - Your operating system and version
   - Node.js version (`node -v`)
   - The exact error message
   - Steps to reproduce
