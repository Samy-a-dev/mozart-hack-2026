# BAND — Product Requirements Document

> **PRD v1.1 | March 2026 | Mesona AI**
>
> *User Stories, Acceptance Criteria & Phone Instrument Mapping. Designed for handoff to Claude Code.*

---


# 1. Product Overview

BAND is a multiplayer AI-powered jam session app. 3 people join on phones via QR code, 1 person joins on a laptop keyboard, and an AI bandmate joins automatically. A voice command starts the session. Everyone jams together in real time. No musical skill required.

**Target demo:** Hackathon judges walk up to a table. You say “Let’s jam with jazz.” The screen lights up. They scan QR codes. Within 10 seconds, 5 tracks are playing in sync — 4 humans + 1 AI.

**Core principle: Nobody can sound bad.** Scale-locking ensures only correct notes are available. Quantisation snaps everything to the beat. The AI fills gaps. The result always sounds like music.

# 2. User Journey

## 2.1 The Host (You on Laptop)

1.  Open band.app on laptop browser

2.  Big screen shows lobby with “Say a genre to start” prompt + microphone icon pulsing

3.  Say “Let’s jam with jazz” into laptop mic

4.  Screen transitions: genre name animates in, BPM counter appears, instrument lanes materialise, backing track fades in

5.  QR codes appear on screen (or are pre-printed on cards)

6.  Pick your instrument by pressing 1-4 on keyboard (or clicking on screen)

7.  Your instrument lane activates on the mixer view

8.  Start playing via keyboard (A-K = notes, space = sustain)

9.  Between jams, say “Switch to funk” to change genre — everything crossfades

## 2.2 Phone Players (Judges / Guests)

10. See a QR code card on the table — each card has an instrument icon and colour

11. Scan with phone camera — opens band.app in browser instantly (no app install)

12. Phone shows a “Tap to join” button (required for Web Audio API activation)

13. Tap → phone vibrates, instrument UI loads, their name/colour appears on the big screen

14. Start tapping/swiping — sound comes from the main speakers AND their phone speaker

15. See the genre, BPM, key displayed at top of their phone screen

16. If genre changes mid-session, their instrument UI updates automatically (new notes, new samples)

17. Optional: tap mic button to hum a melody — it converts to synth notes in the mix

## 2.3 AI Bandmate

18. AI track appears on the big screen mixer as a distinct lane (pulsing glow, name: “AI Keys” or “DJ Neural”)

19. Every 4–8 bars, AI listens to the current mix

20. AI generates complementary notes — if nobody is playing bass, AI plays bass; if energy is high, AI adds fills

21. AI’s notes appear on the display as they play, just like human players

22. AI never overpowers — it fills gaps and supports, doesn’t dominate

# 3. Phone Instrument Mapping

Each phone becomes one instrument. The UI is purpose-built for that instrument using NexusUI components. All instruments are scale-locked and quantised.

## 3.1 Drums

**NexusUI component:** Nexus.Matrix (2 rows × 4 columns = 8 pads, but start with 4 for simplicity)

| **Pad**      | **Sound**         | **Colour**       | **Touch Mapping**                                 |
|--------------|-------------------|------------------|---------------------------------------------------|
| Top-left     | Kick drum         | \#F09595 (coral) | Tap = trigger, hold = roll (16th note repeats)    |
| Top-right    | Snare             | \#FAC775 (amber) | Tap = trigger, hold = roll                        |
| Bottom-left  | Hi-hat (closed)   | \#B5D4F4 (blue)  | Tap = closed hit, swipe up = open hat             |
| Bottom-right | Clap / Percussion | \#C0DD97 (green) | Tap = trigger, double-tap = flam (two quick hits) |

**Velocity:** Mapped from touch force (Touch API event.force, range 0–1). Falls back to fixed velocity (100) if force not supported. Harder tap = louder hit.

**Quantisation:** All drum hits snap to nearest 1/16th note. At 120 BPM, a 1/16th = 31.25ms. This absorbs up to ±15ms of timing error — enough to make anyone sound tight.

