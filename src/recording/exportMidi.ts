import { Midi } from "@tonejs/midi";
import type { SessionRecording } from "./SessionRecorder";

// GM drum map for standard MIDI
const DRUM_MIDI_MAP: Record<string, number> = {
  kick: 36,
  snare: 38,
  hihat: 42,
  clap: 39,
};

export function exportMidi(recording: SessionRecording): Blob {
  const midi = new Midi();
  midi.header.setTempo(recording.bpm);
  midi.header.name = `BAND - ${recording.genre} jam`;

  // Group events by instrument
  const byInstrument = new Map<string, typeof recording.events>();
  for (const event of recording.events) {
    if (event.type !== "note_on") continue;
    const list = byInstrument.get(event.instrument) || [];
    list.push(event);
    byInstrument.set(event.instrument, list);
  }

  for (const [instrument, events] of byInstrument) {
    const track = midi.addTrack();
    track.name = instrument;
    track.channel = instrument === "drums" ? 9 : undefined as any; // Channel 10 for drums

    for (const event of events) {
      const midiNote =
        instrument === "drums"
          ? DRUM_MIDI_MAP[String(event.note)] || 36
          : Number(event.note);

      const timeInSeconds = (event.beatPosition / recording.bpm) * 60;

      track.addNote({
        midi: midiNote,
        time: timeInSeconds,
        duration: instrument === "drums" ? 0.1 : 0.25,
        velocity: event.velocity / 127,
      });
    }
  }

  const array = midi.toArray();
  return new Blob([new Uint8Array(array)], { type: "audio/midi" });
}

export function downloadMidi(recording: SessionRecording): void {
  const blob = exportMidi(recording);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `band-${recording.genre}-${Date.now()}.mid`;
  a.click();
  URL.revokeObjectURL(url);
}
