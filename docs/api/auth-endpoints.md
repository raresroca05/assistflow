# Auth API Endpoints

> **Status:** Endpoints will be fully documented when the `feature/auth` PR is merged.

## Planned Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/auth/register` | Register a new user account |
| `POST` | `/api/auth/login` | Authenticate with email/password |
| `POST` | `/api/auth/logout` | End the current session |
| `GET` | `/api/auth/session` | Get the current session (NextAuth built-in) |
| `POST` | `/api/auth/forgot-password` | Request a password reset email |
| `POST` | `/api/auth/reset-password` | Reset password with token |
| `GET/POST` | `/api/auth/callback/google` | Google OAuth callback (NextAuth built-in) |

## Authentication

All auth endpoints are public (no session required), except `/api/auth/logout` and `/api/auth/session`.

## Rate Limits

| Endpoint | Limit |
|----------|-------|
| `POST /api/auth/login` | 5 / 15 min per IP |
| `POST /api/auth/register` | 3 / hour per IP |
| `POST /api/auth/forgot-password` | 3 / hour per IP |

## Notes

- Registration and login errors use generic messages to prevent user enumeration
- See [auth-security.md](../security/auth-security.md) for detailed security controls
