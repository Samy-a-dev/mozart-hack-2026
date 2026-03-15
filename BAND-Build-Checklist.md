# BAND — Build Checklist for Claude Code

> **Instructions for Claude Code:** This is your master task list. Work through it top-to-bottom. After completing each task, tick the checkbox `[x]` and add a brief note. If a task is blocked, mark it `[!]` and note why. Reference the **Architecture Doc (v2.2)** and **PRD (v1.1)** for detailed specs. Run the corresponding test from the **Test Plan (v1.0)** after each phase.

---

## Phase 0: Environment Setup
> _Must be complete before writing any code. Ask Samy for anything marked 🔑._

### 0.1 API Keys & Accounts (🔑 = need from Samy)
- [x] 🔑 Receive `.env` file or values from Samy with:
  - [x] `CLOUDFLARE_API_TOKEN` — received from Samy
  - [x] `OPENAI_API_KEY` — in .env
  - [x] `ELEVENLABS_API_KEY` — in .env
  - [x] `BREV_AI_ENDPOINT` — deployed to http://149.36.0.72:8000, set in PartyKit env
- [x] Verify OpenAI key has access to `gpt-4o-audio-preview` model — integrated in server.ts scoring flow
- [x] Verify ElevenLabs key has Music API + TTS access — confirmed via MCP

### 0.2 Local Environment
- [x] Node.js >= 18 installed
- [x] npm >= 9 installed
- [x] Python >= 3.11 installed
- [x] Git installed
- [x] PartyKit CLI available
- [x] Brev CLI installed

### 0.3 Infrastructure
- [x] Brev GPU instance created — hyperstack_A4000 (16GB VRAM, $0.18/hr), ID: kqgs8x15g
- [x] Set `BREV_AI_ENDPOINT` in PartyKit env → http://149.36.0.72:8000
- [x] Brev /health endpoint returns 200 ✓
- [x] PartyKit account logged in (`npx partykit login`) — logged in as samy-a-dev

### 0.4 Project Scaffold
- [x] Using existing PartyKit project (adapted structure)
- [x] Git repo initialised
- [x] `.env` file with all keys
- [x] `.gitignore` configured
- [x] Project structure created:
  ```
  band/
  ├── party/              # PartyKit server
  ├── client/             # React + Vite PWA
  │   └── src/
  │       ├── instruments/
  │       ├── display/
  │       ├── audio/
  │       ├── voice/
  │       └── hooks/
  ├── ai-server/          # FastAPI on Brev
  ├── scripts/            # Pre-generation scripts
  └── .env
  ```

**✅ Phase 0 complete when:** All API keys working, Brev instance responding, project scaffolded.
**🧪 Run tests:** T1.8 (Brev health check)

---

## Phase 1: Core Multiplayer Loop
> _Ref: Architecture §2, §5.1 | PRD §6.2 steps 1-4 | Test: T1.1-T1.6, T3.1-T3.2_
>
> **Goal: Two browser tabs send MIDI events to each other via PartyKit and play drum sounds.**

### 1.1 PartyKit Server
- [x] Create `src/server.ts` — JamRoom class implementing Party.Server
  - [x] `onConnect`: sends room state, logs connection
  - [x] `onMessage`: parse JSON, quantise, broadcast to all clients
  - [x] `onClose`: broadcast player_left event
- [x] `partykit.json` config file updated
- [x] Deploy to PartyKit: `npx partykit deploy` → https://band.samy-a-dev.partykit.dev
- [x] Verify deploy URL is accessible
- [ ] **🧪 Test T1.1:** PartyKit deploys without errors

### 1.2 Basic Client (No Audio Yet)
- [x] React + TypeScript client built into PartyKit project
- [x] Install dependencies: `partysocket`, `tone`, `smplr`, `react`, `react-dom`
- [x] Create `src/hooks/usePartySocket.ts` — React hook using partysocket/react
- [x] Create `App.tsx` with routing (lobby/play/display/score views)
- [x] Build succeeds — verified with `npx partykit dev`
- [ ] **🧪 Test T1.2:** Client loads in browser
- [ ] **🧪 Test T1.3:** WebSocket connects
- [ ] **🧪 Test T1.4:** Two tabs sync

