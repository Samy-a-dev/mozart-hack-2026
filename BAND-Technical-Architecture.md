# BAND — Technical Architecture Document

> **Hackathon Build Spec v2.2 | March 2026 | Mesona AI**
>
> *Say "let's jam with jazz." Three phones, one laptop, and an AI. No skill required.*

---


# 1. The Concept

BAND is a multiplayer music jam session powered by AI. Judges (or anyone) scan a QR code, pick an instrument on their phone, and start jamming together in real time. An AI bandmate listens and plays along. No musical skill needed — everything is quantised to always sound good.

### The 30-Second Demo Flow

**1. Voice command:** You walk up to the mic (or your laptop) and say “Let’s jam with jazz.” The big screen lights up — genre locks in, BPM sets, instruments load, backing track starts generating. No clicks, no menus. Pure magic.

**2. QR scan:** QR codes are on the table — each one is an instrument (drums, bass, synth, guitar). Judges scan one. Phone becomes that instrument instantly — no app install. You open the same app on your laptop and pick an instrument too.

**3. Jam starts:** AI lays an initial backing loop via ElevenLabs Music. Everyone taps/swipes their devices. Sound plays through main speakers. Big screen shows a live visual mixer with everyone’s tracks.

**4. AI jams along:** GPT-4o-audio-preview listens to the mix. It decides what to play next and sends MIDI events like any other player. Its track shows on the big screen too.

**5. Wow moment:** Someone hums into their phone. Basic Pitch converts it to MIDI. It becomes a synth line in the mix. Voice Changer can optionally transform it.

**6. Switch it up:** Say “Switch to funk” mid-session. The backing track crossfades, samples swap, BPM shifts. The jam evolves without anyone stopping.

## 1.1 Voice Command: “Let’s Jam With Jazz”

The voice command is the opening wow moment. Instead of clicking through menus, you speak naturally and the entire UI transforms. Here’s exactly how it works:

### How It Works (Technical)

**Step 1 — Capture:** The display client (big screen) or your laptop runs the browser’s built-in Web Speech API (SpeechRecognition). It’s always listening when the app is in “lobby” mode. No external API needed — this runs locally in Chrome with zero latency.

**Step 2 — Parse intent:** The transcribed text (e.g. “let’s jam with jazz”) gets sent to GPT-4o-audio-preview (or even gpt-4o-mini for speed) with a simple prompt: “Extract the genre from this voice command. Return JSON: {genre, bpm, key}.” The model maps natural speech to a structured config.

**Step 3 — Load:** Server receives the genre config and broadcasts a “session_start” event to all connected clients. Every device loads the correct samples (smplr instruments + pre-generated ElevenLabs SFX), sets the BPM, locks to the key, and triggers the ElevenLabs Music API to generate a backing track.

**Step 4 — UI magic:** The big screen transitions from a lobby screen to the full mixer view with a slick animation. Genre name, BPM, and key display prominently. Instrument lanes appear. The backing track fades in. The room is ready to jam.

### Voice Commands Supported

| **Voice Command**                | **What Happens**                                  | **Parsing Complexity**                |
|----------------------------------|---------------------------------------------------|---------------------------------------|
| “Let’s jam with jazz”            | Loads jazz genre: 120 BPM, Bb major, jazz samples | Simple — extract genre keyword        |
| “Something funky, maybe 100 BPM” | Loads funk at custom BPM: 100 BPM, Eb minor       | Medium — extract genre + BPM override |
| “Switch to lo-fi”                | Crossfade current jam to lo-fi hip hop            | Simple — genre change event           |
| “Speed it up”                    | Increase BPM by 10                                | Simple — tempo modifier               |
| “Drop the drums”                 | Mute the drum track                               | Medium — instrument control           |
| “Bring in the AI”                | Activate AI bandmate to start playing             | Simple — toggle AI                    |

### Implementation Difficulty

**Easy.** The Web Speech API is 10 lines of JavaScript. The intent parsing is a single GPT-4o call with a constrained JSON output. The hard part (loading genres, setting BPM, syncing clients) is already built into the core architecture. Voice command is essentially just a different input method for the genre selection that’s already planned. Budget 2–3 hours to implement.

**Fallback:** If the venue is too noisy for reliable speech recognition, the big screen also shows clickable genre buttons. The voice command is the “wow”; the buttons are the safety net.

