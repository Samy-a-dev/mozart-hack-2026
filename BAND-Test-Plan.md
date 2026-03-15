# BAND — Test Plan & QA Checklist

> **Test Plan v1.0 | March 2026 | Mesona AI**
>
> *Smoke Tests, Integration Tests, Multi-Device Tests & Demo Rehearsal. Run these tests after each build phase. The final section is a full demo rehearsal — run it 3 times before presenting to judges.*

---


# 1. Test Strategy

This test plan is designed for a hackathon — fast, practical, no frameworks. Every test is manual and can be run by one person with a laptop + phone. Tests are ordered by build phase so you can validate as you go.

**Test types:**

- **Smoke tests (T1):** Does the basic thing work at all? Run after each build step.

- **Instrument tests (T2):** Does each phone instrument produce correct sound and send correct events?

- **Multi-device sync tests (T3):** Do events from one device play on all others in sync?

- **AI pipeline tests (T4):** Does the Brev AI server respond correctly?

- **Voice command tests (T5):** Does speech recognition and genre parsing work?

- **Scoring tests (T6):** Does the AI score the session and speak feedback?

- **Failure & recovery tests (T7):** What happens when things go wrong?

- **Performance tests (T8):** Are latency and load times within targets?

- **Demo rehearsal (T9):** Full end-to-end run simulating the real hackathon demo. Run 3 times.

**Equipment needed:**

- 1 laptop (your computer client + display client in split screen or separate monitor)

- 3 phones (borrow from teammates if needed — iPhone + Android mix is ideal)

- 1 external speaker or monitor with speakers (for the big screen audio)

- Stable WiFi (or mobile hotspot as backup)

# 2. T1: Smoke Tests (Run After Each Build Step)

These are the “does it turn on” tests. Quick, binary, pass/fail.

| **\#** | **Test Case**               | **Steps**                                                               | **Expected Result**                                                               | **Pass?** |
|--------|-----------------------------|-------------------------------------------------------------------------|-----------------------------------------------------------------------------------|-----------|
| T1.1   | **PartyKit server deploys** | Run npx partykit deploy. Check CLI output.                              | Deploy succeeds. URL printed. No errors.                                          | ☐         |
| T1.2   | **Client loads in browser** | Open the PartyKit URL in Chrome on laptop.                              | Page loads. No console errors. White screen or lobby UI visible.                  | ☐         |
| T1.3   | **WebSocket connects**      | Open browser DevTools > Network > WS tab. Check for active WebSocket. | WebSocket connection to partykit.dev is open and stays connected.                 | ☐         |
| T1.4   | **Two tabs sync**           | Open app in two browser tabs. Send a test event from tab 1.             | Tab 2 receives the event (visible in console or UI update).                       | ☐         |
| T1.5   | **Audio context activates** | Click/tap the Join button. Check console for Tone.js startup.           | No 'AudioContext was not allowed to start' error. Tone.context.state = 'running'. | ☐         |
| T1.6   | **First sound plays**       | Trigger a drum pad (click or tap).                                      | Drum sound plays through speakers. No crackling, no delay longer than ~50ms.      | ☐         |
| T1.7   | **Phone loads via QR**      | Scan QR code with phone camera.                                         | Browser opens. Page loads. 'Tap to Join' button visible within 3 seconds.         | ☐         |
| T1.8   | **Brev instance responds**  | curl https://[brev-endpoint]/health                                   | Returns {"status": "ok"} with HTTP 200.                                           | ☐         |
| T1.9   | **Samples load from CDN**   | Open Network tab. Load any instrument. Check smplr requests.            | Soundfont files load from CDN. No 404s. Total load time < 2s.                    | ☐         |

# 3. T2: Instrument Tests (Each Instrument Solo)

Test each phone instrument individually before combining them. One phone, one instrument, one person.

## T2.A: Drums