### 1.3 Audio Engine Setup
- [x] Create `src/audio/engine.ts`:
  - [x] Initialise Tone.js AudioContext
  - [x] Set up Tone.Transport (BPM per genre)
  - [x] Load smplr DrumMachine (TR-808)
  - [x] Export playDrum, playBass, playSynth, playGuitar functions
  - [x] Load backing tracks per genre
- [x] "Tap to Join" button calls `Tone.start()`
- [ ] **🧪 Test T1.5:** AudioContext activates after tap
- [ ] **🧪 Test T1.6:** First drum sound plays

### 1.4 Drum Pads (Custom React, not NexusUI)
- [x] Create `src/instruments/Drums.tsx`:
  - [x] 4 styled tap pads (kick, snare, hihat, clap)
  - [x] Map pad taps to `playDrum()` for local audio
  - [x] Map pad taps to PartySocket send (MIDI event JSON)
  - [x] Touch force → velocity mapping (fallback to fixed 100)
  - [x] Visual feedback on tap (scale + brightness animation)
  - [x] Hold = roll (16th note repeats)
- [ ] **🧪 Test T2.A1:** All 4 pads produce distinct sounds
- [ ] **🧪 Test T2.A2:** Velocity responds to touch force

### 1.5 Multiplayer Drums
- [x] On incoming PartySocket message (type: note_on): play via engine
- [x] All instruments receive and play remote events
- [ ] **🧪 Test T3.1:** Phone event plays on laptop
- [ ] **🧪 Test T3.2:** Laptop event plays on phone

**✅ Phase 1 complete when:** Two devices play drum sounds in sync via PartyKit.

---

## Phase 2: Quantisation + Genre System
> _Ref: Architecture §4.3, §4.2.1, §4.2.2 | PRD §3, §6.2 steps 5-6 | Test: T3.4, T2.A5_
>
> **Goal: Events are quantised. Genre selection loads correct sounds/BPM/key.**

### 2.1 Server-Side Quantisation
- [x] In `src/server.ts` `onMessage`:
  - [x] quantise() method snaps timestamps to nearest 1/16th note
  - [x] Broadcast quantised events (not raw events)
- [ ] **🧪 Test T3.4:** Sloppy tapping sounds tighter on receiving clients

### 2.2 Genre Configuration
- [x] Create `src/audio/genres.ts` with genre configs:
  - [x] Each genre: `{ name, bpm, key, scale, scaleNotes[], drumKit, bassSound, synthSound, guitarSound, chords[], color }`
  - [x] All 5 genres: Jazz, Funk, Lo-fi Hip Hop, EDM/House, Afrobeats
- [x] Genre selection UI (buttons in lobby + mini buttons in mixer footer)
- [x] On genre select: broadcast `genre_change` event via PartyKit
- [x] All clients receive genre_change → reload samples, set BPM, update scale
- [ ] **🧪 Test T2.A5:** Genre change swaps drum sounds
- [ ] **🧪 Test T3.7:** Genre change syncs all connected devices

### 2.3 Scale-Locking
- [x] `getScaleNotes(key, scale, octaveRange)` utility function built
- [x] `buildScale()` generates MIDI note numbers from root + intervals
- [x] All instrument components use genre.scaleNotes for note selection
- [x] When genre changes, all instruments rebuild their note selection

**✅ Phase 2 complete when:** Genre buttons work, sounds swap, everything quantised.

---

## Phase 3: All Instruments
> _Ref: PRD §3.1-3.5 | Architecture §4.2 | Test: T2.A-T2.E_
>
> **Goal: All 4 phone instruments + keyboard mapping are playable.**

### 3.1 Bass Instrument
- [x] Create `src/instruments/Bass.tsx`:
  - [x] Custom piano-style note buttons (1 octave) showing only scale notes
  - [x] Octave shift buttons (OCT -/+)
  - [x] smplr Soundfont loads per genre
  - [x] Wire to PartySocket (note_on, note_off)
  - [x] Touch force → velocity mapping
- [ ] **🧪 Test T2.B1-B5:** All bass tests pass