## 1.2 Multiplayer Feasibility: 3 Phones + 1 Computer + AI

**Difficulty: Easy-Medium.** This is exactly what the architecture is designed for. Here’s a concrete breakdown of what it takes.

What’s Needed

| **Player**     | **Device**     | **Connects Via**     | **Extra Work Needed**                |
|----------------|----------------|----------------------|--------------------------------------|
| Player 1       | Phone (drums)  | QR scan → WebSocket  | None — core feature                  |
| Player 2       | Phone (bass)   | QR scan → WebSocket  | None — core feature                  |
| Player 3       | Phone (synth)  | QR scan → WebSocket  | None — core feature                  |
| Player 4 (you) | Laptop browser | Open URL → WebSocket | Keyboard-to-MIDI mapping (see below) |
| AI Bandmate    | Server-side    | Internal event loop  | Phase 3 of build plan                |

### The Computer Player

Your laptop runs the same web app as the phones, but with a keyboard-optimised UI instead of touch. This is a separate “mode” of the phone client — not a whole new app.

**Keyboard mapping (example for keys/synth):**

- A S D F G H J K → Notes in scale (C D E F G A B C)

- Z X → Octave down / up

- 1 2 3 4 → Drum pads (kick, snare, hat, clap) if playing drums

- Space → Sustain / hold note

- Arrow Up/Down → Velocity control

**Implementation:** Add a keydown/keyup event listener on the computer client that maps keys to the same MIDI events the phone generates via touch. This is ~50 lines of JavaScript. The server doesn’t know or care whether an event came from a phone tap or a keyboard press — it’s all the same MIDI schema.

Why It’s Not Hard

The WebSocket server already handles N clients — adding a 4th human player is just another connection. The broadcast loop sends events to all connected clients regardless of device type. Tone.js runs identically in Chrome on a phone and Chrome on a laptop. The only new code is the keyboard-to-MIDI mapping on the computer client.

**Latency concern:** With 4 humans + AI, you’re looking at ~5 WebSocket messages per beat per player = ~25 messages per beat at most. A basic Node.js WebSocket server handles thousands of messages per second. This is not even close to a bottleneck.

**Audio concern:** Each client plays audio locally. The display client (big screen) plays all tracks through the main speakers. Phones play their own instrument for personal feedback. There’s no audio mixing on the server — just MIDI event routing. This scales effortlessly.

**Bottom line:** 3 phones + 1 computer + AI jamming together is a day-one capability of this architecture, not a stretch goal. If anything, having you on the computer keyboard is easier than phones because keyboard input has lower latency than touch events.

# 2. System Architecture

The system splits into two backbones: PartyKit handles all multiplayer sync (rooms, WebSockets, broadcasting) on Cloudflare’s global edge network. Nvidia Brev handles the AI pipeline (inference, audio analysis, music generation) on dedicated GPU. Voice commands trigger genre/session changes via the Web Speech API.

## Architecture Overview

| **Layer**            | **Role**                                          | **Tech**                                               |
|----------------------|---------------------------------------------------|--------------------------------------------------------|
| Phone Clients (3)    | Instrument input via NexusUI (pads/keys/sliders)  | PWA, NexusUI, Tone.js, smplr, PartySocket              |
| Computer Client (1)  | Keyboard instrument + voice commands              | Same PWA, NexusUI, keyboard mapping, Web Speech API    |
| Multiplayer Backbone | Rooms, WebSocket sync, broadcasting, quantisation | PartyKit on Cloudflare edge (~50ms global)             |
| AI Brain (GPU)       | Audio analysis, MIDI generation, music generation | Nvidia Brev (A100/L4), GPT-4o, Basic Pitch, ElevenLabs |
| Display Client       | Visual mixer on big screen + master audio out     | React, NexusUI, Tone.js, Canvas/WebGL visualiser       |

## Why Two Backbones?

**PartyKit (multiplayer):** Runs on Cloudflare’s edge network — 300+ data centres, ~50ms to 95% of the world. Handles rooms, WebSocket connections, reconnections, and broadcasting out of the box. One command deploy (npx partykit deploy). You write ~20 lines of server code. This is massively overkill for a hackathon room with 5 clients, but it means zero DevOps and rock-solid reliability.