| **\#** | **Test Case**                  | **Steps**                                                     | **Expected Result**                                                                      | **Pass?** |
|--------|--------------------------------|---------------------------------------------------------------|------------------------------------------------------------------------------------------|-----------|
| T2.A1  | **All 4 pads produce sound**   | Tap each pad: kick, snare, hi-hat, clap.                      | Each pad produces a distinct drum sound. No silence on any pad.                          | ☐         |
| T2.A2  | **Velocity responds to force** | Tap a pad softly, then hard.                                  | Soft tap is quieter. Hard tap is louder. (If force not supported, fixed velocity is OK.) | ☐         |
| T2.A3  | **Hold triggers roll**         | Press and hold the kick pad for 2 seconds.                    | Kick repeats in 16th note pattern while held. Stops when released.                       | ☐         |
| T2.A4  | **Visual feedback on tap**     | Tap any pad and watch the UI.                                 | Pad visually reacts (scales down, colour change, or ripple effect) on touch.             | ☐         |
| T2.A5  | **Genre changes drum sounds**  | Switch genre from jazz to funk (via voice command or button). | Drum sounds change. Jazz = brush kit. Funk = tight kit. Audibly different.               | ☐         |

## T2.B: Bass

| **\#** | **Test Case**                       | **Steps**                                                  | **Expected Result**                                                            | **Pass?** |
|--------|-------------------------------------|------------------------------------------------------------|--------------------------------------------------------------------------------|-----------|
| T2.B1  | **Note buttons produce bass sound** | Tap each note button.                                      | Each button plays a bass note at the correct pitch. All notes are in scale.    | ☐         |
| T2.B2  | **Scale-locking works**             | Count the visible note buttons. Compare to scale notes.    | Only notes in the current key/scale are shown. No out-of-scale notes.          | ☐         |
| T2.B3  | **Pitch bend slider works**         | Hold a note, then slide the pitch bend slider up and down. | Pitch bends smoothly up/down by ~2 semitones. Returns to normal when released. | ☐         |
| T2.B4  | **Octave shift works**              | Swipe left/right (or tap octave buttons) to shift octave.  | Notes shift to next octave. Audibly higher or lower.                           | ☐         |
| T2.B5  | **Genre changes bass sound**        | Switch genre from jazz to EDM.                             | Bass sound changes. Jazz = acoustic upright. EDM = synth bass.                 | ☐         |

## T2.C: Synth / Keys

| **\#** | **Test Case**                | **Steps**                                                 | **Expected Result**                                                        | **Pass?** |
|--------|------------------------------|-----------------------------------------------------------|----------------------------------------------------------------------------|-----------|
| T2.C1  | **Piano keys produce sound** | Tap several keys across the keyboard.                     | Each key plays a synth/piano note at correct pitch. All in scale.          | ☐         |
| T2.C2  | **Multi-touch chords work**  | Touch 3 keys simultaneously with 3 fingers.               | All 3 notes play at once. No dropped notes.                                | ☐         |
| T2.C3  | **Filter dial changes tone** | Play a note, then rotate the filter dial from 0% to 100%. | Sound gets brighter (more treble) as filter opens. Audible difference.     | ☐         |
| T2.C4  | **Reverb dial adds space**   | Play a note with reverb at 0%, then at 80%.               | At 0% = dry sound. At 80% = clear reverb tail after note release.          | ☐         |
| T2.C5  | **Note off on release**      | Press a key, hold for 2 seconds, release.                 | Note sustains while held. Stops (with release envelope) when finger lifts. | ☐         |

## T2.D: Guitar

