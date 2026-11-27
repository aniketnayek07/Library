# Authentication implementation notes

This directory contains the first-party shared-platform authentication
implementation. There is no external identity provider.

## Password hashing

Passwords are hashed with Argon2id using `@node-rs/argon2` (Rust bindings, so no
local C++ toolchain is required):

| Parameter | Value |
| --- | --- |
| Algorithm | Argon2id |
| Memory | 19,456 KiB (19 MiB) |
| Iterations (`timeCost`) | 2 |
| Parallelism | 1 |
| Output length | 32 bytes |

The encoded hash uses the standard `$argon2id$v=19$m=19456,t=2,p=1$...`
format, so parameters are verifiable from each stored hash. The implementation
is in `password.ts`.

## Benchmark

Measured on the development machine used for Phase 10C:

- CPU: Intel Core i3-1005G1 @ 1.20 GHz
- Platform: Windows, x64, 8 GiB RAM
- Node.js 22.11.0
- `@node-rs/argon2` 2.2.2
- 12 hash/verify pairs after module load

| Operation | Average | p95 |
| --- | --- | --- |
| Hash | 16.0 ms | 22.1 ms |
| Verify | 15.2 ms | 17.4 ms |

The settings meet the OWASP Argon2id baseline (19 MiB, 2 iterations, 1 lane) and
keep single-request login latency low on modest hardware. Re-run the benchmark
on the production host before changing parameters or raising concurrency.

## Tokens and sessions

- Access token: HS256 JWT, 15 minutes by default, explicit algorithm allowlist,
  issuer, audience, expiry, subject, and `jti`. The secret must come from the
  backend environment and be at least 256 bits.
- Refresh token: 32 random bytes encoded with the stable session ID. Only a
  SHA-256 hash is stored in `auth_sessions`; the raw token exists only in an
  HttpOnly cookie scoped to `/api/v1/auth`.
- Rotation: every successful refresh replaces the current hash and records the
  previous hash (bounded to the last 8). Reuse outside the 10-second concurrency
  grace window revokes the whole token family; reuse inside it returns
  `409 REFRESH_IN_PROGRESS` so parallel tabs do not revoke a healthy session.
- Idle and absolute expiry are enforced independently, and a MongoDB TTL index
  removes sessions after absolute expiry.
- Refresh and logout require an allowed `Origin` and `X-Foxglove-CSRF: 1`.

## Deferred

Email verification and password reset delivery are not implemented because no
email provider or complete token workflow exists yet. Rate limiting and broader
security headers are deferred to Phase 10G. Access tokens are stateless and
therefore remain valid until their short expiry after logout; only refresh
sessions are revoked server-side.
