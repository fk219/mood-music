# Brag Plan: MoodMusic

## What is this app?
A listening room that starts with a reading: an on-device MediaPipe face model classifies an expression into one of five moods, a manual check-in covers the camera-shy, and the room builds a queue to match. Check-ins land in a private seven-day journal; a protected Studio grows the catalog. The privacy constraint is absolute — no video frame leaves the device.

## The angle
Read the face, keep the frame. On-device inference is the product, and the journal proves the mood trail is real.

## Hook (first 2-3 seconds)
"Read the face. Keep the frame." on aubergine, with a lilac scan rectangle.

## Key moments (the middle)
- The read: blendshape bars collapse into a mood word — "calm" in mint; the throttle notes "1 journal write / 30s".
- The queue: the mood pick orders the queue, autoplays, and the room theme shifts apricot.
- The journal: seven-day stacked bars with a dominant mood; a manual check-in chip for the camera-shy.

## Outro / punchline
"MoodMusic." then "A room that reads the room."

## User flow worth showing
Read → mood → queue → journal. Centerpiece: the on-device read with the never-leaves guarantee.

## Voiceover script
1. "Read the face. Keep the frame." (~3s)
2. "The model runs on-device. The mood maps to a queue. The frame never leaves." (~4.5s)
3. "Camera reads write to the journal at most once every thirty seconds." (~4.5s)
4. "Seven days of moods, stacked — with a manual check-in for the camera-shy." (~4.5s)
5. "MoodMusic. A room that reads the room." (~3s)

## Tone
- Preset: polished
- Creative direction: a listening room at dusk — aubergine, bone, apricot light, mint reads
- Interpretation: warm and calm; the technology is quiet, the privacy is loud

## Format: landscape — 1920×1080
## Duration: ~20.2s (flex to VO)

## Visual identity (from the project)
- Background: #1b1424 (aubergine); deep #130e1a; plum #2a1f36
- Text: #f5efe6 (bone); muted #a79bb5 (lilac)
- Accent: #f2a65a (apricot), #7fd1ae (mint)
- Fonts: Playfair Display (display), Inter (body), IBM Plex Mono (data)
- Strongest visual element: the blendshape bars collapsing into a mood word

## Share copy (draft)
MoodMusic: a listening room that starts with a reading. An on-device face model maps your expression to one of five moods, the queue follows, and no video frame ever leaves the device. Camera reads journal at most once every 30 seconds; a manual check-in covers the camera-shy; seven days of moods, stacked.

## Audio direction
- Role: warm dusk-cafe bed
- Music: happy-beats-business-moves-vol-9
- Music treatment: volume ~0.10, fade out last 1.5s
- Music cue guidance: detect via `npx hyperframes beats`; lock the mood flip and the queue order
- Audio-reactive treatment: none
- SFX posture: soft ticks; one mood flip
- Audio-coupled moments: scan, mood flip, queue rows, journal bars
- Restraint rule: calm restraint

## Captions (drops, bottom-left)
1. "Read the face. Keep the frame."
2. "On-device. Always."
3. "One write per 30 seconds."
4. "Seven days, stacked."
5. "A room that reads the room."

## Storyboard

### Scene 1 — Hook — 3.2s
Aubergine. A lilac scan rectangle draws around a face-crop placeholder. "Read the face." bone; "Keep the frame." apricot. VO 1. Caption 1.
Sequential/interaction: none
Audio intent: warm open
Audio-coupled idea: scan tick
Music: low
Transition mood: soft → Scene 2

### Scene 2 — The read — 4.6s
Kicker "ON-DEVICE READ". Left: a face-crop card with four blendshape bars filling. Right: the bars collapse and a mint mood chip flips: "CALM". Under it, throttle note: "1 journal write / 30s". VO 2. Caption 2.
Sequential/interaction: yes — bars, flip
Audio intent: the payoff
Audio-coupled idea: flip on mood
Music: continues
Transition mood: clean → Scene 3

### Scene 3 — The queue — 4.4s
Kicker "THE QUEUE FOLLOWS". Three track rows land (mono titles + durations); the room theme bar shifts apricot; "autoplay on". VO 3. Caption 3.
Sequential/interaction: yes — rows land
Audio intent: settling
Audio-coupled idea: tick per row
Music: continues
Transition mood: clean → Scene 4

### Scene 4 — The journal — 4.6s
Kicker "SEVEN DAYS · PRIVATE". Stacked bars grow day by day (7 columns, mint/apricot/lilac segments); a chip: "manual check-in — for the camera-shy". VO 4. Caption 4.
Sequential/interaction: yes — bars grow
Audio intent: reflective
Audio-coupled idea: tick per day
Music: low
Transition mood: soft → Scene 5

### Scene 5 — Outro — 3.0s
"MoodMusic." + "A room that reads the room." VO 5. Caption 5. Music fades.
Sequential/interaction: none
Audio intent: resolution
Audio-coupled idea: low landing
Music: fades

**Music mood for this video:** warm dusk-cafe
**Audio summary:** calm bed; the mood flip and the day-bars are the accents.