| **\#** | **Test Case**                            | **Steps**                                                    | **Expected Result**                                                                    | **Pass?** |
|--------|------------------------------------------|--------------------------------------------------------------|----------------------------------------------------------------------------------------|-----------|
| T2.D1  | **Chord buttons highlight**              | Tap each of the 4 chord buttons.                             | Tapped chord highlights. Previous chord unhighlights. Only one active at a time.       | ☐         |
| T2.D2  | **Strum produces chord**                 | Select a chord, then swipe vertically across the strum zone. | 6 notes play in rapid sequence forming the selected chord. Sounds like a guitar strum. | ☐         |
| T2.D3  | **Strum speed = velocity**               | Strum slowly, then strum fast.                               | Slow strum = quieter, gentler. Fast strum = louder, more aggressive.                   | ☐         |
| T2.D4  | **Individual string taps**               | Tap on a single string line in the strum zone.               | Only that one note plays (the corresponding note from the current chord).              | ☐         |
| T2.D5  | **Chord buttons update on genre change** | Switch genre/key.                                            | Chord buttons show new diatonic chords for the new key.                                | ☐         |

## T2.E: Computer Keyboard

| **\#** | **Test Case**                        | **Steps**                                                  | **Expected Result**                                                   | **Pass?** |
|--------|--------------------------------------|------------------------------------------------------------|-----------------------------------------------------------------------|-----------|
| T2.E1  | **A-K keys play notes (synth mode)** | Select synth instrument on laptop. Press keys A through K. | Each key plays a different note in the scale. A = root, K = octave.   | ☐         |
| T2.E2  | **1-4 keys play drums (drum mode)**  | Select drums on laptop. Press 1, 2, 3, 4.                  | 1 = kick, 2 = snare, 3 = hi-hat, 4 = clap.                            | ☐         |
| T2.E3  | **Space bar sustains**               | Hold space while pressing a note key.                      | Note sustains as long as space is held.                               | ☐         |
| T2.E4  | **Z/X shifts octave**                | Press Z, then play a note. Press X, then play same note.   | Z = lower octave. X = higher octave. Audible pitch difference.        | ☐         |
| T2.E5  | **No key repeat stutter**            | Hold down the A key for 3 seconds.                         | Note triggers once, sustains. No rapid re-triggering from key repeat. | ☐         |

# 4. T3: Multi-Device Sync Tests

The core of the experience. These tests require 2+ devices connected to the same PartyKit room.