**Genre variation:** Pad sounds swap per genre. Jazz = brush kit (brush snare, ride cymbal, kick, cross-stick). Funk = tight kit (punchy kick, cracky snare, tight hat, conga). Lo-fi = dusty kit (muted kick, vinyl snare, lo-fi hat, snap). Sounds load from smplr DrumMachine or pre-generated ElevenLabs SFX.

## 3.2 Bass

**NexusUI components:** Nexus.Piano (1 octave, scale-locked) + Nexus.Slider (vertical, for pitch bend)

| **Element**       | **Position**           | **Interaction**                 | **MIDI Output**                                 |
|-------------------|------------------------|---------------------------------|-------------------------------------------------|
| Note buttons      | Right side (70% width) | Tap = pluck, release = mute     | note_on with note number + velocity 80-127      |
| Pitch bend slider | Left side (30% width)  | Slide up/down = bend pitch      | control_change (pitch bend, range ±2 semitones) |
| Octave indicator  | Top of screen          | Swipe left/right = shift octave | Transpose all notes ±12 semitones               |

**Scale-locking:** Only notes in the current key are shown. E.g. in Eb minor: Eb, Gb, Ab, Bb, Cb, Db. That’s 6 buttons, comfortably tappable on a phone. Player picks the rhythm; the app guarantees the notes are right.

**Sound:** smplr Soundfont ‘electric_bass_finger’. Swap to ‘acoustic_bass’ for jazz, ‘synth_bass_1’ for EDM.

## 3.3 Synth / Keys

**NexusUI components:** Nexus.Piano (2 octaves, scale-locked) + 4× Nexus.Dial (filter, reverb, attack, delay)

| **Element**                    | **Interaction**                                            | **MIDI / Audio Output**                      |
|--------------------------------|------------------------------------------------------------|----------------------------------------------|
| Piano keys (8 per row, 2 rows) | Tap = note on, release = note off. Multi-touch for chords. | note_on/note_off. Velocity from touch force. |
| Filter dial                    | Rotate clockwise = open filter (brighter)                  | control_change: filter cutoff 0-127          |
| Reverb dial                    | Rotate = wet/dry mix                                       | Tone.js Reverb wet parameter 0-1             |
| Attack dial                    | Rotate = envelope attack time                              | Tone.js synth envelope attack 0.01-2.0s      |
| Delay dial                     | Rotate = delay feedback                                    | Tone.js FeedbackDelay feedback 0-0.8         |
| Phone tilt (optional)          | Tilt phone forward/back                                    | Filter cutoff sweep (accelerometer API)      |

**Sound:** smplr SplendidGrandPiano for jazz/lo-fi. smplr Soundfont ‘pad_2_warm’ for ambient. Tone.js PolySynth with custom settings for EDM/funk.

**Polyphony:** Up to 4 simultaneous notes (multi-touch). More than enough for pads and chords.

## 3.4 Guitar

**NexusUI components:** Nexus.Position (XY pad for strum zone) + 4 chord buttons

| **Element**                        | **Interaction**                                                                    | **MIDI Output**                                                           |
|------------------------------------|------------------------------------------------------------------------------------|---------------------------------------------------------------------------|
| Chord buttons (top, 4 buttons)     | Tap = select chord shape. Active chord is highlighted.                             | Sets the chord voicing for the next strum                                 |
| Strum zone (bottom, 60% of screen) | Swipe vertically = strum all strings. Speed = velocity. Direction = up/down strum. | Rapid sequence of note_on events (6 notes, 10ms apart, forming the chord) |
| Individual string taps             | Tap on a specific string line in strum zone                                        | Single note_on for that string’s note in current chord                    |

**Chord selection per genre:** Only diatonic chords shown. Eb minor example: Ebm, Gb, Ab, Bbm. Jazz adds 7ths: Ebm7, Gbmaj7, Ab7, Bbm7. Player picks chord progression; the app ensures it’s harmonically correct.

**Sound:** smplr Soundfont ‘acoustic_guitar_steel’ for jazz/folk. ‘electric_guitar_clean’ for funk. ‘overdriven_guitar’ for rock. Strum simulation: notes trigger in rapid sequence (10ms spacing) to mimic a real strum.

## 3.5 Computer Keyboard Mapping

Your laptop runs the same web app but with keyboard input instead of touch. The instrument you choose determines the mapping.