**Nvidia Brev (AI):** GPU-backed cloud instance with CUDA, Python, Docker pre-installed. Basic Pitch runs ~10x faster on GPU vs CPU. GPT-4o-audio-preview calls route through a fixed low-latency endpoint instead of cold-starting serverless functions. ElevenLabs Music API responses get cached on Brev’s fast storage. All AI work hits one endpoint, keeping the architecture clean.

**How they talk:** PartyKit server calls the Brev AI endpoint via HTTP when the AI needs to listen or respond. Brev returns MIDI events as JSON. PartyKit broadcasts them to all clients like any other player’s events. Clients don’t know or care whether events came from a human or the AI.

## Data Flow

Every interaction follows this path:

- **Voice command** → Web Speech API transcribes → Brev endpoint parses genre via GPT-4o → PartyKit broadcasts session_start

- **Phone/keyboard gesture** → NexusUI component fires event → converts to MIDI (note, velocity, instrument)

- **PartySocket send** → Event hits PartyKit room on Cloudflare edge

- **PartyKit quantises + broadcasts** → Snaps to 1/16th grid, broadcasts to all clients in the room

- **Local playback** → Each client plays sound locally via Tone.js + smplr (no audio streaming)

- **AI listens (via Brev)** → PartyKit sends audio snapshot to Brev GPU endpoint every 4–8 bars

- **AI responds (via Brev)** → GPT-4o-audio-preview returns MIDI events → PartyKit broadcasts like any player

# 3. Tech Stack Breakdown

## 3.1 Multiplayer: PartyKit (Cloudflare)

PartyKit is a deployment and hosting platform for real-time multiplayer servers, now owned by Cloudflare. It runs on Cloudflare’s global edge network. You write a tiny server class, deploy with one command, and get rooms, WebSockets, reconnections, and broadcasting for free.

**Why PartyKit:** They’ve already built a multiplayer drum machine demo with Tone.js. The exact pattern we need is proven.

**Server code (entire file):**

`import type * as Party from 'partykit/server';`

`export default class JamRoom implements Party.Server {`

`onConnect(conn: Party.Connection) { /* new player joined */ }`

`onMessage(message: string, sender: Party.Connection) {`

`// Quantise + broadcast to everyone in the room`

`this.room.broadcast(message, [sender.id]);`

`}`

`}`

**Client code:**

`import PartySocket from 'partysocket';`

`const ws = new PartySocket({ host: 'band.partykit.dev', room: 'jazz-jam' });`

`ws.send(JSON.stringify({ type: 'noteOn', note: 60, instrument: 'bass' }));`

**Deploy:** npx partykit deploy — one command, globally live.

## 3.2 Instrument UI: NexusUI

NexusUI is a library of pre-built HTML5 audio interface components designed specifically for web audio instruments. Instead of building drum pads, piano keyboards, sliders, and knobs from scratch, you plug them in with one line each.

| **Instrument** | **NexusUI Component**       | **Code**                                            |
|----------------|-----------------------------|-----------------------------------------------------|
| Drums          | Nexus.Matrix (grid of pads) | new Nexus.Matrix('#drums', {rows: 2, columns: 4})   |
| Bass / Synth   | Nexus.Piano (keyboard)      | new Nexus.Piano('#keys', {size: [300, 100]})      |
| Effects        | Nexus.Dial (knobs)          | new Nexus.Dial('#reverb', {size: [60, 60]})       |
| Pitch / Filter | Nexus.Slider                | new Nexus.Slider('#pitch', {size: [30, 200]})     |
| XY Control     | Nexus.Position (2D pad)     | new Nexus.Position('#xy', {size: [200, 200]})     |
| Step Sequencer | Nexus.Sequencer             | new Nexus.Sequencer('#seq', {rows: 4, columns: 16}) |

**Wiring to Tone.js:** Every NexusUI component fires change events. Wire them directly to Tone.js + PartySocket:

`pads.on('change', (v) => {`

`drums.start({ note: v.column }); // play locally via smplr`

`ws.send(JSON.stringify({ type: 'noteOn', note: v.column, instrument: 'drums' }));`

`});`

**React wrapper:** react-nexusui provides typed React components if you prefer JSX: <Piano size={[300,100]} onChange={handleNote} />

## 3.3 Real-Time Audio Engine: Tone.js + smplr

