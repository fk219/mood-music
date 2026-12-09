# Hyperframes Composition Brief: MoodMusic

## Objective
Create a short launch-style brag video for MoodMusic with voiceover and captions.

## Output
- Composition directory: `E:\FKodeLabs\Portfolio Projects\MoodMusic\brag-output\composition\`
- Rendered video: `E:\FKodeLabs\Portfolio Projects\MoodMusic\brag-output\brag.mp4`
- Format: landscape — 1920×1080
- Duration: ~20.2s (flex to VO; never past 25s)

## Source Material
- Project root: `E:\FKodeLabs\Portfolio Projects\MoodMusic`
- Primary files read: `README.md`, `docs/case-study.md`, `frontend/src/features/shared/styles/_tokens.scss`
- Product name: MoodMusic
- Tagline / strongest claim: "Read the face. Keep the frame." — on-device inference; no video frame leaves the device
- Key UI or visual moment to recreate: the blendshape bars collapsing into a mood chip; the 7-day journal
- Copy that must appear verbatim:
  - "CALM"
  - "1 journal write / 30s"
  - "A room that reads the room."

## Creative Direction
- Tone preset: polished
- Creative direction: a listening room at dusk — aubergine, bone, apricot light, mint reads
- Interpretation: warm and calm; the technology is quiet, the privacy is loud
- Angle: on-device inference; the journal proves the trail
- Hook: "Read the face. Keep the frame."
- Outro: "MoodMusic. A room that reads the room."
- Avoid: webcam-spam clichés, medical claims, invented metrics

## Visual Identity
- Background: #1b1424; deep #130e1a; plum #2a1f36
- Text: #f5efe6; muted #a79bb5
- Accent: #f2a65a (apricot), #7fd1ae (mint)
- Fonts: Playfair Display (display), Inter (body), IBM Plex Mono (data)
- Visual references: face-crop card, mood chip, queue rows, stacked journal bars

## Storyboard
1. Hook — 3.2s — scan rectangle; "Read the face." / "Keep the frame."
2. The read — 4.6s — blendshape bars; CALM chip; throttle note
3. The queue — 4.4s — track rows; theme shift; autoplay
4. The journal — 4.6s — 7-day stacked bars; manual check-in chip
5. Outro — 3.0s — "MoodMusic." / "A room that reads the room."

## Audio
- Audio role: warm dusk-cafe bed
- Audio arc: warm → payoff → settling → reflective → fade
- Music: `assets/music/happy-beats-business-moves-vol-9-by-ende-dot-app.mp3`
- Music treatment: volume ~0.10, fade out last 1.5s
- Music cue guidance: detect via `npx hyperframes beats`; lock the mood flip and the bar growth
- Audio-reactive treatment: none
- Audio-coupled moments:
  - Scene 1 — scan tick
  - Scene 2 — flip on mood
  - Scene 3 — tick per row
  - Scene 4 — tick per day
  - Scene 5 — low landing
- SFX selection guidance: soft ticks; one flip
- SFX analysis guidance: brag skill `assets/sfx/sfx-analysis.md`
- Audio files: music → `composition/assets/music/`; VO → `composition/assets/voiceover.wav`

## Voiceover
- Enabled. `af_heart` via `npx hyperframes tts`; script in brag-plan.md

## Captions
- Five drops bottom-left synced to VO (text in brag-plan.md § Captions)

## Hyperframes Instructions
Load `hyperframes`, `hyperframes-registry`, `hyperframes-cli`, `media-use`.

Requirements:
- Real UI recreation: face-crop card + mood chip + journal bars
- Text readable; floors honored
- 15–25s; flex to VO
- Music/SFX layer; music ducks
- Beat locks: CALM flip + first queue row (±0.15s)
- No audio-reactive
- Fonts: Playfair Display / Inter / IBM Plex Mono (auto-resolved)
- `hyperframes check` before render — fix every error including contrast
- Local only