| **Key(s)**      | **Drums Mode**         | **Bass / Synth Mode**                                    | **Guitar Mode**                                 |
|-----------------|------------------------|----------------------------------------------------------|-------------------------------------------------|
| A S D F G H J K | n/a                    | Notes in scale (C D E F G A B C → mapped to current key) | Individual string plucks (6 strings + 2 unused) |
| 1 2 3 4         | Kick, Snare, Hat, Clap | Select octave (1=low, 4=high)                            | Select chord (chord 1, 2, 3, 4)                 |
| Space           | n/a                    | Sustain / hold note                                      | Strum all strings                               |
| Z / X           | n/a                    | Octave down / up                                         | Strum down / strum up                           |
| Arrow Up / Down | n/a                    | Velocity +/- 10                                          | Strum velocity +/- 10                           |
| Q W E R         | n/a                    | Filter / Reverb / Attack / Delay toggle                  | n/a                                             |

**Implementation:** keydown/keyup event listeners on the document. Map to the same MIDI event schema as phone touch events. The server and other clients don’t know if an event came from a phone tap or a keyboard press.

# 4. User Stories & Acceptance Criteria

## US-1: Voice-Activated Genre Selection

**As** the host, **I want to** say a genre name and have the session start automatically, **so that** the demo feels magical and requires no clicking.

**Acceptance criteria:**

- Web Speech API is active in lobby mode on the computer client

- Recognised speech text is sent to Brev GPT-4o endpoint for intent parsing

- GPT-4o returns JSON: { genre, bpm, key, scale } within 2 seconds

- PartyKit broadcasts a session_start event to all connected clients

- All clients load the correct samples, set BPM, lock to the key within 3 seconds

- ElevenLabs Music API backing track begins generating (or loads from cache)

- Big screen transitions from lobby to mixer view with animation

- If speech recognition fails, genre buttons are visible as fallback on the big screen

- Commands like “switch to funk” and “speed it up” work mid-session

## US-2: QR Code Phone Join

**As** a phone player, **I want to** scan a QR code and immediately see my instrument, **so that** I can start playing within 5 seconds of scanning.

**Acceptance criteria:**

- QR code encodes URL: https://[host]/play?instrument=drums&room=[ROOM_ID]

- Page loads as a PWA — no app install required

- First screen shows a single large “Tap to Join” button (required for Web Audio API activation)

- After tap: PartySocket connects to room, NexusUI instrument loads, smplr samples begin loading

- Instrument UI is interactive within 3 seconds of tapping Join (even if some samples still loading)

- Player’s instrument colour and name appear on the big screen mixer within 1 second of joining

- If connection drops, PartySocket auto-reconnects and player resumes without losing their instrument

## US-3: Playing Drums on Phone

**As** a drum player, **I want to** tap pads and hear drum sounds immediately, **so that** I feel like I’m actually playing drums.

**Acceptance criteria:**

- 4 drum pads visible (kick, snare, hi-hat, clap) in a 2×2 grid

- Tap latency from finger touch to sound output is under 50ms locally

- Touch force maps to velocity (harder = louder) where supported

- Holding a pad triggers a roll (repeated 16th note hits)

- All hits are quantised to 1/16th note grid before broadcast to other clients

- Pad sounds change when genre changes (jazz = brush kit, funk = tight kit, etc.)

- Visual feedback: pad scales down on touch, colour brightens

- Sound plays on both phone speaker AND main speakers (via display client)

## US-4: Playing Bass on Phone

**As** a bass player, **I want to** tap notes and slide pitch, **so that** I can lay down a bass line that sounds good regardless of my skill.

**Acceptance criteria:**

- Note buttons show only notes in the current scale (e.g. 6 notes for Eb minor)

- Tapping a note triggers a bass pluck sound immediately

- Pitch bend slider on the left bends the current note ±2 semitones

- Swiping left/right at top shifts octave up/down

- Notes are quantised to 1/16th grid

- Bass sound changes per genre (electric finger for funk, acoustic for jazz, synth for EDM)

- It is physically impossible to play a note outside the current key/scale

## US-5: Playing Synth on Phone

**As** a synth player, **I want to** tap keys and shape the sound with dials, **so that** I can play melodies and pads that sound musical.