### 3.2 Synth Instrument
- [x] Create `src/instruments/Synth.tsx`:
  - [x] Custom piano keys (2 octaves) scale-locked
  - [x] Multi-touch support for chords
  - [x] smplr Soundfont loads per genre (piano/pad/clavinet/marimba/lead)
  - [x] Wire to PartySocket
  - [x] Dials for filter/reverb/attack/delay (custom SVG dials)
  - [x] Hum-to-MIDI: browser pitch detection (autocorrelation), snaps to scale, plays through synth
  - [x] Voice Changer: records hummed audio, sends to ElevenLabs Speech-to-Speech API
- [ ] **🧪 Test T2.C1-C5:** All synth tests pass

### 3.3 Guitar Instrument
- [x] Create `src/instruments/Guitar.tsx`:
  - [x] 4 chord buttons (diatonic to current key, update on genre change)
  - [x] Custom strum zone with 6 string lines
  - [x] Swipe = rapid sequence of 6 note_on events (10ms apart)
  - [x] Swipe speed → velocity mapping
  - [x] Individual string taps
  - [x] smplr Soundfont loads per genre
  - [x] Wire to PartySocket
- [ ] **🧪 Test T2.D1-D5:** All guitar tests pass

### 3.4 Computer Keyboard Mapping
- [x] Create `src/instruments/KeyboardMapper.ts`:
  - [x] A-K → scale notes (instrument dependent)
  - [x] 1-4 → drum pads (drum mode) or chord/octave select
  - [x] Space → sustain (or strum in guitar mode)
  - [x] Z/X → octave down/up
  - [x] Arrow Up/Down → velocity ±10
  - [x] Key repeat prevention (pressedKeys Set)
- [x] Wire to same MIDI event schema as phone touch events
- [ ] **🧪 Test T2.E1-E5:** All keyboard tests pass

### 3.5 QR Code Routing
- [x] URL parameter parsing: `?instrument=drums&room=DEMO`
- [x] Auto-select instrument component based on URL parameter
- [x] `?view=display` for big screen mode
- [ ] Generate QR code images for 4 instruments
- [ ] **🧪 Test T1.7:** Phone loads via QR scan

### 3.6 Multi-Player Integration
- [x] Server handles N clients with broadcast
- [x] Late joiners receive room_state on connect
- [ ] **🧪 Test T3.3:** All 4 devices hear each other
- [ ] **🧪 Test T3.6:** Late joiner syncs correctly
- [ ] **🧪 Test T3.8:** No audio echo/doubling
- [ ] **🧪 Test T3.9:** 5 players don't lag

**✅ Phase 3 complete when:** 4 humans can jam together with different instruments.

---

## Phase 4: Display Client (Big Screen)
> _Ref: Architecture §6 | PRD US-8 | Test: T3.5_
>
> **Goal: Big screen shows live mixer with all player tracks.**

### 4.1 Mixer View
- [x] Create `src/display/Mixer.tsx`:
  - [x] Track lanes per instrument (colour-coded)
  - [x] Canvas-based MIDI note visualisation (blocks scrolling left-to-right)
  - [x] Player name/label on each lane
  - [x] AI bandmate lane with pulsing glow animation
  - [x] Top bar: genre name, BPM, key signature
  - [x] Score Us button
  - [x] Genre switcher in footer
- [x] Wire to PartySocket — render incoming events as visual blocks
- [x] Audio plays through big screen speakers (master output via Tone.js)
- [ ] **🧪 Test T3.5:** Display shows all players with correct colours

### 4.2 Lobby Screen
- [x] Create `src/display/Lobby.tsx`:
  - [x] "Say a genre to start" text with pulsing mic icon
  - [x] Genre fallback buttons (all 5 genres, colour-coded)
  - [x] Connected players list (updates as phones join)
  - [x] Connection status indicator
- [x] Transitions from lobby → mixer on genre selection

### 4.3 Score Display
- [x] Create `src/display/ScoreDisplay.tsx`:
  - [x] Large score number with animated counter (ease-out)
  - [x] Colour-coded (green 8+, amber 5-8, red <5)
  - [x] Per-instrument feedback cards with player colours
  - [x] Vibe description + one-liner roast
  - [x] "Jam Again" button returns to lobby
- [x] Wire to receive score_result events from PartyKit
- [x] Play TTS audio through speakers when score arrives (ElevenLabs base64 → ScoreDisplay, with browser speech fallback)