Tone.js is a Web Audio framework for interactive music in the browser. It provides the transport clock (shared tempo), quantisation, synths, samplers, effects, and scheduling. Every connected client runs Tone.js locally. smplr provides zero-setup instrument samples hosted on CDN.

**Key features used:**

- Tone.Transport — Shared tempo clock. Set BPM per genre. All events quantise to this.

- Tone.Sampler — Loads multi-sample instruments and auto-repitches missing notes.

- smplr.Soundfont — 128 GM instruments from CDN. One line: new Soundfont(ctx, {instrument: 'bass'}).

- smplr.DrumMachine — Built-in drum kit. new DrumMachine(ctx), then dm.start({note: 'kick'}).

- Effects chain — Reverb, delay, filter, distortion. Per-instrument or master bus.

## 3.4 Genre-Specific Sounds: ElevenLabs SFX API (Pre-Generated)

Before the hackathon, pre-generate a library of genre-specific one-shots and loops using the ElevenLabs Sound Effects API. Cache them on Brev’s fast storage. These give each genre its unique flavour beyond the generic GM soundfont.

| **Genre**     | **Pre-Generated Sounds**                     | **Prompt Examples**                                     |
|---------------|----------------------------------------------|---------------------------------------------------------|
| Lo-fi Hip Hop | Vinyl crackle, dusty kick, muted keys        | "warm vinyl crackle loop", "dusty lo-fi boom bap kick"  |
| Funk          | Clavinet stab, wah guitar, slap bass hit     | "funky clavinet keyboard stab", "wah wah guitar lick"   |
| Afrobeats     | Shaker loop, log drum, talking drum hit      | "african shaker percussion loop", "wooden log drum hit" |
| Jazz          | Brush snare, upright bass pluck, ride cymbal | "jazz brush snare hit", "upright bass pizzicato pluck"  |
| EDM/House     | Sub bass drop, synth stab, clap              | "deep sub bass 808 drop", "house music offbeat clap"    |

**Storage:** Cache all generated audio as .mp3 files. Serve from a CDN or directly from the server. Load into Tone.js Players at runtime per genre selection.

## 3.5 AI Pipeline (Runs on Nvidia Brev GPU)

All AI inference runs on a single Nvidia Brev GPU instance (L4 or A100). PartyKit calls this endpoint when the AI needs to act. This keeps inference fast (GPU-accelerated) and the multiplayer layer clean (PartyKit stays lightweight).

GPT-4o-audio-preview — The AI’s Ears + Brain

This model can accept raw audio as input and understand rhythm, pitch, emotion, and musical context. It doesn’t generate audio — it analyses what’s happening and outputs decisions as structured text/JSON.

**Role in the system:**

- Every 4–8 bars, PartyKit server sends a short audio buffer to the Brev AI endpoint

- Brev runs GPT-4o-audio-preview with a system prompt describing the genre, key, tempo, and active instruments

- Model returns JSON: suggested notes, instrument, intensity, whether to add/drop elements

- Brev returns MIDI events to PartyKit, which broadcasts them like any human player

**Example system prompt:**

"You are an AI bandmate in a live funk jam. Tempo: 110 BPM, Key: Eb minor. Active players: drums (human), bass (human). Listen to the audio and suggest 4 bars of synth chords. Respond with JSON: {instrument, notes: [{note, startBeat, duration}]}"

Basic Pitch — Audio-to-MIDI Conversion

Spotify’s open-source ML model. Converts any audio (humming, singing, tapping) into MIDI notes. Available as both a Python library and an npm TypeScript package (basic-pitch-ts) that runs in the browser.

**Two deployment options:**

- **Browser-side (basic-pitch-ts):** Phone captures audio via getUserMedia, runs Basic Pitch locally, sends MIDI events to server. Zero server load. Slight quality trade-off.

- **Server-side (Python on Brev GPU):** Phone streams raw audio to server, server runs Basic Pitch, converts to MIDI, broadcasts. Better accuracy, adds ~100ms latency.

**Recommendation:** Start with server-side on Brev for reliability. Switch to browser-side if latency is an issue.

ElevenLabs Text-to-Music — Backing Track Generator

Generates the initial backing loop when a genre is selected. This is NOT real-time — it’s a one-shot generation at the start of each jam session. Generate a 30–60 second instrumental loop in the chosen genre. The loop plays via Tone.js Player while humans and AI layer on top.

**API call:**