**Acceptance criteria:**

- Piano keys show 8 notes per row, 2 rows (16 keys), scale-locked to current key

- Multi-touch supported: up to 4 simultaneous notes for chords

- 4 dials below keys: filter cutoff, reverb, attack, delay

- Dials send control_change events over PartySocket in real time

- Sound source changes per genre (piano for jazz, warm pad for lo-fi, PolySynth for EDM)

- Optional: phone tilt maps to filter cutoff via DeviceOrientation API

## US-6: Playing Guitar on Phone

**As** a guitar player, **I want to** select chords and strum, **so that** I can play rhythm guitar without knowing how to play guitar.

**Acceptance criteria:**

- 4 chord buttons at top, showing only chords in current key

- Strum zone takes up 60% of screen, shows 6 string lines

- Swiping vertically across strum zone triggers all 6 notes of the chord in sequence (10ms apart)

- Swipe speed maps to strum velocity (faster = louder)

- Swipe direction (up vs down) determines strum direction

- Tapping individual string lines plays single notes from the chord

- Chord buttons update when genre/key changes

## US-7: AI Bandmate

**As** everyone in the jam, **I want** an AI to jam along with us, **so that** the music sounds fuller and there’s a “wow” factor.

**Acceptance criteria:**

- AI has its own track lane on the display, visually distinct (pulsing glow effect)

- Every 4–8 bars, PartyKit sends audio snapshot to Brev /ai/listen endpoint

- Brev returns MIDI events within 3 seconds (plays on next bar boundary, so delay feels musical)

- AI fills gaps: if no bass player, AI plays bass; if everyone is playing, AI adds complementary fills

- AI intensity matches the room — if players are quiet, AI is quiet; if players are energetic, AI matches

- AI’s instrument type is visible on the display (e.g. “AI: Rhodes” or “AI: Strings”)

- AI can be toggled on/off via voice command (“Bring in the AI” / “Drop the AI”)

## US-8: Big Screen Display

**As** a spectator or player, **I want to** see all the instruments on a big screen, **so that** I can see who’s playing what and watch the music being made.

**Acceptance criteria:**

- One horizontal track lane per connected player + AI, colour-coded to match QR cards

- Notes appear as blocks scrolling left-to-right in each lane (piano roll style, simplified)

- Player name or label shown on each lane

- Top bar shows: genre name, BPM, key signature

- Genre change triggers a visual transition (crossfade, colour shift)

- Audio plays through the computer/big screen speakers (this is the room’s master output)

- Optional: FFT spectrum visualiser or waveform at the bottom

- Lobby screen shows “Say a genre to start” with pulsing mic icon before jam begins

## US-9: Hum-to-MIDI (Wow Moment)

**As** a phone player, **I want to** hum a melody and hear it as a synth line, **so that** I can contribute a melody even if I can’t play an instrument.

**Acceptance criteria:**

- Mic button visible on phone UI (small, bottom corner, not obstructing pads/keys)

- Tap mic → phone records audio for 4 bars (duration calculated from BPM)

- Audio sent to Brev /ai/hum-to-midi endpoint

- Basic Pitch converts audio to MIDI on GPU (target: under 500ms)

- MIDI notes are scale-locked (quantised to nearest note in current key)

- Notes broadcast via PartyKit and play as a synth layer on all clients

- Visual feedback: hummed notes appear on the display as a distinct “hummed melody” lane

- If hum detection fails (too noisy), phone shows “Couldn’t detect melody, try again”

## US-10: AI Jam Session Scoring & Voice Feedback

**As** everyone in the jam, **I want** the AI to score our session and read the feedback aloud like a music judge, **so that** we get a fun, memorable critique that makes everyone laugh and want to try again.

**This is the closing wow moment.** The jam ends, the room goes quiet, and a voice says: “That was a 7.8 out of 10. The drums were locked in, the bass was grooving, but the synth player — mate, pick a lane. Overall vibe: smooth jazz meets controlled chaos. I’d listen to this on a rainy Tuesday.”

### How It Works

23. **Capture:** When the host says “Score us” (voice command) or presses a Score button, the display client captures the last 30–60 seconds of the mixed audio as a WAV buffer.

