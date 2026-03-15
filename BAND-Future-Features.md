# BAND — Future Feature Ideas

> Cool additions that could take BAND from hackathon demo to product. Ordered by impact vs effort.

---

## High Impact, Low Effort

### 1. AI Voice MC (ElevenLabs Voice Agent)
Deploy an ElevenLabs Voice Agent as the session's MC. It announces genre changes, hypes up the crowd between jams, reacts to scoring ("OH that was FIRE"), and gives live commentary. Uses the ElevenLabs Agents Platform with a custom charismatic voice.
- **Tools:** ElevenLabs Voice Agents MCP (already available)
- **Effort:** 2-3 hours
- **Wow factor:** Massive — the room hears a personality

### 2. Live Audience Mode
Spectators visit a URL and see a read-only view of the mixer with a "clap" button. Tapping sends applause events that show as particle effects on the big screen and increase the AI's energy level. Turns passive watchers into participants.
- **Tools:** New PartyKit route, simple UI
- **Effort:** 2 hours
- **Wow factor:** Whole room engaged, not just 4 players

### 3. Beat Drop / Breakdown Command
Voice command: "Drop it!" — all instruments cut to silence for 2 beats, then everything slams back in. Classic EDM move that's dramatic and easy to implement (just mute all playback for N beats then unmute).
- **Tools:** Tone.Transport scheduling
- **Effort:** 1 hour
- **Wow factor:** Instant crowd reaction

### 4. Vinyl Scratch Effect
Shake your phone while playing any instrument → triggers a vinyl scratch/rewind sound effect (pre-generated via ElevenLabs SFX). Uses DeviceMotion API to detect shake gesture.
- **Tools:** DeviceMotion API, ElevenLabs SFX
- **Effort:** 1-2 hours
- **Wow factor:** Physical interaction = memorable

### 5. Genre Mashup Mode
Voice command: "Mash it up!" — randomly combines elements from 2 genres. Jazz drums with EDM bass. Funk guitar with lo-fi keys. Generates unexpected but scale-locked combinations that always sound interesting.
- **Tools:** Existing genre system, random selection
- **Effort:** 2 hours
- **Wow factor:** Surprise + replay value

---

## High Impact, Medium Effort

### 6. Visual DJ Mode (WebGL)
Replace the canvas mixer with a WebGL visualiser. Audio-reactive particles, waveforms, and spectrums that pulse with the music. Each instrument gets a distinct visual style. Think Winamp visualiser meets concert stage lighting.
- **Tools:** Three.js or pixi.js, Web Audio analyser node
- **Effort:** 4-6 hours
- **Wow factor:** The display becomes a visual spectacle

### 7. Sample Pad Mode (5th Instrument)
A new instrument: a sample pad with 8 slots loaded with genre-specific one-shots (horns, risers, vocal chops, FX). Perfect for the person who wants to add flavour without playing melodically. Pre-generate all samples via ElevenLabs SFX.
- **Tools:** ElevenLabs SFX MCP, new instrument component
- **Effort:** 3-4 hours
- **Wow factor:** More sounds = richer jams

### 8. Battle Mode
Two teams jam separately for 60 seconds each, then the AI scores both and declares a winner. Adds competitive energy. Display shows a split-screen during the battle with team colours.
- **Tools:** Existing scoring, PartyKit room splitting
- **Effort:** 4-5 hours
- **Wow factor:** Competition drives engagement

### 9. Chord Progression Suggestions
AI suggests the next chord in real time. A small overlay on the guitar/synth UI shows "Try Fm7 next →" based on what's been played. Helps beginners create musical progressions without theory knowledge.
- **Tools:** GPT-4o-mini or simple music theory rules
- **Effort:** 3 hours
- **Wow factor:** Educational + sounds better

### 10. Phone-as-Theremin
Use the phone's accelerometer as a theremin. Tilt = pitch, distance from face (proximity sensor) = volume. No tapping needed — just wave your phone through the air to play. Map to a synth pad sound.
- **Tools:** DeviceOrientation + DeviceMotion API
- **Effort:** 3-4 hours
- **Wow factor:** Magical — play music by waving your phone

---

## Medium Impact, Low Effort

### 11. Haptic Feedback Patterns
Different haptic patterns for each instrument. Drums get a sharp buzz. Bass gets a deep rumble. Synth gets a soft pulse. Makes the phone feel alive.
- **Tools:** navigator.vibrate() with patterns
- **Effort:** 30 minutes
- **Wow factor:** Subtle but polished

### 12. Player Avatars / Emoji
On the "Tap to Join" screen, pick an emoji avatar. It appears on the big screen next to your track lane. Adds personality with zero effort.
- **Tools:** Simple emoji picker, PartyKit state
- **Effort:** 1 hour
- **Wow factor:** Personal touch

### 13. Session History
Save completed sessions (JSON) to localStorage. "Past Jams" page shows a timeline of your sessions with scores. Can replay any past jam from the playback view.
- **Tools:** localStorage, existing playback engine
- **Effort:** 2 hours
- **Wow factor:** Persistence = feeling of progress

### 14. Tempo Tap
Tap a button rhythmically on the display to set the BPM manually. Average the intervals between taps. Common DJ tool, easy to implement.
- **Tools:** Simple averaging math
- **Effort:** 30 minutes
- **Wow factor:** Intuitive control

### 15. Countdown Before Jam
After genre selection, show a 3-2-1 countdown with audio clicks (like a metronome). Helps players start in sync. Small touch that makes the first bar sound tight.
- **Tools:** Tone.js scheduling, CSS animation
- **Effort:** 1 hour
- **Wow factor:** Professional feel

---

## Stretch / Post-Hackathon

### 16. AI Lyric Generator
After a jam, the AI writes lyrics that match the vibe. Display them karaoke-style on the big screen. Next jam: someone sings along. Uses GPT-4o with the genre/mood context.

### 17. Spotify/Apple Music Integration
Export the backing track + MIDI as a rough mix, upload to a "BAND Jams" playlist. Share a link: "Listen to what we made at the hackathon."

### 18. Multi-Room Battles
Two separate physical locations jam simultaneously, connected via PartyKit rooms. AI judges both remotely. Livestream both on a split-screen display.

### 19. Physical MIDI Controller Support
Support Web MIDI API for people who bring real instruments. Plug in a MIDI keyboard and it just works — same event schema as touch/keyboard.

### 20. AI Music Video
After scoring, generate a short music video using AI image generation (DALL-E / Stability AI) synced to the playback. Abstract visuals matching the genre and vibe description.

---

*Pick the ones that make judges go "wow" and build those first. Everything else is gravy.*
