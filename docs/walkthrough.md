# MoodMusic — 90-second walkthrough

**Demo access:** "Enter as demo room" on `/auth` — it opens a real session without exposing a password.

Open [moodmusic.furqankhan.dev](https://moodmusic.furqankhan.dev) beforehand so the free-tier API is awake.

| Time | What to show | What to say |
|---|---|---|
| 0:00–0:10 | The room | “The mood lens runs MediaPipe entirely in the browser — no video frame leaves the device. The WASM runtime and face model come from a CDN; inference is local.” |
| 0:10–0:25 | Detect mood → queue changes | “Blendshapes map to one of five moods. Camera and manual check-ins take the same `selectMood` path, so journal semantics are identical.” |
| 0:25–0:40 | Library → play a track | “Song and library reads go through a 30-second Mongo cache, so a repeated mood switch skips the query. The cache survives a restart and is shared by instances.” |
| 0:40–0:55 | Journal | “Seven days of check-ins, dominant mood, and the last ten entries. Camera reads are throttled to one write per 30 seconds; manual picks record immediately.” |
| 0:55–1:10 | Studio → upload an MP3 | “The protected Studio validates MP3-only, 15 MB, a valid mood, ID3 title, and embedded cover art — and it invalidates the cached queues so the new track appears.” |
| 1:10–1:23 | Settings → export / delete | “Accounts have JSON export and deletion behind a fresh password confirmation. Logout blacklists the cookie; a password change revokes every session.” |
| 1:23–1:30 | Close | “The privacy constraint shaped everything: on-device inference, throttled writes, and a journal only the listener can read.” |

## If asked for the hardest part

Making the camera path honest. The classifier only reports what the blendshapes support, so Angry stays manual; identical moods within 15 seconds collapse locally; and writes are throttled on both client and server. The journal stays truthful instead of becoming a firehose.