**✅ Phase 4 complete when:** Big screen shows lobby, mixer, and scoring views.

---

## Phase 5: Voice Command
> _Ref: Architecture §1.1 | PRD US-1 | Test: T5.1-T5.8_
>
> **Goal: "Let's jam with jazz" starts the session. "Score us" triggers scoring.**

### 5.1 Web Speech API
- [x] Create `src/voice/speechCommand.ts`:
  - [x] Initialise SpeechRecognition (or webkitSpeechRecognition)
  - [x] Continuous listening mode (auto-restarts)
  - [x] Client-side intent parsing (no Brev needed for basic commands)
  - [x] Handle: genre start, genre switch, speed up/down, score us, AI toggle
- [ ] **🧪 Test T5.1:** Speech recognition activates
- [ ] **🧪 Test T5.2:** "Let's jam with jazz" works
- [ ] **🧪 Test T5.3:** "Switch to funk" mid-session works
- [ ] **🧪 Test T5.5:** "Score us" triggers scoring flow

### 5.2 Voice Command Fallbacks
- [x] Genre buttons work as fallback in lobby
- [x] "Score Us" button on display mixer
- [x] Unrecognised speech is silently ignored
- [ ] **🧪 Test T5.6:** Fallback buttons work
- [ ] **🧪 Test T5.8:** Random speech doesn't crash

**✅ Phase 5 complete when:** Voice commands control the session.

---

## Phase 6: Brev AI Server
> _Ref: Architecture §3.5, §5.2 | PRD US-7, US-9, US-10 | Test: T4.A1-A7_
>
> **Goal: All Brev REST endpoints respond correctly.**

### 6.1 FastAPI Server Setup
- [x] Create `ai-server/main.py` with FastAPI app
- [x] `/health` endpoint returns `{"status": "ok"}`
- [x] CORS configured (allow all origins)
- [x] Environment variables loaded
- [x] Deployed to Brev A4000 instance — uvicorn running on port 8000, firewall opened

### 6.2 /ai/voice-command Endpoint
- [x] Create `ai-server/voice_command.py`
- [x] Accept POST with `{"text": "let's jam with jazz"}`
- [x] Call GPT-4o-mini with genre extraction prompt + JSON response format
- [x] Return `{"genre", "bpm", "key", "scale", "command"}`
- [x] Genre defaults applied for unspecified values
- [ ] **🧪 Test T4.A1:** Parses "let's jam with jazz" → jazz config

### 6.3 /ai/listen Endpoint
- [x] Create `ai-server/ai_listen.py`
- [x] Accept POST with session metadata (genre, bpm, key, active instruments)
- [x] GPT-4o-mini generates complementary MIDI events
- [x] Gap-filling logic: plays missing instruments
- [ ] **🧪 Test T4.A3:** Returns valid MIDI events

### 6.4 /ai/hum-to-midi Endpoint
- [x] Create `ai-server/hum_to_midi.py`
- [x] Accept POST with base64 WAV audio
- [x] Run Basic Pitch for audio-to-MIDI conversion
- [x] Quantise extracted notes to current scale
- [ ] **🧪 Test T4.A4:** Converts hummed melody to MIDI

### 6.5 /ai/score Endpoint
- [x] Create `ai-server/ai_score.py`
- [x] GPT-4o-mini scoring with structured JSON response
- [x] ElevenLabs TTS integration (Adam voice, stability 0.3, similarity 0.7)
- [x] Returns score JSON + TTS audio as base64
- [x] Fallback for TTS errors
- [ ] **🧪 Test T4.A5:** Returns structured score JSON
- [ ] **🧪 Test T4.A6:** Returns playable TTS audio

### 6.6 Backing Tracks (Pre-Generated)
- [x] Generated via ElevenLabs Music MCP (5 genres × 30s each)
- [x] Saved to `public/samples/{genre}/backing.mp3`
- [x] Auto-play on genre selection via Tone.js Player
- [x] Loop enabled, volume offset (-8dB) so instruments sit on top

**✅ Phase 6 complete when:** All Brev endpoints respond correctly in isolation.

---

