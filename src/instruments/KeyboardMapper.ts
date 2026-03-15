import { playDrum, playBass, stopBass, playSynth, stopSynth, playStrum, playGuitar } from "../audio/engine";
import type { GenreConfig } from "../audio/genres";
import type { InstrumentType } from "../types";

// Maps keyboard keys to musical actions
const NOTE_KEYS = ["a", "s", "d", "f", "g", "h", "j", "k"];
const DRUM_KEYS = ["1", "2", "3", "4"];
const DRUM_NAMES = ["kick", "snare", "hihat", "clap"];

interface KeyboardMapperOptions {
  instrument: InstrumentType;
  genre: GenreConfig;
  send: (event: any) => void;
}

export function createKeyboardMapper(options: KeyboardMapperOptions) {
  const { instrument, genre, send } = options;
  const pressedKeys = new Set<string>();
  let octaveOffset = 0;
  let velocity = 100;
  let sustain = false;
  let activeChord = 0;

  const getScaleNotes = () => {
    return genre.scaleNotes.map((n) => n + octaveOffset * 12);
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();

    // Prevent key repeat
    if (pressedKeys.has(key)) return;
    pressedKeys.add(key);

    // Octave shift
    if (key === "z") {
      octaveOffset = Math.max(-2, octaveOffset - 1);
      return;
    }
    if (key === "x") {
      octaveOffset = Math.min(2, octaveOffset + 1);
      return;
    }

    // Velocity control
    if (key === "arrowup") {
      velocity = Math.min(127, velocity + 10);
      return;
    }
    if (key === "arrowdown") {
      velocity = Math.max(30, velocity - 10);
      return;
    }

    // Sustain
    if (key === " ") {
      e.preventDefault();
      sustain = true;
      if (instrument === "guitar") {
        // Space = strum in guitar mode
        const chordNotes = genre.chords[activeChord]?.notes || [];
        const strumNotes: number[] = [];
        for (let i = 0; i < 6; i++) {
          strumNotes.push(chordNotes[i % chordNotes.length] + (i < 3 ? 0 : 12));
        }
        playStrum(strumNotes, velocity, "down");
        strumNotes.forEach((note, i) => {
          setTimeout(() => {
            send({
              type: "note_on",
              instrument: "guitar",
              note,
              velocity,
              timestamp: Date.now(),
            });
          }, i * 10);
        });
      }
      return;
    }

    // Instrument-specific mappings
    if (instrument === "drums") {
      const drumIndex = DRUM_KEYS.indexOf(key);
      if (drumIndex >= 0) {
        const drumName = DRUM_NAMES[drumIndex];
        playDrum(drumName, velocity);
        send({
          type: "note_on",
          instrument: "drums",
          note: drumName,
          velocity,
          timestamp: Date.now(),
        });
      }
      // A-K also work as drums on keyboard
      const noteKeyIndex = NOTE_KEYS.indexOf(key);
      if (noteKeyIndex >= 0 && noteKeyIndex < 4) {
        const drumName = DRUM_NAMES[noteKeyIndex];
        playDrum(drumName, velocity);
        send({
          type: "note_on",
          instrument: "drums",
          note: drumName,
          velocity,
          timestamp: Date.now(),
        });
      }
      return;
    }

    if (instrument === "guitar") {
      // 1-4 = chord selection
      const chordIndex = DRUM_KEYS.indexOf(key);
      if (chordIndex >= 0 && chordIndex < genre.chords.length) {
        activeChord = chordIndex;
        return;
      }
      // A-H = individual string plucks
      const stringIndex = NOTE_KEYS.indexOf(key);
      if (stringIndex >= 0 && stringIndex < 6) {
        const chordNotes = genre.chords[activeChord]?.notes || [];
        const note = chordNotes[stringIndex % chordNotes.length] + (stringIndex < 3 ? 0 : 12);
        playGuitar(note, velocity);
        send({
          type: "note_on",
          instrument: "guitar",
          note,
          velocity,
          timestamp: Date.now(),
        });
      }
      return;
    }

    // Bass / Synth mode
    const noteKeyIndex = NOTE_KEYS.indexOf(key);
    if (noteKeyIndex >= 0) {
      const notes = getScaleNotes();
      const note = notes[noteKeyIndex % notes.length];
      if (note === undefined) return;

      if (instrument === "bass") {
        playBass(note, velocity);
        send({
          type: "note_on",
          instrument: "bass",
          note,
          velocity,
          timestamp: Date.now(),
        });
      } else if (instrument === "synth") {
        playSynth(note, velocity);
        send({
          type: "note_on",
          instrument: "synth",
          note,
          velocity,
          timestamp: Date.now(),
        });
      }
    }

    // 1-4 = octave selection in bass/synth mode
    const octaveKey = DRUM_KEYS.indexOf(key);
    if (octaveKey >= 0 && (instrument === "bass" || instrument === "synth")) {
      octaveOffset = octaveKey - 1; // -1, 0, 1, 2
    }
  };

  const handleKeyUp = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    pressedKeys.delete(key);

    if (key === " ") {
      sustain = false;
      return;
    }

    // Release notes for bass/synth
    if (instrument === "bass" || instrument === "synth") {
      const noteKeyIndex = NOTE_KEYS.indexOf(key);
      if (noteKeyIndex >= 0 && !sustain) {
        const notes = getScaleNotes();
        const note = notes[noteKeyIndex % notes.length];
        if (note === undefined) return;

        if (instrument === "bass") {
          stopBass(note);
        } else {
          stopSynth(note);
        }
        send({
          type: "note_off",
          instrument,
          note,
          timestamp: Date.now(),
        });
      }
    }
  };

  // Attach listeners
  document.addEventListener("keydown", handleKeyDown);
  document.addEventListener("keyup", handleKeyUp);

  // Return cleanup function
  return () => {
    document.removeEventListener("keydown", handleKeyDown);
    document.removeEventListener("keyup", handleKeyUp);
  };
}