POST /v1/music/compose { prompt: "Instrumental funk backing track, 110 BPM, Eb minor, 8-bar loop", music_length_ms: 30000, force_instrumental: true }

ElevenLabs Voice Changer — Vocal Transform (Optional Wow Moment)

If someone hums or sings into their phone, optionally pipe the audio through the Voice Changer API to transform it into a polished vocal style before converting to MIDI. This is the “wow” moment but is optional — skip if it adds too much latency.

ElevenLabs Voice Agent — AI Hype Person (Optional)

Deploy a voice agent as the session’s MC. It can announce genre changes, hype up the crowd between jams, and give commentary. Runs on the ElevenLabs Agents Platform with a custom voice. Low priority — build if time allows.

# 4. Phone Client (The Instrument)

Each phone becomes one instrument. The experience must be instant — scan QR, see instrument, start playing within 3 seconds. No app install. PWA served over HTTPS.

## 4.1 QR Code Routing

Each QR code encodes a URL with the instrument type as a parameter:

- https://band.app/play?instrument=drums&room=DEMO

- https://band.app/play?instrument=bass&room=DEMO

- https://band.app/play?instrument=synth&room=DEMO

- https://band.app/play?instrument=guitar&room=DEMO

Print 4–6 QR cards on the table. Each is a different colour matching the instrument’s track colour on the big screen.

## 4.2 Phone UI Per Instrument (NexusUI Components)

Each instrument has a purpose-built phone UI using NexusUI components. Full interaction details, acceptance criteria, and keyboard mappings are in the PRD (see companion document).

| **Instrument** | **NexusUI Components**                                              | **Touch Interaction**                                                      | **Sound Source**                                                     |
|----------------|---------------------------------------------------------------------|----------------------------------------------------------------------------|----------------------------------------------------------------------|
| Drums          | Nexus.Matrix (2×2 = 4 pads: kick, snare, hat, clap)                 | Tap = trigger, hold = roll, force = velocity                               | smplr DrumMachine (swaps per genre: brush kit, tight kit, dusty kit) |
| Bass           | Nexus.Piano (1 oct, scale-locked) + Nexus.Slider (pitch bend)       | Tap note = pluck, slide = bend ±2 semitones, swipe = octave shift          | smplr Soundfont: electric_bass_finger / acoustic_bass / synth_bass_1 |
| Synth          | Nexus.Piano (2 oct) + 4× Nexus.Dial (filter, reverb, attack, delay) | Tap = note on/off, multi-touch for chords, rotate dials = shape sound      | smplr SplendidGrandPiano / Soundfont pad_2_warm / Tone.js PolySynth  |
| Guitar         | Nexus.Position (XY strum zone) + 4 chord buttons                    | Tap chord → swipe strum zone. Speed = velocity. Direction = up/down strum. | smplr Soundfont: acoustic_guitar_steel / electric_guitar_clean       |

### 4.2.1 Scale-Locking (The Cheat Code)

**Every instrument only shows notes in the current key/scale.** When the server broadcasts a genre config (e.g. Eb minor), each phone rebuilds its NexusUI components to only offer scale-correct notes. A bass player sees 6 buttons (Eb, Gb, Ab, Bb, Cb, Db). A synth player sees 16 keys across 2 octaves, all in Eb minor. A guitar player sees 4 chord buttons (Ebm, Gb, Ab, Bbm). It is physically impossible to play a wrong note. Combined with quantisation, 4 beginners sound like a tight band.

### 4.2.2 Genre-Specific Sound Swaps

| **Genre**     | **Drums**                                        | **Bass**                    | **Synth/Keys**              | **Guitar**                 |
|---------------|--------------------------------------------------|-----------------------------|-----------------------------|----------------------------|
| Jazz          | Brush kit (brush snare, ride, kick, cross-stick) | Acoustic upright bass       | SplendidGrandPiano + Rhodes | Acoustic steel string      |
| Funk          | Tight kit (punchy kick, cracky snare, tight hat) | Electric finger bass + slap | Clavinet / PolySynth        | Electric clean + wah       |
| Lo-fi Hip Hop | Dusty kit (muted kick, vinyl snare, lo-fi hat)   | Synth bass (deep, round)    | Warm pad + lo-fi piano      | Acoustic nylon (muted)     |
| Afrobeats     | Percussion kit (djembe, shaker, log drum)        | Electric bass (palm muted)  | Organ / Marimba             | Acoustic (palm muted)      |
| EDM / House   | 808 kit (sub kick, clap, open hat)               | Synth bass (squelchy)       | SuperSaw pad / Pluck synth  | Synth guitar / arpeggiator |

