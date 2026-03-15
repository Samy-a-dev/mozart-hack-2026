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

// Genre-specific drum effects (Web Audio nodes)
let drumGainNode: GainNode | null = null;
let drumFilterNode: BiquadFilterNode | null = null;

// Loading state
let isLoaded = false;
let currentGenre: Genre = "jazz";

// Metronome state
let metronomeInterval: ReturnType<typeof setInterval> | null = null;
let metronomeOn = false;
let metronomeBeat = 0;
let metronomeVolume = 0.5;
let metronomeBeatCallback: ((beat: number) => void) | null = null;

// Which drum machine kit to use per genre
const GENRE_DRUM_KIT: Record<Genre, string> = {
  jazz: "Roland CR-8000",   // Lighter, more acoustic-feeling
  funk: "TR-808",           // Classic funk drum machine
  lofi: "Casio-RZ1",       // Lo-fi, crunchy character
  edm: "TR-808",            // Punchy electronic
  afrobeats: "LM-2",       // Linn LM-2, warm and punchy
};

// Genre-specific drum effect settings
const GENRE_DRUM_FX: Record<Genre, { filterFreq: number; filterQ: number; gain: number }> = {
  jazz: { filterFreq: 3000, filterQ: 0.5, gain: 0.7 },       // Dark, soft
  funk: { filterFreq: 8000, filterQ: 1.0, gain: 1.0 },       // Bright, punchy
  lofi: { filterFreq: 2000, filterQ: 0.7, gain: 0.8 },       // Muffled, warm
  edm: { filterFreq: 12000, filterQ: 0.5, gain: 1.2 },       // Wide open, loud
  afrobeats: { filterFreq: 6000, filterQ: 0.8, gain: 0.9 },  // Warm but present
};

// Drum name mapping — maps pad names to actual sample group names in each kit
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

  // Set up drum effect chain: DrumMachine -> filter -> gain -> destination
  drumFilterNode = audioContext.createBiquadFilter();
  drumFilterNode.type = "lowpass";
  drumFilterNode.frequency.value = 8000;
  drumGainNode = audioContext.createGain();
  drumGainNode.gain.value = 1.0;
  drumFilterNode.connect(drumGainNode);
  drumGainNode.connect(audioContext.destination);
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

  // Restart metronome at new BPM if running
  syncMetronomeToGenre();

  // Dispose old instruments before creating new ones
  if (drumMachine) { try { drumMachine.disconnect(); } catch {} drumMachine = null; }
  if (bassInstrument) { try { bassInstrument.disconnect(); } catch {} bassInstrument = null; }
  if (synthInstrument) { try { synthInstrument.disconnect(); } catch {} synthInstrument = null; }
  if (guitarInstrument) { try { guitarInstrument.disconnect(); } catch {} guitarInstrument = null; }

  console.log(`[BAND] Loading instruments for ${genre}...`);

  // Load instruments in parallel, each with its own try/catch so one failure doesn't block others
  const loadDrums = async () => {
    try {
      const kitName = GENRE_DRUM_KIT[genre];
      drumMachine = new DrumMachine(audioContext!, {
        instrument: kitName,
        destination: drumFilterNode || undefined,
      });
      await drumMachine.load;

      // Apply genre-specific drum effects
      const fx = GENRE_DRUM_FX[genre];
      if (drumFilterNode) {
        drumFilterNode.frequency.value = fx.filterFreq;
        drumFilterNode.Q.value = fx.filterQ;
      }
      if (drumGainNode) {
        drumGainNode.gain.value = fx.gain;
      }

      console.log("[BAND] Drums loaded OK:", kitName);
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
      synthInstrument = new Soundfont(audioContext!, {
        instrument: config.synthSound as any,
      });
      await synthInstrument.load;
      console.log("[BAND] Synth loaded OK:", config.synthSound);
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

  // Try the standard mapping first, then fall back to finding a matching sample
  const mappedName = DRUM_MAP[name] || name;
  const availableSamples = drumMachine.getGroupNames();

  let sampleToPlay = mappedName;
  if (!availableSamples.includes(mappedName)) {
    // Try to find a close match in the available samples
    const lowerName = name.toLowerCase();
    const match = availableSamples.find((s) => s.toLowerCase().includes(lowerName));
    if (match) {
      sampleToPlay = match;
    } else {
      // Fallback mapping: try common alternatives
      const fallbacks: Record<string, string[]> = {
        kick: ["bass", "bd"],
        snare: ["sd", "rim"],
        "hihat-close": ["hihat", "hat", "hh", "ch"],
        clap: ["cp", "handclap", "snap"],
      };
      const alts = fallbacks[mappedName] || [];
      const altMatch = alts.find((alt) =>
        availableSamples.find((s) => s.toLowerCase().includes(alt))
      );
      if (altMatch) {
        sampleToPlay = availableSamples.find((s) => s.toLowerCase().includes(altMatch))!;
      } else if (availableSamples.length > 0) {
        // Last resort: use first available sample
        sampleToPlay = availableSamples[0];
      }
    }
  }

  drumMachine.start({ note: sampleToPlay, velocity: normalizedVelocity });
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

// ============ METRONOME ============

function playClick(accent: boolean): void {
  if (!audioContext) return;
  ensureAudioResumed();

  const now = audioContext.currentTime;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();

  // Accent beat 1: higher pitch, louder — use triangle wave for a woodblock-like tick
  osc.frequency.value = accent ? 1500 : 1000;
  osc.type = "triangle";

  const vol = accent ? metronomeVolume : metronomeVolume * 0.5;
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

  osc.connect(gain);
  gain.connect(audioContext.destination);

  osc.start(now);
  osc.stop(now + 0.08);
}

function startMetronomeLoop(): void {
  stopMetronomeLoop();
  const config = GENRES[currentGenre];
  const intervalMs = 60000 / config.bpm;
  metronomeBeat = 0;

  // Play first click immediately
  playClick(true);
  metronomeBeatCallback?.(0);

  metronomeInterval = setInterval(() => {
    metronomeBeat = (metronomeBeat + 1) % 4;
    playClick(metronomeBeat === 0);
    metronomeBeatCallback?.(metronomeBeat);
  }, intervalMs);
}

function stopMetronomeLoop(): void {
  if (metronomeInterval !== null) {
    clearInterval(metronomeInterval);
    metronomeInterval = null;
  }
  metronomeBeat = 0;
}

export function startMetronome(): void {
  if (!metronomeOn) {
    metronomeOn = true;
    startMetronomeLoop();
  }
}

export function stopMetronome(): void {
  if (metronomeOn) {
    metronomeOn = false;
    stopMetronomeLoop();
  }
}

export function toggleMetronome(): boolean {
  if (metronomeOn) {
    stopMetronome();
  } else {
    startMetronome();
  }
  return metronomeOn;
}

export function isMetronomeOn(): boolean {
  return metronomeOn;
}

export function getMetronomeBeat(): number {
  return metronomeBeat;
}

export function setMetronomeVolume(vol: number): void {
  metronomeVolume = Math.max(0, Math.min(1, vol));
}

export function onMetronomeBeat(cb: ((beat: number) => void) | null): void {
  metronomeBeatCallback = cb;
}

// Restart metronome at new BPM when genre changes (if it's running)
export function syncMetronomeToGenre(): void {
  if (metronomeOn) {
    startMetronomeLoop();
  }
}
