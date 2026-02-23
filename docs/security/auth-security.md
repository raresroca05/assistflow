# Authentication Security

This document details the authentication security controls implemented in AssistFlow, aligned with OWASP ASVS Level 2 requirements.

## Password Policy

AssistFlow enforces a password policy that balances security with usability, following OWASP recommendations.

### Requirements

| Rule | Value | ASVS Reference |
|------|-------|----------------|
| Minimum length | 12 characters | ASVS 2.1.1 |
| Maximum length | 128 characters | ASVS 2.1.1 |
| Character requirements | At least one lowercase, one uppercase, one number | Practical strength |
| Special characters | Not required | ASVS 2.1.9 |
| Breached password check | Checked against HaveIBeenPwned API | ASVS 2.1.7 |

### Password Hashing

| Parameter | Value | Rationale |
|-----------|-------|-----------|
| Algorithm | argon2id | PHC winner; OWASP first choice (ASVS 2.4.1) |
| Memory cost | 65536 (64 MB) | Resists GPU/ASIC attacks |
| Time cost | 3 iterations | Balance between security and UX |
| Parallelism | 4 | Matches typical server CPU cores |

See [ADR-003](../adr/003-argon2-over-bcrypt.md) for the full decision rationale.

### Implementation

```typescript
// Password validation schema (src/schemas/auth.schema.ts)
export const passwordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .max(128, "Password must be at most 128 characters")
  .refine(
    (pw) => /[a-z]/.test(pw) && /[A-Z]/.test(pw) && /[0-9]/.test(pw),
    "Password must contain lowercase, uppercase, and a number"
  );

// Password hashing (src/lib/auth-helpers.ts)
export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });
}
```

## Account Lockout

Account lockout prevents brute-force password attacks by temporarily locking accounts after repeated failed login attempts.

### Configuration

| Parameter | Default | Environment Variable |
|-----------|---------|---------------------|
| Failed attempts threshold | 5 | `ACCOUNT_LOCKOUT_THRESHOLD` |
| Lockout duration | 15 minutes | `ACCOUNT_LOCKOUT_DURATION_MINUTES` |

### Behavior

1. Each failed login attempt increments `User.failedLogins`
2. When `failedLogins >= threshold`, `User.lockedUntil` is set to `now + lockout duration`
3. Login attempts against a locked account are rejected (without revealing that the account is locked -- same "Invalid email or password" message)
4. After the lockout period expires, the next login attempt is processed normally
5. A successful login resets `failedLogins` to 0 and clears `lockedUntil`

### Audit Events

| Event | When |
|-------|------|
| `LOGIN_FAILED` | Every failed login attempt (with metadata: email, reason) |
| `ACCOUNT_LOCKED` | When lockout threshold is reached |
| `ACCOUNT_UNLOCKED` | When lockout expires and user logs in successfully |
| `LOGIN_SUCCESS` | Every successful login |

## User Enumeration Prevention

User enumeration attacks try to determine which email addresses have accounts. AssistFlow prevents this with consistent, generic responses.

### Generic Error Messages

| Action | Success Message | Error Message |
|--------|----------------|---------------|
| Login | (redirect to dashboard) | "Invalid email or password" |
| Registration | "If that email is available, you'll receive a confirmation" | Same as success |
| Password reset | "If an account exists with that email, you'll receive a reset link" | Same as success |

### Implementation Rules

- Login MUST return the same error for "user not found" and "wrong password"
- Registration MUST return the same response whether the email is available or already taken
- Password reset MUST return the same response whether the email exists or not
- Response timing should be consistent (hash a dummy password even when user is not found to prevent timing attacks)

## Breached Password Check

During registration, passwords are checked against the HaveIBeenPwned database using the k-anonymity API:

1. SHA-1 hash the password
2. Send only the first 5 characters of the hash to the HaveIBeenPwned API
3. Receive all hashes with the same prefix
4. Check locally if the full hash is in the response
5. If found, reject the password with a message: "This password has appeared in a data breach. Please choose a different password."

This approach never sends the actual password or full hash to the external API.

## Session Security

See [ADR-007](../adr/007-database-sessions-over-jwt.md) for the database sessions decision.

### Session Configuration

| Parameter | Value | ASVS Reference |
|-----------|-------|----------------|
| Strategy | Database sessions | ASVS 3.2.1 |
| Absolute timeout | 24 hours | ASVS 3.3.1 |
| Refresh interval | 15 minutes | -- |
| Cookie: HttpOnly | true | ASVS 3.4.2 |
| Cookie: Secure | true (production) | ASVS 3.4.1 |
| Cookie: SameSite | lax | ASVS 3.4.3 |

### Session Lifecycle

1. **Creation**: New session created on successful login (new session token generated)
2. **Refresh**: Session `expires` updated every 15 minutes on activity
3. **Termination**: Session deleted on logout, password change, or admin deactivation
4. **Expiry**: Sessions past `maxAge` are rejected and cleaned up

### Password Change Session Invalidation

When a user changes their password:

1. The current session is preserved (user stays logged in)
2. All OTHER sessions for that user are deleted from the database
3. `User.passwordChangedAt` is updated
4. An audit event is logged: `PASSWORD_CHANGED`

This ensures that if a password is changed due to compromise, all potentially compromised sessions are terminated immediately.

## OAuth Security (Google)

### Configuration

- Authorization type: `code` (authorization code flow, not implicit)
- Consent: `prompt: "consent"` forces re-consent on each login
- Access type: `offline` (enables refresh tokens)
- Deactivated users cannot sign in via OAuth (checked in `signIn` callback)

### Account Linking

- OAuth accounts are linked to User records via the Account model
- A user can have both a password and a Google account linked
- OAuth-only users have `hashedPassword: null`

## Related Documentation

- [CASA Compliance Checklist](casa-compliance.md)
- [API Security](api-security.md)
- [Threat Model](threat-model.md)
- [ADR-003: argon2 Over bcrypt](../adr/003-argon2-over-bcrypt.md)
- [ADR-007: Database Sessions](../adr/007-database-sessions-over-jwt.md)