## 4.3 Quantisation

Every note event from every phone gets quantised (snapped) to the nearest 1/16th note on the beat grid. This happens server-side before broadcast. Even if a player taps slightly off-beat, the note lands on time. This is non-negotiable — it’s what makes untrained players sound like a tight band.

## 4.4 Audio Playback

Sound plays on the phone’s speaker AND the main speakers (big screen client). The phone provides personal haptic/audio feedback. The main speakers provide the room’s mix. Both run Tone.js with the same instruments loaded. Both receive the same broadcast events.

# 5. Dual Server Architecture

## 5.1 PartyKit Server (Multiplayer)

PartyKit handles all multiplayer logic. It runs on Cloudflare’s edge, deployed with one command. You write a single TypeScript class.

**PartyKit responsibilities:**

- Manage rooms (each jam session is a room, identified by URL)

- Accept WebSocket connections from phones, computer, and display client

- Receive MIDI events from all players via PartySocket

- Quantise events to the beat grid (1/16th note)

- Broadcast quantised events to all connected clients

- Call Brev AI endpoint every 4–8 bars for AI bandmate response

- Handle voice command results (genre changes, tempo shifts)

**Deploy:** npx partykit deploy — that’s it. Globally distributed, auto-scaling, zero DevOps.

## 5.2 Brev AI Server (GPU Inference)

A lightweight Express/FastAPI server running on Nvidia Brev GPU instance. Exposes REST endpoints that PartyKit calls.

| **Endpoint**            | **What It Does**                                                                                                             | **GPU Benefit**                        |
|-------------------------|------------------------------------------------------------------------------------------------------------------------------|----------------------------------------|
| POST /ai/listen         | Accepts audio buffer, returns AI MIDI events via GPT-4o                                                                      | Consistent low-latency API calls       |
| POST /ai/hum-to-midi    | Accepts audio, runs Basic Pitch, returns MIDI                                                                                | ~200ms on GPU vs ~2-3s on CPU          |
| POST /ai/voice-command  | Accepts text, returns genre config JSON via GPT-4o                                                                           | Fast intent parsing                    |
| POST /ai/generate-track | Calls ElevenLabs Music API, caches result                                                                                    | Fast storage for cached backing tracks |
| POST /ai/score          | Accepts 30-60s audio, returns scores + feedback JSON via GPT-4o, then calls ElevenLabs TTS to generate spoken feedback audio | Fast audio analysis + TTS generation   |

## 5.3 Event Schema

All events follow this JSON schema over PartySocket:

`{`

`"type": "note_on" | "note_off" | "control_change" | "genre_change" | "score_request" | "score_result",`

`"instrument": "drums" | "bass" | "synth" | "guitar" | "ai",`

`"note": 60, // MIDI note number or drum name`

`"velocity": 100, // 0-127`

`"timestamp": 1234567, // PartyKit-quantised beat position`

`"playerId": "abc123" // unique per connection`

`}`

## 5.4 Sync Strategy

Tone.js Transport runs on every client at the same BPM. PartyKit broadcasts a sync pulse every 4 bars to correct drift. Clients use Tone.Transport.seconds to align. This is good enough for a hackathon demo — sub-10ms accuracy isn’t needed when everything quantises to a 1/16th grid anyway.

# 6. Display Client (Big Screen)

A React app projected on a monitor or TV. This is the spectacle — it’s what everyone in the room sees.

**What it shows:**

- **Track lanes:** One horizontal lane per instrument (drums, bass, synth, guitar, AI). Colour-coded to match the QR cards.

- **Live MIDI visualisation:** Notes appear as blocks scrolling left-to-right on each lane. Like a piano roll but simplified.

- **Player names:** Each lane shows the player’s name or avatar (entered on phone).

- **AI bandmate:** Has its own lane with a name like “DJ Neural” or “AI Keys”. Visually distinct (pulsing, glowing).

- **Genre & key info:** Top bar shows current genre, BPM, key signature.

- **Waveform/spectrum:** Optional: a master audio visualiser (FFT bars or waveform) at the bottom.

