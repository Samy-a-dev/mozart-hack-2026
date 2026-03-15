# BAND — Feature Addendum: Session Recording & Playback (Producer Mode)

> **Priority:** Phase 4 (after core instruments + display are working)
> **Status:** IMPLEMENTED
> **Dependencies:** PartyKit events, Tone.js Transport, Display client

---

## Implementation Summary

### What was built:

1. **Recording** (`src/recording/SessionRecorder.ts`) — Automatically records all MIDI events from jam start. One line in handleEvent pushes to sessionTimeline[].

2. **Playback Engine** (`src/recording/PlaybackEngine.ts`) — Tone.Transport-based playback with play/pause/seek/loop/mute/solo.

3. **Playback UI** (`src/display/PlaybackView.tsx`) — DAW-style producer mode with:
   - Canvas note visualization with playhead
   - Transport controls: Play/Pause, Rewind, Fast Forward, Loop toggle
   - Scrub bar with click-to-seek and loop region drag
   - Mute (M) and Solo (S) buttons per track lane
   - Keyboard shortcuts: Space=play/pause, Home=rewind, End=ff, L=loop

4. **Export** — Three formats:
   - MIDI export (`src/recording/exportMidi.ts`) via @tonejs/midi
   - WAV export (`src/recording/exportWav.ts`) via Tone.Offline
   - JSON export (`src/recording/exportJson.ts`)

5. **Score Integration** — "Review Jam" button on score screen transitions to playback view. "Score This Section" available when loop is set.

### Files created:
- `src/recording/SessionRecorder.ts`
- `src/recording/PlaybackEngine.ts`
- `src/recording/exportMidi.ts`
- `src/recording/exportWav.ts`
- `src/recording/exportJson.ts`
- `src/display/PlaybackView.tsx`

### Files modified:
- `src/App.tsx` — Added "playback" view, recording ref, event recording
- `src/audio/engine.ts` — Added stopAllNotes()
- `src/display/ScoreDisplay.tsx` — Added "Review Jam" button
- `src/styles.css` — Playback view styles
- `package.json` — Added @tonejs/midi dependency
