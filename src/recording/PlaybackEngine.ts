import * as Tone from "tone";
import { playNote, stopAllNotes } from "../audio/engine";
import type { SessionRecording, TimelineEvent } from "./SessionRecorder";
import type { InstrumentType } from "../types";

export interface PlaybackState {
  isPlaying: boolean;
  currentBeat: number;
  loopStart: number | null;
  loopEnd: number | null;
  loopEnabled: boolean;
  mutedTracks: Set<InstrumentType>;
  soloedTracks: Set<InstrumentType>;
}

let recording: SessionRecording | null = null;
let repeatId: number | null = null;
let state: PlaybackState = createDefaultState();
let onStateChange: ((state: PlaybackState) => void) | null = null;
let lastProcessedBeat = -1;

function createDefaultState(): PlaybackState {
  return {
    isPlaying: false,
    currentBeat: 0,
    loopStart: null,
    loopEnd: null,
    loopEnabled: false,
    mutedTracks: new Set(),
    soloedTracks: new Set(),
  };
}

function notifyStateChange(): void {
  if (onStateChange) {
    onStateChange({ ...state, mutedTracks: new Set(state.mutedTracks), soloedTracks: new Set(state.soloedTracks) });
  }
}

function shouldPlayEvent(event: TimelineEvent): boolean {
  if (state.soloedTracks.size > 0) {
    return state.soloedTracks.has(event.instrument);
  }
  return !state.mutedTracks.has(event.instrument);
}

function tickCallback(time: number): void {
  if (!recording) return;

  const transport = Tone.getTransport();
  const currentBeat = transport.seconds * (recording.bpm / 60);
  state.currentBeat = currentBeat;

  // Find events in the window [lastProcessedBeat, currentBeat)
  const windowStart = lastProcessedBeat;
  const windowEnd = currentBeat;

  for (const event of recording.events) {
    if (event.beatPosition >= windowStart && event.beatPosition < windowEnd) {
      if (event.type === "note_on" && shouldPlayEvent(event)) {
        playNote(event.instrument, event.note, event.velocity);
      }
    }
    // Skip past events we'll never reach
    if (event.beatPosition >= windowEnd) break;
  }

  lastProcessedBeat = currentBeat;

  // Check if we've reached the end
  if (currentBeat >= recording.durationBeats) {
    if (state.loopEnabled && state.loopStart !== null && state.loopEnd !== null) {
      // Loop handles itself via Transport.loop
    } else {
      pause();
    }
  }

  notifyStateChange();
}

export function initPlayback(
  rec: SessionRecording,
  onChange?: (state: PlaybackState) => void
): void {
  recording = rec;
  state = createDefaultState();
  onStateChange = onChange || null;
  lastProcessedBeat = -1;

  const transport = Tone.getTransport();
  transport.cancel();
  transport.stop();
  transport.bpm.value = rec.bpm;
  transport.position = 0;
  transport.loop = false;

  // Schedule a repeating tick at 1/16th note intervals
  repeatId = transport.scheduleRepeat(tickCallback, "16n") as unknown as number;

  notifyStateChange();
}

export function play(): void {
  if (!recording) return;
  state.isPlaying = true;
  lastProcessedBeat = state.currentBeat;
  Tone.getTransport().start();
  notifyStateChange();
}

export function pause(): void {
  state.isPlaying = false;
  Tone.getTransport().pause();
  stopAllNotes();
  notifyStateChange();
}

export function togglePlayPause(): void {
  if (state.isPlaying) {
    pause();
  } else {
    play();
  }
}

export function seekTo(beat: number): void {
  if (!recording) return;
  const clampedBeat = Math.max(0, Math.min(beat, recording.durationBeats));
  state.currentBeat = clampedBeat;
  lastProcessedBeat = clampedBeat;

  const seconds = (clampedBeat / recording.bpm) * 60;
  Tone.getTransport().seconds = seconds;

  stopAllNotes();
  notifyStateChange();
}

export function rewind(): void {
  if (state.loopEnabled && state.loopStart !== null) {
    seekTo(state.loopStart);
  } else {
    seekTo(0);
  }
}

export function fastForward(): void {
  if (!recording) return;
  if (state.loopEnabled && state.loopEnd !== null) {
    seekTo(state.loopEnd);
  } else {
    seekTo(recording.durationBeats);
  }
}

export function setLoop(startBeat: number, endBeat: number): void {
  state.loopStart = startBeat;
  state.loopEnd = endBeat;
  state.loopEnabled = true;

  const transport = Tone.getTransport();
  transport.loop = true;
  transport.loopStart = (startBeat / (recording?.bpm || 120)) * 60;
  transport.loopEnd = (endBeat / (recording?.bpm || 120)) * 60;

  notifyStateChange();
}

export function toggleLoop(): void {
  state.loopEnabled = !state.loopEnabled;
  Tone.getTransport().loop = state.loopEnabled;
  notifyStateChange();
}

export function clearLoop(): void {
  state.loopStart = null;
  state.loopEnd = null;
  state.loopEnabled = false;
  Tone.getTransport().loop = false;
  notifyStateChange();
}

export function toggleMute(instrument: InstrumentType): void {
  if (state.mutedTracks.has(instrument)) {
    state.mutedTracks.delete(instrument);
  } else {
    state.mutedTracks.add(instrument);
  }
  notifyStateChange();
}

export function toggleSolo(instrument: InstrumentType): void {
  if (state.soloedTracks.has(instrument)) {
    state.soloedTracks.delete(instrument);
  } else {
    state.soloedTracks.add(instrument);
  }
  notifyStateChange();
}

export function getCurrentBeat(): number {
  return state.currentBeat;
}

export function getPlaybackState(): PlaybackState {
  return state;
}

export function disposePlayback(): void {
  const transport = Tone.getTransport();
  transport.cancel();
  transport.stop();
  transport.loop = false;
  stopAllNotes();
  recording = null;
  state = createDefaultState();
  repeatId = null;
  lastProcessedBeat = -1;
}