The display client also runs Tone.js and plays through the main speakers. It is the “master output” for the room’s audio.

# 7. Infrastructure

## 7.1 PartyKit on Cloudflare (Multiplayer)

Zero infrastructure to manage. PartyKit deploys to Cloudflare’s global edge with one command. Free tier is generous enough for a hackathon. Rooms auto-create and auto-scale. WebSocket connections are handled by Cloudflare’s Durable Objects.

## 7.2 Nvidia Brev (AI Inference)

Nvidia Brev provides GPU-backed cloud instances with CUDA, Python, Docker pre-installed. Used exclusively for the AI pipeline — not for multiplayer.

**Recommended setup:**

- **GPU:** L4 (cheaper, sufficient for inference) or A100 (if running multiple models)

- **Runtime:** Python 3.11+ with FastAPI for REST endpoints

- **Networking:** Expose HTTPS endpoint via Brev’s port forwarding. PartyKit calls this.

- **What runs on it:** Basic Pitch (GPU-accelerated), GPT-4o API calls, ElevenLabs API calls + response caching, voice command parsing

- **What does NOT run on it:** WebSockets, multiplayer sync, room management (that’s all PartyKit)

# 8. Hackathon Build Plan

Prioritised from must-have to nice-to-have. Assumes a 24–48 hour hackathon.

## Phase 1: Core Loop (Hours 0–8)

Goal: Two phones + one computer can jam together through PartyKit with sound coming out.

- Set up PartyKit project (npx create partykit@latest), write JamRoom server class (~20 lines)

- Build phone PWA with NexusUI drum pads (Nexus.Matrix) + Tone.js + smplr

- QR code routing (instrument parameter in URL, PartySocket room ID)

- Computer client: same PWA with keyboard-to-MIDI mapping (A-K = notes, 1-4 = drums)

- PartyKit receives events, quantises to 1/16th grid, broadcasts to all clients

- Display client shows track lanes and plays audio through main speakers

- Deploy: npx partykit deploy. Test: 2 phones + 1 laptop jamming, sound plays on big screen

## Phase 2: Genre, Voice Command & Instruments (Hours 8–16)

Goal: Say “let’s jam with jazz” and it works. All 4 instruments playable. 4 humans + AI.

- Spin up Brev GPU instance, deploy FastAPI server with /ai/voice-command endpoint

- Voice command: Web Speech API → Brev GPT-4o intent parsing → PartyKit broadcasts genre config

- Genre selection loads correct smplr instruments + BPM + key across all clients

- ElevenLabs Music API generates backing track per genre (cached on Brev)

- Load pre-generated SFX one-shots per genre

- Build all 4 NexusUI instrument layouts (Matrix for drums, Piano for keys, Slider for bass, Position for guitar)

- Scale-locking: NexusUI components only offer notes in the current key/scale

- Master effects chain (reverb, compression) on display client

## Phase 3: AI Bandmate (Hours 16–24)

Goal: AI listens and jams along via Brev GPU.

- Display client captures 10-second audio buffer, sends to Brev /ai/listen endpoint

- Brev runs GPT-4o-audio-preview with structured prompt, returns MIDI JSON

- PartyKit broadcasts AI events into the room like any human player

- Display client shows AI’s lane (NexusUI Sequencer component) with visual flair

- Deploy /ai/hum-to-midi endpoint on Brev for Basic Pitch GPU inference

## Phase 4: Polish & Wow Moments (Hours 24+)

Goal: Demo-ready. Jaw-drop moments. AI scores and roasts the jam.

- **AI Scoring:** “Score us” voice command → capture 30-60s audio → Brev /ai/score endpoint → GPT-4o scores + feedback → ElevenLabs TTS reads it aloud through speakers

- **Score display:** Big number animates on screen (colour-coded), per-player feedback cards, phone players see their individual score

- Hum-to-MIDI: microphone input → Basic Pitch → synth notes in the mix

- Voice Changer on hummed input (optional)

- Visual polish: animations, particle effects on notes, glow on AI track

- Smooth genre transitions (crossfade between jams)

- “Jam Again” button after scoring resets to lobby

- Print nice QR code cards with instrument icons and colours

# 9. Tool Usage Summary

How every tool in the stack maps to the product:

