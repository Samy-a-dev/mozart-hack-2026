import * as Tone from "tone";
import { Soundfont, DrumMachine } from "smplr";
import { GENRES, midiToNoteName } from "./genres";
import type { Genre } from "../types";

// Audio context shared across the app
let audioContext: AudioContext | null = null;

// Instrument instances
let drumMachine: DrumMachine | null = null;
let bassInstrument: Soundfont | null = null;
let synthInstrument: Soundfont | null = null;
let guitarInstrument: Soundfont | null = null;

// Effects
let reverb: Tone.Reverb | null = null;
let compressor: Tone.Compressor | null = null;

// Loading state
let isLoaded = false;
let currentGenre: Genre = "jazz";

// Drum name mapping for smplr DrumMachine (TR-808 uses "hihat-close" / "hihat-open")
const DRUM_MAP: Record<string, string> = {
  kick: "kick",
  snare: "snare",
  hihat: "hihat-close",
  clap: "clap",
};

export async function initAudio(): Promise<void> {
  await Tone.start();
  audioContext = Tone.getContext().rawContext as unknown as AudioContext;

  // Ensure the context is running
  if (audioContext.state === "suspended") {
    await audioContext.resume();
  }

  // Play a silent buffer to fully unlock audio on iOS (bypasses silent switch for Web Audio)
  try {
    const silentBuffer = audioContext.createBuffer(1, 1, audioContext.sampleRate);
    const source = audioContext.createBufferSource();
    source.buffer = silentBuffer;
    source.connect(audioContext.destination);
    source.start(0);
  } catch {}

  console.log("[BAND] AudioContext state:", audioContext.state, "sampleRate:", audioContext.sampleRate);

  // Set up master effects
  reverb = new Tone.Reverb({ decay: 2, wet: 0.2 }).toDestination();
  compressor = new Tone.Compressor({ threshold: -12, ratio: 4 }).connect(reverb);
}

export async function loadGenreInstruments(genre: Genre): Promise<void> {
  if (!audioContext) {
    console.error("[BAND] Cannot load instruments: audioContext is null. Call initAudio() first.");
    return;
  }
  currentGenre = genre;
  const config = GENRES[genre];

  // Set BPM
  Tone.getTransport().bpm.value = config.bpm;

  // Dispose old instruments before creating new ones
  if (drumMachine) { try { drumMachine.disconnect(); } catch {} drumMachine = null; }
  if (bassInstrument) { try { bassInstrument.disconnect(); } catch {} bassInstrument = null; }
  if (synthInstrument) { try { synthInstrument.disconnect(); } catch {} synthInstrument = null; }
  if (guitarInstrument) { try { guitarInstrument.disconnect(); } catch {} guitarInstrument = null; }

  console.log(`[BAND] Loading instruments for ${genre}...`);

  // Load instruments in parallel, each with its own try/catch so one failure doesn't block others
  const loadDrums = async () => {
    try {
      drumMachine = new DrumMachine(audioContext!, { instrument: "TR-808" });
      await drumMachine.load;
      console.log("[BAND] Drums loaded OK");
    } catch (e) {
      console.error("[BAND] Drum machine failed to load:", e);
      drumMachine = null;
    }
  };

  const loadBass = async () => {
    try {
      bassInstrument = new Soundfont(audioContext!, {
        instrument: config.bassSound as any,
      });
      await bassInstrument.load;
      console.log("[BAND] Bass loaded OK:", config.bassSound);
    } catch (e) {
      console.error("[BAND] Bass instrument failed to load:", e);
      bassInstrument = null;
    }
  };

  const loadSynth = async () => {
    try {
      const synthName = config.synthSound === "piano"
        ? "acoustic_grand_piano"
        : config.synthSound === "pad"
        ? "pad_2_warm"
        : config.synthSound === "clavinet"
        ? "clavinet"
        : config.synthSound === "marimba"
        ? "marimba"
        : config.synthSound === "supersaw"
        ? "lead_2_sawtooth"
        : "acoustic_grand_piano";

      synthInstrument = new Soundfont(audioContext!, {
        instrument: synthName as any,
      });
      await synthInstrument.load;
      console.log("[BAND] Synth loaded OK:", synthName);
    } catch (e) {
      console.error("[BAND] Synth instrument failed to load:", e);
      synthInstrument = null;
    }
  };

  const loadGuitarInst = async () => {
    try {
      // synth_guitar doesn't exist in the soundfont library, use electric_guitar_clean as fallback
      const guitarName = config.guitarSound === "synth_guitar"
        ? "electric_guitar_clean"
        : config.guitarSound;

      guitarInstrument = new Soundfont(audioContext!, {
        instrument: guitarName as any,
      });
      await guitarInstrument.load;
      console.log("[BAND] Guitar loaded OK:", guitarName);
    } catch (e) {
      console.error("[BAND] Guitar instrument failed to load:", e);
      guitarInstrument = null;
    }
  };

  await Promise.all([loadDrums(), loadBass(), loadSynth(), loadGuitarInst()]);

  isLoaded = true;

  const status = {
    drums: !!drumMachine,
    bass: !!bassInstrument,
    synth: !!synthInstrument,
    guitar: !!guitarInstrument,
  };
  console.log("[BAND] Instrument loading complete:", status);
}

