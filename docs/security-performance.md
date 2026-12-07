# MoodMusic — security and performance pass

Scope: the mood path, journal privacy, owner Studio, and account lifecycle.

## Privacy and on-device inference

- The MediaPipe WASM runtime and face model load from a CDN, but inference happens in the browser; no video frame is uploaded.
- Camera reads are throttled to at most one journal write every 30 seconds on both client and server.
- Journal reads and writes are scoped to the signed-in listener; guests are rejected.

## Authentication and authorization

- JWT in an httpOnly, `SameSite=Lax` cookie (`Secure` in production); bcryptjs hashing.
- Logout blacklists the session cookie; a `tokenVersion` claim revokes all sessions on password change.
- Password reset links do not reveal whether an account exists.
- Account export and deletion require a fresh password confirmation.
- The shared demo room is opened via `POST /api/auth/demo` and never exposes a password.
- The Studio route is session-gated and can be reserved to `STUDIO_EMAIL`.

## Rate limits and input validation

- Rate-limit counters are stored in MongoDB with a TTL index, so windows hold across API instances.
- Separate limiters for auth, demo entry, account changes, mood writes, and uploads.
- Studio uploads validate MP3-only, 15 MB maximum, a valid mood, an ID3 title, and embedded cover art.
- Invalid mood writes are rejected at the API boundary.

## Data and caches

- Mood and library reads use a 30-second TTL cache in MongoDB; uploads invalidate the cached queues.
- `/health` reports cache size, hits, misses, and hit rate.
- Stories of state are explicit: journal entries record source (`camera` or `manual`) and timestamp.

## Performance

Frontend build output:

| Bundle | Size | Gzip |
|---|---:|---:|
| Main entry | 436.42 kB | 138.39 kB |
| MediaPipe vision bundle | 136.71 kB | 40.87 kB |
| Global CSS | 114.54 kB | 18.23 kB |
| Studio route | 5.36 kB | 2.01 kB |

The vision bundle loads for the camera path; the room works without it.

## Cold start

The Render API sleeps on the free plan; the first request after idle may take a moment. Warm the API before a live review. The demo login seeds idempotently.

## Findings

- **No critical privacy or authorization gap found** on the reviewed path; journal scoping, throttling, and account controls are covered by tests.
- The cache is shared through MongoDB, which is also the rate-limit store — one more dependency on database latency.
- Next step: add a calibration screen so listeners can correct a misread mood, and a digest email from the journal.

## Verification commands

```bash
cd backend && npm test
cd frontend && npm run build && npm run lint
```

## Live LCP check

Measured on the live site at 1440x900, warm: LCP 1.64 s - inside the 2.5 s threshold.
