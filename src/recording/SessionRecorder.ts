import type { InstrumentType, Genre, BandEvent } from "../types";

export interface TimelineEvent {
  type: "note_on" | "note_off";
  instrument: InstrumentType;
  note: number | string;
  velocity: number;
  beatPosition: number;
  timestamp: number;
  playerId: string;
}

export interface SessionRecording {
  sessionId: string;
  events: TimelineEvent[];
  startTime: number;
  bpm: number;
  genre: Genre;
  key: string;
  scale: string;
  durationBeats: number;
  players: Record<string, { instrument: InstrumentType; name: string }>;
}

export function createRecording(
  bpm: number,
  genre: Genre,
  key: string,
  scale: string,
  players: Record<string, { instrument: InstrumentType; name: string }>
): SessionRecording {
  return {
    sessionId: `${genre}-jam-${Date.now()}`,
    events: [],
    startTime: Date.now(),
    bpm,
    genre,
    key,
    scale,
    durationBeats: 0,
    players: { ...players },
  };
}

export function recordEvent(
  recording: SessionRecording,
  event: BandEvent
): void {
  if (event.type !== "note_on" && event.type !== "note_off") return;

  const msPerBeat = 60000 / recording.bpm;
  const beatPosition =
    ((event.timestamp || Date.now()) - recording.startTime) / msPerBeat;

  recording.events.push({
    type: event.type,
    instrument: event.instrument,
    note: event.note,
    velocity: event.type === "note_on" ? event.velocity : 0,
    beatPosition: Math.max(0, beatPosition),
    timestamp: event.timestamp || Date.now(),
    playerId: event.playerId,
  });
}

export function finalizeRecording(
  recording: SessionRecording
): SessionRecording {
  if (recording.events.length === 0) {
    recording.durationBeats = 0;
    return recording;
  }

  // Sort by beat position
  recording.events.sort((a, b) => a.beatPosition - b.beatPosition);

  // Set duration from the last event
  const lastEvent = recording.events[recording.events.length - 1];
  recording.durationBeats = Math.ceil(lastEvent.beatPosition) + 1;

  return recording;
}