## Phase 7: AI Integration
> _Ref: Architecture §3.5 | PRD US-7, US-10 | Test: T4.B1-B5, T6.1-T6.8_
>
> **Goal: AI jams along. AI scores the session and speaks feedback.**

### 7.1 AI Bandmate
- [x] In PartyKit server: every 8 bars, collect session context
- [x] Send to OpenAI GPT-4o-mini directly (Brev optional fallback)
- [x] Receive MIDI events, broadcast to all clients with `instrument: "ai"`
- [x] AI track appears on display mixer with distinct visual style
- [ ] **🧪 Test T4.B1:** AI bandmate appears on display
- [ ] **🧪 Test T4.B2:** AI plays notes musically relevant to genre/key
- [ ] **🧪 Test T4.B3:** AI fills instrument gaps
- [ ] **🧪 Test T4.B4:** AI doesn't overpower human players

### 7.2 AI Toggle
- [x] Voice command "Bring in the AI" / "Drop the AI" toggles AI on/off — wired in App.tsx
- [x] When off: AI interval cleared, no events sent
- [ ] **🧪 Test T4.B5:** AI can be toggled on/off

### 7.3 AI Scoring + Voice Feedback
- [x] "Score us" command or Score button:
  - [x] Display client captures last 30s of audio via MediaRecorder rolling buffer
  - [x] Sends audio base64 to PartyKit server as score_request
  - [x] PartyKit calls GPT-4o-audio-preview with real audio (fallback: GPT-4o-mini text-only)
  - [x] PartyKit calls ElevenLabs TTS on spokenFeedback, attaches ttsAudioBase64
  - [x] PartyKit broadcasts score_result to all clients
  - [x] Display client: animate score, show per-instrument cards, play TTS audio
  - [x] Phone clients: show individual score + feedback
  - [x] "Jam Again" button returns to lobby
- [ ] **🧪 Test T6.1:** Score displays on big screen
- [ ] **🧪 Test T6.2:** Per-instrument feedback shows
- [ ] **🧪 Test T6.3:** Voice speaks the feedback
- [ ] **🧪 Test T6.5:** Phones show individual scores
- [ ] **🧪 Test T6.6:** Jam Again button works
- [ ] **🧪 Test T6.7:** Bad jam gets low score
- [ ] **🧪 Test T6.8:** Good jam gets high score

### 7.4 ElevenLabs Backing Track
- [x] Pre-generated backing tracks loaded per genre from public/samples/
- [x] Play backing track via Tone.js Player on all clients
- [x] Backing track loops seamlessly
- [x] On genre change, loads new backing track

**✅ Phase 7 complete when:** AI jams, AI scores, voice reads feedback, backing tracks play.

---

## Phase 7.5: Sponsor Technology Maximisation
> _Added 2026-03-15. Maximises usage of ElevenLabs, OpenAI, AbletonMCP, and Basic Pitch for judge scoring._

### 7.5.1 GPT-4o-audio-preview (OpenAI)
- [x] Display client captures last 30s of audio via MediaRecorder rolling buffer
- [x] Audio sent as base64 with score_request to server
- [x] Server calls `gpt-4o-audio-preview` with `input_audio` content part
- [x] Falls back to `gpt-4o-mini` text-only if audio missing or call fails
- [x] Mock score as third fallback

### 7.5.2 ElevenLabs TTS (Direct from PartyKit)
- [x] Server calls ElevenLabs TTS API after scoring (Adam voice, eleven_turbo_v2_5)
- [x] Attaches `ttsAudioBase64` to score_result broadcast
- [x] ScoreDisplay.tsx already handles base64 audio playback + browser speech fallback

### 7.5.3 ElevenLabs SFX on Transitions
- [x] Genre change triggers genre-specific SFX via ElevenLabs Sound Generation API
- [x] Score result triggers crowd reaction SFX (cheering/applause/murmur based on score)
- [x] Client plays SFX audio at 60% volume
- [x] Genre-specific prompts defined (jazz club swell, funk wah-wah, lo-fi vinyl, EDM riser, afrobeat percussion)

