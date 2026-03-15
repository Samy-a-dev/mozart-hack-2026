import type { Genre } from "../types";

export interface DrumPad {
  name: string;   // Internal name sent to drum machine
  label: string;  // Display label on the pad
  color: string;  // Pad color
}

export interface SynthDefaults {
  filter: number;   // 0-127
  reverb: number;
  attack: number;
  delay: number;
}

export interface GenreConfig {
  genre: Genre;
  name: string;
  bpm: number;
  key: string;
  scale: string;
  scaleNotes: number[]; // MIDI notes in one octave
  drumKit: string;
  drumPads: DrumPad[];
  bassSound: string;
  synthSound: string;
  guitarSound: string;
  chords: { name: string; notes: number[] }[];
  synthDefaults: SynthDefaults;
  color: string; // Theme color for UI
}

// Music theory: generate scale notes from root + intervals
function buildScale(root: number, intervals: number[], octaves: number = 2): number[] {
  const notes: number[] = [];
  for (let oct = 0; oct < octaves; oct++) {
    for (const interval of intervals) {
      notes.push(root + oct * 12 + interval);
    }
  }
  return notes;
}

// Scale interval patterns
const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DORIAN = [0, 2, 3, 5, 7, 9, 10];
const PENTATONIC_MINOR = [0, 3, 5, 7, 10];

// MIDI note numbers: C3=48, D3=50, Eb3=51, E3=52, F3=53, Gb3=54, G3=55, Ab3=56, A3=57, Bb3=58, B3=59
const NOTE_MAP: Record<string, number> = {
  "C": 48, "Db": 49, "D": 50, "Eb": 51, "E": 52, "F": 53,
  "Gb": 54, "G": 55, "Ab": 56, "A": 57, "Bb": 58, "B": 59,
};