| **Tool**                 | **What It Does In BAND**                                        | **Runs On**                |
|--------------------------|-----------------------------------------------------------------|----------------------------|
| PartyKit                 | Multiplayer rooms, WebSocket sync, broadcasting, quantisation   | Cloudflare edge (global)   |
| NexusUI                  | Pre-built instrument UI components (pads, keys, sliders, dials) | Browser (every client)     |
| Tone.js                  | Real-time audio engine, transport clock, effects                | Browser (every client)     |
| smplr                    | 128 GM instrument samples + drum machine from CDN               | Browser (every client)     |
| Web Speech API           | Captures voice commands (“jam with jazz”)                       | Browser (computer client)  |
| ElevenLabs Music API     | Generates genre backing track at session start                  | Brev → once per jam        |
| ElevenLabs SFX API       | Pre-generates genre-specific one-shots                          | Pre-hackathon prep         |
| ElevenLabs Voice Changer | Transforms hummed vocals (optional wow moment)                  | Brev → on demand           |
| ElevenLabs TTS (v3)      | Reads AI jam score feedback aloud through speakers              | Brev → after scoring       |
| ElevenLabs Voice Agents  | AI MC/hype person between jams (optional)                       | Brev → between jams        |
| GPT-4o-audio-preview     | Listens to mix + parses voice commands                          | Brev GPU → every 4-8 bars  |
| Basic Pitch              | Converts humming/singing to MIDI notes (GPU-accelerated)        | Brev GPU → on demand       |
| OpenAI Codex             | Helps build the app during the hackathon                        | Build time only            |
| Nvidia Brev              | GPU instance hosting all AI inference endpoints                 | Always — AI infrastructure |
| openDAW                  | Not used (prototype, no programmatic API)                       | N/A                        |
| AbletonMCP               | Backup: visual DAW on screen if time allows                     | Optional fallback          |

# 10. Risks & Mitigations

| **Risk**                              | **Impact**                             | **Mitigation**                                                                           |
|---------------------------------------|----------------------------------------|------------------------------------------------------------------------------------------|
| Voice command fails in noisy venue    | Can’t start jam via voice              | Fallback genre buttons on the big screen. Voice is the wow; buttons are the safety net.  |
| WebSocket latency on venue WiFi       | Players feel lag, breaks the vibe      | Quantise to 1/16th grid (absorbs up to ~140ms at 110 BPM). Test on venue network early.  |
| ElevenLabs Music API slow to generate | Dead air at session start              | Pre-generate 3-4 backing tracks per genre before the demo. Cache them.                   |
| GPT-4o-audio-preview latency          | AI bandmate feels delayed              | AI plays on next bar boundary, not immediately. Musical delay feels intentional.         |
| Phone audio context blocked           | No sound on phone                      | Require user tap to start (Web Audio API policy). Big play button on first screen.       |
| 4+ players desync over time           | Instruments drift apart                | Server sync pulse every 4 bars. Quantisation hides small drift. Re-sync on genre change. |
| Basic Pitch hum detection fails       | Hum feature doesn’t work in noisy room | Have a fallback: skip hum-to-MIDI and let people use the touchscreen instruments.        |

# 11. Why This Wins

**The opening is magic.** You walk up and say “Let’s jam with jazz.” The screen transforms. The room fills with sound. Before you’ve explained a single thing, the judges are already reaching for their phones. That’s the hook.

**Judges are IN the demo.** They’re not watching a slide deck. They’re holding an instrument, hearing themselves make music alongside three other people and an AI. You’re on the keyboard jamming with them. That shared experience is what wins hackathons.

**Technical depth is invisible.** Real-time WebSocket sync across 5 clients, audio ML inference, voice command parsing, quantisation algorithms, multi-device state management — all of it is hidden behind a tap-and-play interface. The complexity is felt, not explained.

**The AI bandmate is the narrative.** The story isn’t “we built a music app.” It’s “we built an AI that jams with you.” Human-AI collaboration in real time, zero barrier to entry, controlled by your voice. That’s the pitch.

**The scoring is the closer.** The jam ends. The room goes quiet. A voice speaks: “That was a 7.8 out of 10. The drums were locked in, but the synth player — mate, pick a lane.” Everyone laughs. The judges remember BAND not because of the code, but because of how it made them feel. That’s the difference between a hackathon project and a hackathon winner.

**Now go build it.**