// Ensure AudioContext is running — iOS can suspend it after inactivity
function ensureAudioResumed(): void {
  if (audioContext && audioContext.state === "suspended") {
    audioContext.resume();
  }
}

export function playDrum(name: string, velocity: number = 100): void {
  if (!drumMachine) {
    console.warn("[BAND] playDrum: drumMachine not loaded");
    return;
  }
  ensureAudioResumed();
  const normalizedVelocity = Math.min(127, Math.max(0, velocity));
  const mappedName = DRUM_MAP[name] || name;
  drumMachine.start({ note: mappedName, velocity: normalizedVelocity });
}

export function playBass(note: number, velocity: number = 100): void {
  if (!bassInstrument) {
    console.warn("[BAND] playBass: bassInstrument not loaded");
    return;
  }
  ensureAudioResumed();
  bassInstrument.start({ note, velocity: Math.min(127, Math.max(0, velocity)) });
}

export function stopBass(note: number): void {
  if (!bassInstrument) return;
  (bassInstrument as any).stop({ note });
}

export function playSynth(note: number, velocity: number = 100): void {
  if (!synthInstrument) {
    console.warn("[BAND] playSynth: synthInstrument not loaded");
    return;
  }
  ensureAudioResumed();
  synthInstrument.start({ note, velocity: Math.min(127, Math.max(0, velocity)) });
}

export function stopSynth(note: number): void {
  if (!synthInstrument) return;
  (synthInstrument as any).stop({ note });
}

export function playGuitar(note: number, velocity: number = 100): void {
  if (!guitarInstrument) {
    console.warn("[BAND] playGuitar: guitarInstrument not loaded");
    return;
  }
  ensureAudioResumed();
  guitarInstrument.start({ note, velocity: Math.min(127, Math.max(0, velocity)) });
}

export function stopGuitar(note: number): void {
  if (!guitarInstrument) return;
  (guitarInstrument as any).stop({ note });
}

// Play a strum (rapid sequence of notes)
export function playStrum(
  notes: number[],
  velocity: number = 100,
  direction: "up" | "down" = "down",
  spacingMs: number = 10
): void {
  const ordered = direction === "down" ? notes : [...notes].reverse();
  ordered.forEach((note, i) => {
    setTimeout(() => {
      playGuitar(note, velocity);
    }, i * spacingMs);
  });
}

// Play any instrument by type
export function playNote(
  instrument: string,
  note: number | string,
  velocity: number = 100
): void {
  switch (instrument) {
    case "drums":
      playDrum(String(note), velocity);
      break;
    case "bass":
      playBass(Number(note), velocity);
      break;
    case "synth":
      playSynth(Number(note), velocity);
      break;
    case "guitar":
      playGuitar(Number(note), velocity);
      break;
    case "ai":
      // AI can play any instrument - default to synth
      playSynth(Number(note), velocity);
      break;
  }
}

export function stopNote(instrument: string, note: number | string): void {
  switch (instrument) {
    case "bass":
      stopBass(Number(note));
      break;
    case "synth":
      stopSynth(Number(note));
      break;
    case "guitar":
      stopGuitar(Number(note));
      break;
  }
}

export function getBPM(): number {
  return Tone.getTransport().bpm.value;
}

export function setBPM(bpm: number): void {
  Tone.getTransport().bpm.value = bpm;
}

export function getIsLoaded(): boolean {
  return isLoaded;
}

export function getCurrentGenre(): Genre {
  return currentGenre;
}

// Backing track removed — no-op exports to avoid breaking callers
export function stopBackingTrack(): void {}
export function resumeBackingTrack(): void {}
export function setBackingVolume(_volume: number): void {}

export function stopAllNotes(): void {
  // Stop all sustained notes across all instruments
  if (bassInstrument) {
    try { (bassInstrument as any).stop(); } catch {}
  }
  if (synthInstrument) {
    try { (synthInstrument as any).stop(); } catch {}
  }
  if (guitarInstrument) {
    try { (guitarInstrument as any).stop(); } catch {}
  }
}