export const GENRES: Record<Genre, GenreConfig> = {
  jazz: {
    genre: "jazz",
    name: "Jazz",
    bpm: 120,
    key: "Bb",
    scale: "major",
    scaleNotes: buildScale(NOTE_MAP["Bb"], MAJOR, 2),
    drumKit: "jazz",
    drumPads: [
      { name: "kick", label: "KICK", color: "#F09595" },
      { name: "snare", label: "BRUSH", color: "#FAC775" },
      { name: "hihat", label: "RIDE", color: "#B5D4F4" },
      { name: "clap", label: "SNAP", color: "#D4A5FF" },
    ],
    bassSound: "acoustic_bass",
    synthSound: "electric_piano_1",
    guitarSound: "acoustic_guitar_steel",
    chords: [
      { name: "Bbmaj7", notes: [58, 62, 65, 69] },
      { name: "Cm7", notes: [60, 63, 67, 70] },
      { name: "Dm7", notes: [62, 65, 69, 72] },
      { name: "Ebmaj7", notes: [63, 67, 70, 74] },
    ],
    synthDefaults: { filter: 60, reverb: 80, attack: 30, delay: 15 },
    color: "#4A90D9",
  },
  funk: {
    genre: "funk",
    name: "Funk",
    bpm: 110,
    key: "Eb",
    scale: "dorian",
    scaleNotes: buildScale(NOTE_MAP["Eb"], DORIAN, 2),
    drumKit: "funk",
    drumPads: [
      { name: "kick", label: "KICK", color: "#F09595" },
      { name: "snare", label: "SNARE", color: "#FAC775" },
      { name: "hihat", label: "HI-HAT", color: "#B5D4F4" },
      { name: "clap", label: "CLAP", color: "#C0DD97" },
    ],
    bassSound: "electric_bass_finger",
    synthSound: "clavinet",
    guitarSound: "electric_guitar_clean",
    chords: [
      { name: "Ebm7", notes: [51, 54, 58, 62] },
      { name: "Ab7", notes: [56, 60, 63, 66] },
      { name: "Bbm7", notes: [58, 61, 65, 68] },
      { name: "Fm7", notes: [53, 56, 60, 63] },
    ],
    synthDefaults: { filter: 100, reverb: 20, attack: 5, delay: 40 },
    color: "#E85D75",
  },
  lofi: {
    genre: "lofi",
    name: "Lo-fi Hip Hop",
    bpm: 85,
    key: "C",
    scale: "minor",
    scaleNotes: buildScale(NOTE_MAP["C"], MINOR, 2),
    drumKit: "lofi",
    drumPads: [
      { name: "kick", label: "THUMP", color: "#9B72AA" },
      { name: "snare", label: "SNAP", color: "#C4A0D4" },
      { name: "hihat", label: "SHAKER", color: "#D4C0E4" },
      { name: "clap", label: "RIM", color: "#E4D0F4" },
    ],
    bassSound: "synth_bass_1",
    synthSound: "electric_piano_2",
    guitarSound: "acoustic_guitar_nylon",
    chords: [
      { name: "Cm7", notes: [48, 51, 55, 58] },
      { name: "Fm7", notes: [53, 56, 60, 63] },
      { name: "Abmaj7", notes: [56, 60, 63, 67] },
      { name: "G7", notes: [55, 59, 62, 65] },
    ],
    synthDefaults: { filter: 40, reverb: 90, attack: 50, delay: 60 },
    color: "#9B72AA",
  },
  edm: {
    genre: "edm",
    name: "EDM / House",
    bpm: 128,
    key: "A",
    scale: "minor",
    scaleNotes: buildScale(NOTE_MAP["A"], MINOR, 2),
    drumKit: "edm",
    drumPads: [
      { name: "kick", label: "KICK", color: "#00D4AA" },
      { name: "clap", label: "CLAP", color: "#00F4CA" },
      { name: "hihat", label: "OPEN HAT", color: "#40E4BA" },
      { name: "snare", label: "SNARE", color: "#80F4DA" },
    ],
    bassSound: "synth_bass_2",
    synthSound: "lead_2_sawtooth",
    guitarSound: "electric_guitar_clean",
    chords: [
      { name: "Am", notes: [57, 60, 64] },
      { name: "F", notes: [53, 57, 60] },
      { name: "C", notes: [48, 52, 55] },
      { name: "G", notes: [55, 59, 62] },
    ],
    synthDefaults: { filter: 120, reverb: 30, attack: 0, delay: 50 },
    color: "#00D4AA",
  },
  afrobeats: {
    genre: "afrobeats",
    name: "Afrobeats",
    bpm: 100,
    key: "G",
    scale: "major",
    scaleNotes: buildScale(NOTE_MAP["G"], MAJOR, 2),
    drumKit: "afrobeats",
    drumPads: [
      { name: "kick", label: "KICK", color: "#F5A623" },
      { name: "snare", label: "SNARE", color: "#F5C663" },
      { name: "hihat", label: "SHAKER", color: "#F5D683" },
      { name: "clap", label: "CLAVE", color: "#F5E6A3" },
    ],
    bassSound: "electric_bass_finger",
    synthSound: "kalimba",
    guitarSound: "acoustic_guitar_steel",
    chords: [
      { name: "G", notes: [55, 59, 62] },
      { name: "Em", notes: [52, 55, 59] },
      { name: "C", notes: [48, 52, 55] },
      { name: "D", notes: [50, 54, 57] },
    ],
    synthDefaults: { filter: 90, reverb: 35, attack: 10, delay: 25 },
    color: "#F5A623",
  },
};

export const DEFAULT_GENRE = GENRES.jazz;

// Get note name from MIDI number
export function midiToNoteName(midi: number): string {
  const noteNames = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];
  const octave = Math.floor(midi / 12) - 1;
  const note = noteNames[midi % 12];
  return `${note}${octave}`;
}

// Get scale-locked notes for an instrument in a given range
export function getScaleNotes(
  key: string,
  scale: string,
  startOctave: number,
  numOctaves: number
): number[] {
  const root = NOTE_MAP[key];
  if (root === undefined) return [];

  let intervals: number[];
  switch (scale) {
    case "major": intervals = MAJOR; break;
    case "minor": intervals = MINOR; break;
    case "dorian": intervals = DORIAN; break;
    case "pentatonic_minor": intervals = PENTATONIC_MINOR; break;
    default: intervals = MAJOR;
  }

  const baseRoot = (startOctave + 1) * 12 + (root % 12);
  return buildScale(baseRoot, intervals, numOctaves);
}
