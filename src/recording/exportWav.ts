import * as Tone from "tone";
import { playNote } from "../audio/engine";
import type { SessionRecording } from "./SessionRecorder";

// Simple WAV encoder from AudioBuffer
function audioBufferToWav(buffer: AudioBuffer): Blob {
  const numChannels = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const length = buffer.length * numChannels * 2;
  const arrayBuffer = new ArrayBuffer(44 + length);
  const view = new DataView(arrayBuffer);

  // WAV header
  const writeString = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeString(0, "RIFF");
  view.setUint32(4, 36 + length, true);
  writeString(8, "WAVE");
  writeString(12, "fmt ");
  view.setUint32(16, 16, true); // chunk size
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * 2, true);
  view.setUint16(32, numChannels * 2, true);
  view.setUint16(34, 16, true); // bits per sample
  writeString(36, "data");
  view.setUint32(40, length, true);

  // Interleave channels
  let offset = 44;
  for (let i = 0; i < buffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = buffer.getChannelData(ch)[i];
      const clamped = Math.max(-1, Math.min(1, sample));
      view.setInt16(offset, clamped * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([arrayBuffer], { type: "audio/wav" });
}

export async function exportWav(recording: SessionRecording): Promise<Blob> {
  const durationSeconds = (recording.durationBeats / recording.bpm) * 60 + 1; // +1s padding

  const buffer = await Tone.Offline(({ transport }) => {
    transport.bpm.value = recording.bpm;

    // Schedule all note_on events
    for (const event of recording.events) {
      if (event.type !== "note_on") continue;
      const timeInSeconds = (event.beatPosition / recording.bpm) * 60;
      transport.schedule(() => {
        playNote(event.instrument, event.note, event.velocity);
      }, timeInSeconds);
    }

    transport.start(0);
  }, durationSeconds);

  return audioBufferToWav(buffer.get() as unknown as AudioBuffer);
}

export async function downloadWav(recording: SessionRecording): Promise<void> {
  const blob = await exportWav(recording);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `band-${recording.genre}-${Date.now()}.wav`;
  a.click();
  URL.revokeObjectURL(url);
}
