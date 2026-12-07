# MoodMusic — case study

**Live:** [moodmusic.furqankhan.dev](https://moodmusic.furqankhan.dev) · **Source:** [github.com/fk219/mood-music](https://github.com/fk219/mood-music) · **CI:** [ci.yml](https://github.com/fk219/mood-music/actions/workflows/ci.yml)

![Architecture](architecture.svg)

| Proof | Where |
|---|---|
| Live room | https://moodmusic.furqankhan.dev |
| Demo access | "Enter as demo room" on `/auth`; `POST /api/auth/demo` opens a real session without exposing a password |
| Tests | 25 API tests (node:test) + Playwright flows |
| CI | https://github.com/fk219/mood-music/actions/workflows/ci.yml |

## Problem

Music apps start with a genre. MoodMusic starts with a reading: an on-device face model classifies an expression into one of five moods, a manual check-in covers the camera-shy, and the room builds a queue to match. Every check-in belongs to a signed-in listener in a private seven-day journal, and a protected Studio lets the owner grow the catalog with tagged MP3s. The privacy constraint is absolute: no video frame leaves the device.

## Constraints

- On-device inference only — the MediaPipe WASM runtime and face model come from a CDN, but no frame is uploaded.
- A mood with no tracks must fall back to the neutral set rather than leaving an empty room.
- Camera reads are throttled to at most one journal write every 30 seconds; manual picks record immediately.
- The shared demo room must not expose a password.
- Account deletion and JSON export are required account controls.
- Free-tier hosting: Express API on Render, SPA on Vercel, MongoDB Atlas.

## Architecture

- **Mood lens:** MediaPipe Tasks Vision `FaceLandmarker` with one face, expression blendshapes, GPU delegate. `classifyExpression` maps blendshapes to a mood; the same `selectMood` path serves camera and manual input.
- **Throttle:** camera reads are written to the journal at most once every 30 seconds on client and server; a local mood trail collapses identical moods repeated within 15 seconds.
- **Queue:** a mood pick fetches `/api/song?mood=...`, orders the queue, autoplays, and updates the room theme. Shuffle, auto-advance, prev/next wrap, seek, volume, mute, and 0.75×–1.5× speeds.
- **Journal:** seven-day UTC window, stacked bars, per-day totals, dominant mood, and the last ten check-ins, each recording source (`camera` or `manual`).
- **Caches:** mood and library reads use a 30-second TTL cache stored in MongoDB, so a repeated mood switch avoids the song query and the cache survives restarts; an upload invalidates the cached queues.
- **Rate limits:** counters live in MongoDB with a TTL index, so limits are shared across instances instead of resetting per process.
- **Studio:** protected route (optionally reserved to `STUDIO_EMAIL`); MP3-only, 15 MB cap, valid mood, ID3 title, embedded cover art; uploads require a session.
- **Auth:** JWT in an httpOnly, `SameSite=Lax`, `Secure` cookie; bcryptjs hashing; logout blacklists the token; a `tokenVersion` claim revokes all sessions on password change.

## Failure handling

1. **Camera denied or broken:** explicit permission and error guidance with retry; the manual check-in covers the same path.
2. **Empty mood:** the API falls back to the neutral set and the player says so.
3. **Cache outage:** reads fall through to the database; `/health` reports cache size, hits, misses, and hit rate.
4. **Password compromise:** password change increments `tokenVersion` and revokes every session.
5. **Verification abuse:** links are single-use; expired links are rejected.
6. **Account lifecycle:** export and deletion require a fresh password confirmation.

## Tests and evidence

- **25 API tests**: health/cache stats, registration and validation, end-to-end private mood flow, guest rejection, demo login (no password exposed), public song/library reads, cache fallback, throttle behavior, invalid mood writes, logout blacklist, Mongo rate-limit counters, verification (send/link/expiry), password reset and revocation, account export/deletion, journal scoping.
- Playwright flows cover the room and journal.
- `npm test` in `backend/`; `npm run build` and `npm run lint` in `frontend/`.

## Trade-offs

- **Blendshape classifier, not a semantic model.** It reads Neutral, Happy, Sad, or Surprised reliably; Angry stays manual. The classifier is honest about what it sees.
- **Deterministic caching in Mongo.** One fewer service to run; bounded by database throughput.
- **Catalog stored in the app, not a streaming API.** Playback is real but the catalog is the owner's; no licensing claims.
- **30-second camera throttle.** One journal row per genuine mood change rather than a firehose.
- **Manual check-in covers the camera-shy.** Same `selectMood` path, so the journal semantics stay identical.

## What I would change next

- Add a background job to transcode/copy uploads to ImageKit variants for faster first play.
- Add a weekly digest email from the journal.
- Add multi-instance cache invalidation tests against a second API process.
- Add a calibration screen so listeners can correct a misread mood.

## Review path

Use the [90-second walkthrough](walkthrough.md) and the [security and performance pass](security-performance.md).
