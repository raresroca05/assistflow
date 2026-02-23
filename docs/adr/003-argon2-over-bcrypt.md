# ADR-003: argon2id Over bcrypt for Password Hashing

**Status:** Accepted
**Date:** 2025-01-15
**Author:** AssistFlow Team

## Context

AssistFlow stores user passwords (for credential-based login) and needs a secure hashing algorithm. The choice of password hashing algorithm directly affects our CASA Tier 2 / OWASP ASVS Level 2 compliance.

OWASP ASVS V2.4.1 requires that passwords be stored using an approved one-way key derivation or password hashing function. The OWASP Password Storage Cheat Sheet recommends argon2id as the first choice.

## Decision

Use **argon2id** (via the `argon2` npm package) for password hashing with the following parameters:

- `type`: argon2id (hybrid of argon2i and argon2d)
- `memoryCost`: 65536 (64 MB)
- `timeCost`: 3 (3 iterations)
- `parallelism`: 4

## Consequences

### Positive

- argon2 is the winner of the Password Hashing Competition (PHC, 2015), the most authoritative evaluation of password hashing algorithms
- argon2id is the OWASP-recommended first choice for password storage
- argon2id resists both GPU/ASIC attacks (memory-hard) and side-channel attacks (hybrid mode)
- Memory-hardness makes large-scale offline attacks significantly more expensive than bcrypt
- Directly satisfies ASVS V2.4.1 requirements
- The `argon2` npm package is actively maintained and widely used

### Negative

- Requires a native C++ addon (`node-gyp` compilation), which can cause issues on some systems
- Slightly more complex installation than pure-JavaScript alternatives
- Developers need build tools (C++ compiler, Python) installed for `npm install`
- Higher memory usage per hash operation compared to bcrypt (by design -- this is the security feature)

### Neutral

- Hash verification is slightly slower than bcrypt (by design -- slows down attackers)
- The native addon requirement is documented in the troubleshooting guide

## Alternatives considered

| Alternative | Why rejected |
|-------------|-------------|
| bcrypt | Not memory-hard; vulnerable to GPU/ASIC acceleration; OWASP lists it as acceptable but not recommended first choice |
| scrypt | Memory-hard but less well-studied than argon2; not the PHC winner; less consistent implementations |
| PBKDF2 | Not memory-hard; only recommended by OWASP when argon2/bcrypt/scrypt are unavailable |
| SHA-256 with salt | Not a key derivation function; far too fast for password hashing; trivially crackable |