| **\#** | **Test Case**                               | **Steps**                                                                      | **Expected Result**                                                                                        | **Pass?** |
|--------|---------------------------------------------|--------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|-----------|
| T3.1   | **Phone event plays on laptop**             | Phone (drums) taps kick. Listen on laptop.                                     | Kick sound plays on laptop within ~200ms of phone tap.                                                     | ☐         |
| T3.2   | **Laptop event plays on phone**             | Press drum key on laptop. Listen on phone.                                     | Drum sound plays on phone speaker within ~200ms.                                                           | ☐         |
| T3.3   | **3 phones + 1 laptop all hear each other** | Connect all 4 devices. Each plays one note in sequence.                        | All 4 devices hear all 4 notes. No missing events.                                                         | ☐         |
| T3.4   | **Quantisation audible**                    | On two devices, tap drums at deliberately sloppy timing.                       | On the display client output, hits sound tighter than what was tapped. Quantisation is smoothing timing.   | ☐         |
| T3.5   | **Display shows all players**               | Connect 3 phones + 1 laptop. Check big screen.                                 | 4 track lanes visible + AI lane. Each player's colour and name shown.                                      | ☐         |
| T3.6   | **Late joiner syncs**                       | Start a jam with 2 players. After 30 seconds, a 3rd player scans QR and joins. | 3rd player hears the current jam immediately. Their instrument appears on the display. No desync.          | ☐         |
| T3.7   | **Genre change syncs all devices**          | Host says 'Switch to funk' or presses genre button.                            | ALL connected devices switch genre within 3 seconds. New samples load. BPM changes.                        | ☐         |
| T3.8   | **No audio echo / doubling**                | Play a single drum hit on phone. Listen on the display speaker.                | One hit heard, not two. (If phone speaker + display speaker both play, that's OK — but no doubled events.) | ☐         |
| T3.9   | **5 simultaneous players don't lag**        | All 4 humans play actively for 60 seconds. AI is also sending events.          | No noticeable lag increase. No dropped events. Audio remains clean.                                        | ☐         |

# 5. T4: AI Pipeline Tests

Test the Brev AI server endpoints individually, then integrated with PartyKit.

## T4.A: Brev Endpoint Tests (Isolated)

| **\#** | **Test Case**                           | **Steps**                                                                   | **Expected Result**                                                                                     | **Pass?** |
|--------|-----------------------------------------|-----------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|-----------|
| T4.A1  | **/ai/voice-command parses genre**      | curl -X POST [brev]/ai/voice-command -d '{"text": "let's jam with jazz"}' | Returns JSON: {"genre": "jazz", "bpm": 120, "key": "Bb", "scale": "major"}                              | ☐         |
| T4.A2  | **/ai/voice-command handles tempo**     | curl -d '{"text": "something funky, 100 BPM"}'                              | Returns genre: funk, bpm: 100. Custom BPM overrides default.                                            | ☐         |
| T4.A3  | **/ai/listen returns MIDI**             | Send a 10-second audio WAV to /ai/listen with genre context.                | Returns JSON with notes array [{note, startBeat, duration, instrument}]. Valid MIDI values.           | ☐         |
| T4.A4  | **/ai/hum-to-midi converts audio**      | Record 4 bars of humming. Send WAV to /ai/hum-to-midi.                      | Returns MIDI note events. Notes are recognisable as the hummed melody.                                  | ☐         |
| T4.A5  | **/ai/score returns structured scores** | Send 30 seconds of jam audio to /ai/score with session metadata.            | Returns JSON with overallScore (0-10), per-instrument scores, vibeDescription, spokenFeedback text.     | ☐         |
| T4.A6  | **/ai/score returns TTS audio**         | Check if /ai/score response includes a TTS audio URL or base64 audio.       | Response includes ttsAudioUrl or ttsAudioBase64. Audio is playable and matches the spokenFeedback text. | ☐         |
| T4.A7  | **Brev latency under target**           | Time each endpoint with curl -w '%{time_total}'.                            | /ai/voice-command < 2s. /ai/listen < 3s. /ai/hum-to-midi < 1s. /ai/score < 8s (includes TTS gen).   | ☐         |

## T4.B: AI Integration Tests (With PartyKit)

| **\#** | **Test Case**                      | **Steps**                                               | **Expected Result**                                                                 | **Pass?** |
|--------|------------------------------------|---------------------------------------------------------|-------------------------------------------------------------------------------------|-----------|
| T4.B1  | **AI bandmate appears on display** | Start a jam session. Wait 4-8 bars.                     | AI track lane appears on the big screen. Label shows AI instrument name.            | ☐         |
| T4.B2  | **AI plays notes in sync**         | Jam for 30 seconds. Watch/listen for AI notes.          | AI notes play on beat. Sound musically relevant to the genre/key. Not random noise. | ☐         |
| T4.B3  | **AI fills gaps**                  | Start a jam with only drums and guitar. No bass player. | AI should eventually play bass or a low-register instrument to fill the gap.        | ☐         |
| T4.B4  | **AI doesn't overpower**           | 4 humans playing actively. Listen to AI mix level.      | AI is audible but not louder than any human player. Complementary, not dominant.    | ☐         |
| T4.B5  | **AI can be toggled**              | Say 'Drop the AI' or press AI toggle button.            | AI stops playing. Track lane goes grey/muted. Say 'Bring in the AI' to restart.     | ☐         |

# 6. T5: Voice Command Tests

Test in a quiet room first, then in a noisy environment (simulate hackathon floor).

| **\#** | **Test Case**                    | **Steps**                                                 | **Expected Result**                                                                          | **Pass?** |
|--------|----------------------------------|-----------------------------------------------------------|----------------------------------------------------------------------------------------------|-----------|
| T5.1   | **Speech recognition activates** | Open lobby screen. Check for mic icon pulsing.            | Mic icon visible and animated. Browser has mic permission granted.                           | ☐         |
| T5.2   | **'Let's jam with jazz' works**  | Say 'Let's jam with jazz' clearly.                        | Screen transitions to mixer. Genre = jazz. BPM and key set. Backing track starts.            | ☐         |
| T5.3   | **'Switch to funk' mid-session** | During a jam, say 'Switch to funk'.                       | Genre crossfades. Samples swap. BPM changes. All devices update within 3 seconds.            | ☐         |
| T5.4   | **'Speed it up' works**          | During a jam, say 'Speed it up'.                          | BPM increases by ~10. Audible tempo increase on all devices.                                 | ☐         |
| T5.5   | **'Score us' triggers scoring**  | After jamming for 60+ seconds, say 'Score us'.            | Score request triggers. Within 8 seconds, score appears on screen and voice speaks feedback. | ☐         |
| T5.6   | **Fallback buttons work**        | Without speaking, click a genre button on the big screen. | Genre loads. Same behaviour as voice command but via click.                                  | ☐         |
| T5.7   | **Noisy room test**              | Play music from a phone nearby. Try voice command.        | Commands still recognised OR fallback buttons are clearly visible and usable.                | ☐         |
| T5.8   | **Unrecognised command handled** | Say something random like 'Order me a pizza'.             | No crash. Nothing happens or a brief 'Didn't catch that' message appears.                    | ☐         |

# 7. T6: AI Scoring & Voice Feedback Tests

| **\#** | **Test Case**                      | **Steps**                                                     | **Expected Result**                                                                              | **Pass?** |
|--------|------------------------------------|---------------------------------------------------------------|--------------------------------------------------------------------------------------------------|-----------|
| T6.1   | **Score displays on big screen**   | Trigger scoring after a 60-second jam.                        | Large score number (e.g. 7.8) animates onto screen. Colour-coded (green/amber/red).              | ☐         |
| T6.2   | **Per-instrument feedback shows**  | Check below the main score on the big screen.                 | Cards for each player showing their instrument, individual score, and one-line feedback.         | ☐         |
| T6.3   | **Voice speaks the feedback**      | Listen to speakers after score appears.                       | ElevenLabs TTS voice reads the feedback aloud. Warm, expressive, entertaining tone.              | ☐         |
| T6.4   | **Voice matches displayed text**   | Compare what the voice says to what's on screen.              | Spoken feedback matches or closely paraphrases the spokenFeedback text. No weird TTS glitches.   | ☐         |
| T6.5   | **Phone shows individual score**   | After scoring, check each phone's screen.                     | Each phone displays that player's instrument score and feedback.                                 | ☐         |
| T6.6   | **Jam Again button appears**       | After score is displayed, look for reset button.              | 'Jam Again' button visible on big screen. Tapping it returns to lobby/genre selection.           | ☐         |
| T6.7   | **Score is contextually relevant** | Jam badly on purpose (random tapping, no rhythm). Then score. | Score is lower (below 5). Feedback mentions timing or coherence issues. Not just generic praise. | ☐         |
| T6.8   | **Score a good jam**               | Jam with actual rhythm and coordination. Then score.          | Score is higher (7+). Feedback mentions specific positive aspects. Feels earned.                 | ☐         |

# 8. T7: Failure & Recovery Tests

Things will go wrong at the hackathon. These tests verify graceful degradation.

| **\#** | **Test Case**                    | **Steps**                                                                                  | **Expected Result**                                                                                                                 | **Pass?** |
|--------|----------------------------------|--------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|-----------|
| T7.1   | **Phone disconnects mid-jam**    | While a phone is playing, toggle airplane mode on the phone for 5 seconds, then re-enable. | PartySocket auto-reconnects. Phone resumes playing. Other players don't crash. Display removes and re-adds the player lane.         | ☐         |
| T7.2   | **Brev endpoint is unreachable** | Temporarily block the Brev URL (or shut down the server). Try voice command.               | Voice command fails gracefully. Error message shown or fallback genre buttons work. No crash.                                       | ☐         |
| T7.3   | **No GPU / AI unavailable**      | Jam without Brev running at all.                                                           | Multiplayer jam works perfectly without AI. AI lane just doesn't appear. Core experience is intact.                                 | ☐         |
| T7.4   | **Slow WiFi simulation**         | Throttle network in DevTools to Slow 3G. Try playing drums.                                | Local audio still plays instantly. Broadcast to other devices is delayed but doesn't crash. Quantisation absorbs most of the delay. | ☐         |
| T7.5   | **AudioContext suspended**       | Open the app without tapping anything. Try to play a sound.                                | No sound plays. 'Tap to Join' button is clearly visible. After tapping, audio works.                                                | ☐         |
| T7.6   | **ElevenLabs Music API fails**   | Start a genre with invalid/expired ElevenLabs key.                                         | Backing track doesn't load, but the jam can still proceed with just the player instruments. No crash.                               | ☐         |
| T7.7   | **GPT-4o returns bad JSON**      | Mock /ai/score to return malformed JSON.                                                   | Display shows generic 'Great vibes!' message. No crash. TTS doesn't play.                                                           | ☐         |
| T7.8   | **5th phone tries to join**      | With 4 players already connected, a 5th device scans a QR code.                            | Either joins as a 5th instrument or sees a 'Room full' message. No crash. Existing players unaffected.                              | ☐         |

# 9. T8: Performance Tests

Measure against the non-functional requirements in the PRD.

| **\#** | **Test Case**                        | **Steps**                                                                                    | **Expected Result**                                                                        | **Pass?** |
|--------|--------------------------------------|----------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|-----------|
| T8.1   | **Local audio latency < 50ms**      | In Chrome DevTools, Performance tab. Record a drum tap. Measure touch event to audio output. | Time from touchstart event to first audio sample output is under 50ms.                     | ☐         |
| T8.2   | **PartyKit round-trip < 150ms**     | Add timestamp to outgoing event. Log timestamp delta on receiving client.                    | Average round-trip (send event from phone, receive on laptop) is under 150ms.              | ☐         |
| T8.3   | **QR to first note < 5 seconds**    | Stopwatch from QR scan to first playable sound.                                              | Under 5 seconds: page load + tap Join + samples load + first tap produces sound.           | ☐         |
| T8.4   | **Sample load time < 2 seconds**    | Open Network tab. Clear cache. Load a genre.                                                 | All smplr + SFX samples loaded within 2 seconds.                                           | ☐         |
| T8.5   | **JS bundle < 500KB**               | Run build. Check output size (Vite shows this).                                              | Initial JS bundle (before samples) is under 500KB gzipped.                                 | ☐         |
| T8.6   | **No audio glitches over 2 minutes** | Jam with 4 players + AI for 2 full minutes. Listen carefully.                                | No clicks, pops, dropouts, or audio artifacts. Clean continuous audio.                     | ☐         |
| T8.7   | **Score + TTS total < 10 seconds**  | Time from 'Score us' command to voice starting to speak.                                     | Under 10 seconds total (audio capture + GPT-4o scoring + TTS generation + playback start). | ☐         |
| T8.8   | **Memory stable over 5 minutes**     | Open Chrome Task Manager. Monitor memory during a 5-minute jam.                              | Memory usage stays stable (no continuous growth). Under 200MB for the tab.                 | ☐         |

# 10. T9: Full Demo Rehearsal

**Run this 3 times before the real demo.** This is the exact sequence the judges will experience. Time each run. Fix anything that breaks. The 3rd run should be flawless.

### Pre-Demo Checklist

- **☐ Brev instance is running** and /health returns 200

- **☐ PartyKit is deployed** and accessible at your URL

- **☐ QR code cards are printed** (4-6 cards, correct URLs, correct room ID)

- **☐ Laptop is connected to venue WiFi** (or your hotspot)

- **☐ External speaker/monitor is connected** and audio output is set correctly

- **☐ Browser tabs ready:** Tab 1 = display client (big screen). Tab 2 = your instrument (keyboard client).

- **☐ 3 phones are charged** and have WiFi connected

- **☐ Backing tracks are cached** on Brev (pre-generated, not relying on live API call)

- **☐ Volume levels set** (big screen speakers loud enough for the room but not clipping)

- **☐ Laptop mic enabled** for voice commands (check browser permissions)

### Demo Script (Time Target: 3 Minutes)

| **\#** | **Test Case**                | **Steps**                                                                                     | **Expected Result**                                                                                                                  | **Pass?** |
|--------|------------------------------|-----------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------|-----------|
| D1     | **Opening — Voice command**  | Walk up to the table. Say: 'Let's jam with jazz.' Wait for screen to transition.              | Big screen lights up. Genre = Jazz. BPM + key displayed. Backing track fades in. QR codes visible. [Target: 5 seconds]             | ☐         |
| D2     | **Judges join**              | Hand QR cards to 3 people. 'Scan this, pick drums / bass / synth.' Wait for them to tap Join. | All 3 phones show instrument UI. All 3 lanes appear on the big screen. [Target: 15 seconds per person]                             | ☐         |
| D3     | **You join on keyboard**     | Press 4 on your keyboard to select guitar (or your preferred instrument).                     | Your lane appears on display. You can play via keyboard. [Target: 3 seconds]                                                       | ☐         |
| D4     | **Jam session (30 seconds)** | Everyone plays. Encourage the judges: 'Just tap the pads!' 'Try swiping on the strum zone!'   | Music comes together. Sounds good thanks to quantisation + scale-locking. People are smiling. AI fills in. [Target: 30-60 seconds] | ☐         |
| D5     | **Genre switch**             | Say: 'Switch to funk!' mid-jam.                                                               | Genre crossfades. New sounds load. BPM shifts. Jam evolves. Judges go 'whoa.' [Target: 5 seconds]                                  | ☐         |
| D6     | **Hum-to-MIDI (optional)**   | If time allows: tap mic button on phone, hum 4 bars of a melody.                              | Hummed melody plays back as synth notes. Visible on display as a new lane.                                                           | ☐         |
| D7     | **Scoring — the closer**     | Say: 'Score us!' Everyone stops playing. Wait.                                                | Score animates on screen. Voice speaks: 'That was a 7.8 out of 10...' with per-player feedback. Room laughs. [Target: 10 seconds]  | ☐         |
| D8     | **Wrap**                     | Say: 'That's BAND. AI-powered jam sessions. No skill required.'                               | Judges remember it. They had fun. They touched it. They heard themselves make music.                                                 | ☐         |

### Post-Rehearsal Notes

**Run 1 timestamp:** ___ min ___ sec — Issues: ________________________________

**Run 2 timestamp:** ___ min ___ sec — Issues: ________________________________

**Run 3 timestamp:** ___ min ___ sec — Issues: ________________________________

**Common issues to fix between runs:**

- Audio context not starting → make the 'Tap to Join' button bigger and more obvious

- WiFi latency spikes → switch to mobile hotspot

- Voice command not picking up → speak louder / closer to mic, or use fallback buttons

- Backing track not ready → pre-cache more aggressively, or start with a simpler genre

- Score takes too long → reduce audio capture from 60s to 30s

- TTS voice sounds robotic → lower stability to 0.2 in ElevenLabs config

- Display too cluttered → reduce visual elements, increase font sizes

- Judges confused about what to do → add clearer on-screen instructions or physically demonstrate first

**If Run 3 is clean, you're ready. Go win it.**