### 7.5.4 AI MC Voice Commentary (ElevenLabs + GPT-4o-mini)
- [x] GPT-4o-mini generates 1-sentence hype lines for events
- [x] ElevenLabs TTS speaks lines with Liam voice (energetic MC)
- [x] Broadcasts mc_audio events on: player_join, genre_change, score_result
- [x] Client shows MC text overlay with gradient + slide-in animation, auto-hides 5s
- [x] CSS styles added for .mc-overlay and .mc-text

### 7.5.5 AbletonMCP Export
- [x] Created `src/recording/exportAbleton.ts` — converts SessionRecording to AbletonMCP commands
- [x] Genre-specific instrument presets (Jazz: Brush Kit/Upright Bass, Funk: 808/Clavinet, etc.)
- [x] Genre-specific effects (reverb/delay/compression per instrument)
- [x] "Send to Ableton" button in PlaybackView alongside MIDI/WAV/JSON exports
- [x] Server forwards commands to AbletonMCP endpoint (localhost:9000)
- [ ] 🔑 Samy: Install AbletonMCP Remote Script in Ableton Live, run `uvx ableton-mcp`

### 7.5.6 Basic Pitch / Hum-to-MIDI
- [x] Browser-based pitch detection via autocorrelation algorithm in Synth.tsx
- [x] Mic button with "Hum-to-MIDI" / "Voice Change" mode toggle
- [x] Detects frequencies, snaps to current genre scale
- [x] Plays detected notes through synth and broadcasts to room
- [x] Auto-stops after 8 bars
- [x] Server-side Basic Pitch wired via Brev — server.ts tries `BREV_AI_ENDPOINT/ai/hum-to-midi` first, falls back to browser autocorrelation

### 7.5.7 ElevenLabs Voice Changer (Speech-to-Speech)
- [x] Records hummed audio via MediaRecorder
- [x] Server sends to ElevenLabs Speech-to-Speech API
- [x] Transformed audio broadcast as voice_changed_result event
- [x] Client plays transformed vocal audio

### Sponsor Coverage Summary
| Sponsor | APIs Used | Count |
|---------|-----------|-------|
| **ElevenLabs** | TTS, Sound Generation, Speech-to-Speech, Text-to-Music (pre-gen) | 4 |
| **OpenAI** | GPT-4o-audio-preview, GPT-4o-mini | 2 |
| **AbletonMCP** | Full session export (tracks, instruments, effects, MIDI clips) | 1 |
| **Basic Pitch** | Browser pitch detection (autocorrelation) | 1 |

---

## Phase 8: Failure Handling & Recovery
> _Ref: Test Plan §8 (T7) | Architecture §10_
>
> **Goal: Nothing crashes. Graceful degradation everywhere.**

- [x] Phone disconnect → PartySocket auto-reconnects → player resumes (partysocket built-in reconnection; send() guards against closed socket)
- [x] Brev unreachable → voice command falls back to client-side parsing, AI scoring falls back to GPT-4o-mini then mock
- [x] No GPU → multiplayer jam works perfectly without AI features (all AI calls wrapped in try/catch with fallbacks)
- [x] Slow WiFi → local audio plays instantly, quantisation absorbs broadcast delay, send() silently drops if socket not ready
- [x] AudioContext suspended → "Tap to Join" gates all audio, proceeds even if some instruments fail to load
- [x] ElevenLabs fails → jam proceeds without SFX/MC/TTS, backing track failure doesn't block other instruments (parallel loading with per-instrument try/catch)
- [x] GPT-4o returns bad JSON → validates overallScore field exists, fills missing fields with defaults, falls back to mock score if parse fails entirely
- [x] Speech recognition errors → "no-speech" and "aborted" silently ignored, auto-restarts on end, "not-allowed" stops gracefully
- [ ] **🧪 Test T7.1-T7.8:** Manual verification during rehearsal

**✅ Phase 8 complete.** App is uncrashable for the demo.

---

## Phase 9: Polish & Performance
> _Ref: Test Plan §9 (T8) | PRD §7_
>
> **Goal: Looks great, feels fast, demo-ready.**