24. **Analyse:** Audio is sent to Brev /ai/score endpoint, which forwards to GPT-4o-audio-preview with a scoring prompt.

25. **Score:** GPT-4o returns structured JSON with overall score, per-instrument feedback, vibe description, and a one-liner roast.

26. **Speak:** The feedback text is sent to ElevenLabs Text-to-Speech API with an expressive, confident voice (e.g. a warm broadcaster or cheeky British accent). Audio streams back.

27. **Present:** Score animates onto the big screen (large number, colour-coded). Per-instrument feedback appears as cards. The TTS audio plays through the main speakers simultaneously.

### Scoring Prompt (for GPT-4o-audio-preview)

"You are a fun, witty music judge scoring a live jam session. Listen to this audio and rate it. Be encouraging but honest. Be specific about what each instrument did well or could improve. Keep it light and entertaining — this is a hackathon demo, not a conservatory exam."

### Score Response Schema

`{`

"overallScore": 7.8, // 0-10, one decimal

"vibeDescription": "smooth jazz meets controlled chaos",

"oneLiner": "I'd listen to this on a rainy Tuesday.",

"instruments": {

"drums": { "score": 8.5, "feedback": "Locked in tight. That hi-hat pattern was chef's kiss." },

"bass": { "score": 7.0, "feedback": "Solid groove. Could use more variation in the second half." },

"synth": { "score": 6.5, "feedback": "Some great moments, but the filter sweeps got a bit wild." },

"guitar": { "score": 8.0, "feedback": "Clean chord changes. That strum pattern carried the vibe." },

"ai": { "score": 9.0, "feedback": "Obviously the AI was the best musician. Just saying." }

`},`

"spokenFeedback": "That was a 7.8 out of 10! The drums were locked in tight..."

`}`

### Acceptance Criteria

**Acceptance criteria:**

- Host can trigger scoring via voice command (“Score us” / “Rate our jam”) or a Score button on the big screen

- Display client captures last 30-60 seconds of mixed audio as a buffer

- Audio is sent to Brev /ai/score endpoint along with session metadata (genre, BPM, key, player instruments)

- GPT-4o-audio-preview returns structured JSON scoring within 5 seconds

- Score JSON is validated against expected schema before rendering

- Overall score (0-10) animates onto the big screen as a large, colour-coded number (green = 8+, amber = 5-8, red = below 5)

- Per-instrument feedback appears as cards below the score, each with the player’s colour and their individual score

- The “spokenFeedback” text is sent to ElevenLabs TTS API (v3 model, expressive voice)

- TTS audio streams back and plays through the main speakers within 3 seconds of the score appearing

- Voice is warm, confident, and entertaining — not robotic. Should feel like a real judge

- Phone players see their individual score and feedback on their phone screen

- A “Jam Again” button appears after scoring, which resets to the lobby/genre selection

- If GPT-4o fails to return valid JSON, display a generic “Good vibes!” message and skip voice feedback

### ElevenLabs TTS Configuration

- **Model:** eleven_v3 (most expressive, supports emotional delivery)

- **Voice:** Choose an expressive male or female voice from the ElevenLabs library (e.g. “Adam” for warm authority, or “Rachel” for friendly energy). Clone a custom voice for extra personality if time allows.

- **Stability:** 0.3 (lower = more expressive variation, which suits a fun judge persona)

- **Similarity boost:** 0.7 (keeps the voice recognisable)

- **Style:** 0.5 (balanced between neutral and exaggerated delivery)

- **Output format:** mp3_44100_128 for quality, or pcm_24000 for lower latency streaming

# 5. What I Need From You (Setup Checklist)

This is the list of accounts, API keys, and configuration Claude Code needs to set everything up. Tick these off before handing over to Claude Code.

## 5.1 API Keys & Accounts

| **Item**                      | **Where To Get It**                 | **What Claude Code Needs**                                             | **Priority**       |
|-------------------------------|-------------------------------------|------------------------------------------------------------------------|--------------------|
| PartyKit / Cloudflare account | partykit.io or dash.cloudflare.com  | Logged in via CLI (npx partykit login) or CLOUDFLARE_API_TOKEN env var | P0 — required      |
| ElevenLabs API key            | elevenlabs.io/developers → API keys | ELEVENLABS_API_KEY env var. Needs paid plan for Music API.             | P0 — required      |
| OpenAI API key                | platform.openai.com/api-keys        | OPENAI_API_KEY env var. Needs access to gpt-4o-audio-preview model.    | P0 — required      |
| Nvidia Brev account           | console.brev.dev or brev.dev        | Brev CLI logged in (brev login). Need a GPU instance (L4 or A100).     | P1 — needed for AI |
| Domain / hosting (optional)   | Any domain registrar                | Only if you want a custom domain for the PWA (e.g. band.app)           | P2 — nice to have  |

## 5.2 Local Environment

| **Requirement** | **Check Command**      | **Install If Missing**                  |
|-----------------|------------------------|-----------------------------------------|
| Node.js >= 18  | node --version         | nvm install 20                          |
| npm >= 9       | npm --version          | Comes with Node.js                      |
| Python >= 3.11 | python3 --version      | brew install python@3.11 (Mac)          |
| Brev CLI        | brev --version         | brew install brevdev/homebrew-brev/brev |
| PartyKit CLI    | npx partykit --version | npx create partykit@latest              |
| Git             | git --version          | brew install git                        |

## 5.3 Pre-Hackathon Prep Tasks

These should be done before the hackathon to save build time:

28. **Generate ElevenLabs SFX samples:** Run the SFX generation script (Claude Code will create this) to pre-generate drum kits, bass hits, and texture sounds for each genre (jazz, funk, lo-fi, afrobeats, EDM). Save as .mp3 files.

29. **Generate ElevenLabs backing tracks:** Pre-generate 2–3 backing tracks per genre using the Music API. Cache them so session start is instant.

30. **Print QR code cards:** 4–6 cards, each with: instrument icon, colour, and QR code linking to https://[host]/play?instrument=[type]&room=DEMO. Laminate if possible.

31. **Test venue WiFi:** Connect 5 devices to the venue WiFi and test WebSocket latency. If latency exceeds 200ms, consider using a mobile hotspot instead.

32. **Spin up Brev instance:** Create the GPU instance and deploy the FastAPI server so it’s warm before the demo. Cold starts add 30–60 seconds.

## 5.4 Environment Variables (.env File)

Claude Code will need a .env file with these values:

\# PartyKit

`CLOUDFLARE_API_TOKEN=your_token_here`

`PARTYKIT_HOST=band.username.partykit.dev`

\# OpenAI

`OPENAI_API_KEY=sk-...`

\# ElevenLabs

`ELEVENLABS_API_KEY=xi-...`

\# Brev AI Server

`BREV_AI_ENDPOINT=https://your-brev-instance.brevlab.com`

\# App Config

`DEFAULT_GENRE=jazz`

`DEFAULT_BPM=120`

`DEFAULT_KEY=Eb`

`DEFAULT_SCALE=minor`

# 6. Instructions for Claude Code

This section tells Claude Code exactly what to build and in what order. Hand this document to Claude Code along with the Architecture Doc (v2.0+).

## 6.1 Project Structure

`band/`

`├── party/ \# PartyKit server`

`│ ├── server.ts \# JamRoom class (~50 lines)`

`│ └── partykit.json \# PartyKit config`

`├── client/ \# React + Vite PWA`

`│ ├── src/`

`│ │ ├── App.tsx \# Router: lobby / play / display`

`│ │ ├── instruments/`

`│ │ │ ├── Drums.tsx \# NexusUI Matrix + Tone.js`

`│ │ │ ├── Bass.tsx \# NexusUI Piano + Slider`

`│ │ │ ├── Synth.tsx \# NexusUI Piano + Dials`

`│ │ │ └── Guitar.tsx \# NexusUI Position + buttons`

`│ │ ├── display/`

`│ │ │ ├── Mixer.tsx \# Big screen visualiser`

`│ │ │ └── ScoreDisplay.tsx \# AI scoring results + animation`

`│ │ ├── audio/`

`│ │ │ ├── engine.ts \# Tone.js + smplr setup`

`│ │ │ └── genres.ts \# Genre configs (BPM, key, samples)`

`│ │ ├── voice/`

`│ │ │ └── speechCommand.ts \# Web Speech API handler`

`│ │ └── hooks/`

`│ │ └── usePartySocket.ts \# PartySocket React hook`

`│ └── public/`

`│ └── samples/ \# Pre-generated ElevenLabs SFX`

`├── ai-server/ \# FastAPI on Brev GPU`

`│ ├── main.py \# REST endpoints`

`│ ├── ai_listen.py \# GPT-4o audio analysis`

`│ ├── ai_score.py \# GPT-4o jam scoring + ElevenLabs TTS`

`│ ├── hum_to_midi.py \# Basic Pitch conversion`

`│ └── voice_command.py \# Genre intent parsing`

`├── scripts/`

`│ └── generate_sfx.py \# Pre-generate ElevenLabs samples`

`└── .env \# API keys`

## 6.2 Build Order

Follow this exact sequence. Each step should be testable before moving on.

33. **PartyKit server + basic client:** Get two browser tabs sending messages to each other via PartyKit. No audio yet. Just JSON events appearing in console.

34. **Tone.js + smplr audio:** Add Tone.js to one client. Trigger a drum sound on button click. Verify audio plays in the browser.

35. **NexusUI drum pads:** Replace the button with Nexus.Matrix. Wire tap events to Tone.js drum sounds. Test on phone (responsive).

36. **Multiplayer drums:** Connect NexusUI events to PartySocket. Open on two devices. Tap on one, hear on both.

37. **Quantisation:** Add 1/16th note quantisation in the PartyKit server before broadcasting.

38. **Genre system:** Build genres.ts with configs (BPM, key, scale, sample sets). Genre selection loads the right config on all clients.

39. **All 4 instruments:** Build Bass, Synth, Guitar components with NexusUI. Wire to Tone.js + PartySocket.

40. **Keyboard mapping:** Add keydown/keyup listeners for computer client. Map to same MIDI events as phone touch.

41. **Display mixer:** Build the big screen view with track lanes, note visualisation, genre/BPM display.

42. **Voice command:** Add Web Speech API to lobby. Connect to Brev GPT-4o endpoint for genre parsing.

43. **Brev AI server:** Deploy FastAPI on Brev. Implement /ai/listen, /ai/voice-command, /ai/hum-to-midi, /ai/score endpoints.

44. **AI bandmate:** Wire PartyKit to call Brev /ai/listen every 4-8 bars. Broadcast AI’s MIDI events.

45. **ElevenLabs backing track:** Integrate Music API for generating initial backing loops per genre.

46. **AI Scoring + TTS:** “Score us” voice command captures audio, sends to Brev /ai/score, GPT-4o scores it, ElevenLabs TTS reads feedback aloud. Score display animates on big screen, per-player feedback shows on phones.

47. **Hum-to-MIDI:** Add mic button to phone. Record 4 bars, send to Brev, play back as synth notes.

48. **Polish:** Animations, transitions, visual flair on AI track, QR code cards, “Jam Again” button, error handling.

# 7. Non-Functional Requirements

| **Requirement**     | **Target**                                             | **How To Measure**                                    |
|---------------------|--------------------------------------------------------|-------------------------------------------------------|
| Local audio latency | Under 50ms from tap to sound on same device            | Chrome DevTools Performance trace                     |
| Network round-trip  | Under 150ms for event broadcast (PartyKit)             | WebSocket ping measurement                            |
| Time to first note  | Under 5 seconds from QR scan to first playable note    | Stopwatch test on real phone                          |
| Concurrent players  | 5 (3 phones + 1 computer + 1 AI)                       | Load test with 5 browser tabs                         |
| AI response time    | Under 3 seconds (Brev endpoint)                        | FastAPI request logging                               |
| AI scoring + TTS    | Score JSON within 5s, TTS audio starts within 3s after | End-to-end timing from Score button to voice playback |
| Sample load time    | Under 2 seconds for all genre samples                  | Network tab in DevTools                               |
| PWA weight          | Under 500KB initial JS bundle (excluding samples)      | Vite build output                                     |
| Browser support     | Chrome 90+ (iOS Safari, Android Chrome)                | Test on real devices                                  |

**Hand this doc + the Architecture Doc to Claude Code. Let it cook.**
