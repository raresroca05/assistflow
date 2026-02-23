# Auth API Endpoints

## Implementation Notes

Authentication is implemented using **server actions** (not traditional API routes) for login, register, forgot-password, and reset-password. This is the React 19 / Next.js 16 recommended pattern — forms submit directly to server functions using `useActionState`.

The only traditional API route is the password change endpoint, which is called from the settings page.

## Server Actions (form-based)

| Action | File | Description |
|--------|------|-------------|
| `loginAction` | `src/app/(auth)/actions.ts` | Authenticate with email/password via NextAuth |
| `registerAction` | `src/app/(auth)/actions.ts` | Register a new user account |
| `forgotPasswordAction` | `src/app/(auth)/actions.ts` | Request a password reset token |
| `resetPasswordAction` | `src/app/(auth)/actions.ts` | Reset password using token from email |
| `googleSignInAction` | `src/app/(auth)/actions.ts` | Initiate Google OAuth flow |

## API Routes

| Method | Path | Auth Required | Description |
|--------|------|---------------|-------------|
| `POST` | `/api/auth/change-password` | Yes | Change password (requires current password) |
| `GET/POST` | `/api/auth/[...nextauth]` | — | NextAuth built-in (session, csrf, providers, callbacks) |

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| Login | 5 / 15 min per IP |
| Register | 3 / hour per IP |
| Forgot password | 3 / hour per IP |

## Security Controls

- **Generic error messages**: All auth failures return the same message to prevent user enumeration (ASVS 2.2.2)
- **Account lockout**: 5 failed login attempts triggers a 15-minute lockout (ASVS 2.2.1)
- **Password hashing**: argon2id with memoryCost=65536, timeCost=3, parallelism=4 (ASVS 2.4.1)
- **Database sessions**: Server-side session storage with 24-hour max age (ASVS 3.2.1)
- **Password reset**: Tokens are single-use, expire after 1 hour, and invalidate all sessions on success

## Password Change Flow

1. User submits current password + new password to `POST /api/auth/change-password`
2. Service verifies current password against stored argon2id hash
3. If valid, updates hash, sets `passwordChangedAt`, deletes all other sessions
4. User must re-authenticate on other devices

See [auth-security.md](../security/auth-security.md) for full security controls.