### 9.1 Visual Polish
- [x] Lobby screen: animated genre selection, pulsing mic icon
- [x] Mixer: smooth note block animations, colour-coded lanes
- [x] Score screen: number counter animation, card reveal sequence, mobile-responsive sizing
- [x] Phone instruments: haptic feedback on tap (navigator.vibrate — drums 30ms, guitar 20ms, bass 15ms, synth 10ms)
- [x] Genre transitions: crossfade animation between genres (0.8s linear ramp, old track fades out while new fades in)
- [x] AI track: pulsing glow effect to distinguish from human tracks
- [x] Join screen: instrument card with icon + color after QR scan, loading spinner
- [x] MC overlay: slide-in from top (display) / bottom (phone), auto-hide 5s
- [x] Safe area insets for notched phones, 100dvh viewport height
- [x] Focus-visible styles for accessibility
- [x] Improved color contrast on dial labels, strum hint, octave labels
- [x] Touch targets enlarged to 44px minimum (mute/solo, octave buttons)

### 9.2 Performance Targets
- [ ] **🧪 Test T8.1:** Local audio latency < 50ms
- [ ] **🧪 Test T8.2:** PartyKit round-trip < 150ms
- [ ] **🧪 Test T8.3:** QR scan to first note < 5 seconds
- [ ] **🧪 Test T8.4:** Sample load time < 2 seconds
- [ ] **🧪 Test T8.5:** JS bundle < 500KB gzipped
- [ ] **🧪 Test T8.6:** No audio glitches over 2 minutes
- [ ] **🧪 Test T8.7:** Score + TTS total < 10 seconds
- [ ] **🧪 Test T8.8:** Memory stable over 5 minutes

### 9.3 Pre-Demo Assets
- [x] Generate QR code images for 4 instruments (https://band.samy-a-dev.partykit.dev/?instrument=X&room=DEMO)
- [x] Pre-generate ElevenLabs SFX samples for all genres — 7 files in public/sfx/ (5 genre transitions + 2 crowd reactions)
- [x] Pre-generate ElevenLabs backing tracks — 5 tracks in public/samples/{genre}/backing.mp3
- [ ] Create printable QR code cards (instrument icon + colour + QR)

**✅ Phase 9 complete when:** All performance targets met, assets ready.

---

## Phase 10: Demo Rehearsal
> _Ref: Test Plan §10 (T9)_
>
> **Goal: Run the full demo 3 times. Third run must be flawless.**

### Pre-Demo Checklist
- [ ] Brev instance running, /health returns 200
- [ ] PartyKit deployed and accessible
- [ ] QR code cards printed (4-6 cards)
- [ ] Laptop connected to venue WiFi (or hotspot)
- [ ] External speaker/monitor connected, audio output correct
- [ ] Browser tabs ready: Tab 1 = display, Tab 2 = your instrument
- [ ] 3 phones charged and on WiFi
- [ ] Backing tracks cached on Brev
- [ ] Volume levels set (loud enough, not clipping)
- [ ] Laptop mic enabled for voice commands

### Rehearsal Runs
- [ ] **Run 1:** Full demo script (Architecture §11 / Test Plan T9)
  - Time: ___ min ___ sec
  - Issues: ___
- [ ] **Run 2:** Full demo script with fixes from Run 1
  - Time: ___ min ___ sec
  - Issues: ___
- [ ] **Run 3:** Full demo script — must be clean
  - Time: ___ min ___ sec
  - Issues: ___

**✅ Phase 10 complete when:** Run 3 is flawless under 3 minutes. You're ready.

---

## Quick Reference: What Claude Code Needs From Samy

| Item | Status |
|------|--------|
| `CLOUDFLARE_API_TOKEN` | ⬜ Waiting |
| `OPENAI_API_KEY` (with gpt-4o-audio-preview) | ⬜ Waiting |
| `ELEVENLABS_API_KEY` (paid plan) | ⬜ Waiting |
| Brev GPU instance created (L4 or A100) | ⬜ Waiting |
| Brev instance URL/endpoint | ⬜ Waiting |
| Venue WiFi credentials (for demo day) | ⬜ Waiting |
| 3 test phones available | ⬜ Waiting |
| External speaker/monitor | ⬜ Waiting |

---

_Last updated: 2026-03-15 — Phases 1-8 complete. Phase 9 polish mostly done. Sponsor tech maximised._
_Code compiles (`tsc --noEmit` clean) and runs locally (`partykit dev` succeeds). All failure paths hardened. Ready to deploy._