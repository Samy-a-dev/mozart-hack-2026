import type { SessionRecording } from "./SessionRecorder";
import type { Genre } from "../types";

// Map genres to Ableton instrument presets
const GENRE_INSTRUMENTS: Record<Genre, Record<string, string>> = {
  jazz: {
    drums: "Brush Kit",
    bass: "Upright Bass",
    synth: "Grand Piano",
    guitar: "Steel String Guitar",
    ai: "Vibraphone",
  },
  funk: {
    drums: "808 Kit",
    bass: "Finger Bass",
    synth: "Clavinet",
    guitar: "Clean Electric Guitar",
    ai: "Synth Lead",
  },
  lofi: {
    drums: "Lo-fi Kit",
    bass: "Sub Bass",
    synth: "Electric Piano",
    guitar: "Nylon Guitar",
    ai: "Pad Warm",
  },
  edm: {
    drums: "EDM Kit",
    bass: "Reese Bass",
    synth: "Supersaw",
    guitar: "Pluck Synth",
    ai: "Lead Synth",
  },
  afrobeats: {
    drums: "Percussion Kit",
    bass: "Electric Bass",
    synth: "Marimba",
    guitar: "Acoustic Guitar",
    ai: "Kalimba",
  },
};

// Genre-specific effects
const GENRE_EFFECTS: Record<Genre, Record<string, { reverb: number; delay: number; compression: number }>> = {
  jazz: { drums: { reverb: 0.3, delay: 0, compression: 0.2 }, bass: { reverb: 0.2, delay: 0, compression: 0.3 }, synth: { reverb: 0.4, delay: 0.1, compression: 0.1 }, guitar: { reverb: 0.3, delay: 0.1, compression: 0.2 }, ai: { reverb: 0.5, delay: 0.2, compression: 0.1 } },
  funk: { drums: { reverb: 0.1, delay: 0, compression: 0.5 }, bass: { reverb: 0.1, delay: 0, compression: 0.6 }, synth: { reverb: 0.2, delay: 0.1, compression: 0.3 }, guitar: { reverb: 0.2, delay: 0.2, compression: 0.3 }, ai: { reverb: 0.2, delay: 0.1, compression: 0.3 } },
  lofi: { drums: { reverb: 0.4, delay: 0.1, compression: 0.3 }, bass: { reverb: 0.2, delay: 0, compression: 0.4 }, synth: { reverb: 0.5, delay: 0.3, compression: 0.2 }, guitar: { reverb: 0.4, delay: 0.2, compression: 0.2 }, ai: { reverb: 0.6, delay: 0.3, compression: 0.1 } },
  edm: { drums: { reverb: 0.2, delay: 0, compression: 0.7 }, bass: { reverb: 0.1, delay: 0, compression: 0.8 }, synth: { reverb: 0.3, delay: 0.2, compression: 0.4 }, guitar: { reverb: 0.3, delay: 0.3, compression: 0.3 }, ai: { reverb: 0.3, delay: 0.2, compression: 0.5 } },
  afrobeats: { drums: { reverb: 0.2, delay: 0.1, compression: 0.4 }, bass: { reverb: 0.1, delay: 0, compression: 0.5 }, synth: { reverb: 0.3, delay: 0.1, compression: 0.2 }, guitar: { reverb: 0.3, delay: 0.1, compression: 0.3 }, ai: { reverb: 0.4, delay: 0.2, compression: 0.2 } },
};

const DRUM_MIDI_MAP: Record<string, number> = {
  kick: 36,
  snare: 38,
  hihat: 42,
  clap: 39,
};

// AbletonMCP command structure
interface AbletonCommand {
  action: string;
  params: Record<string, any>;
}

export function buildAbletonCommands(recording: SessionRecording): AbletonCommand[] {
  const commands: AbletonCommand[] = [];
  const genre = recording.genre;
  const instruments = GENRE_INSTRUMENTS[genre] || GENRE_INSTRUMENTS.jazz;
  const effects = GENRE_EFFECTS[genre] || GENRE_EFFECTS.jazz;

  // 1. Set session tempo
  commands.push({
    action: "set_tempo",
    params: { bpm: recording.bpm },
  });

  // 2. Group events by instrument
  const byInstrument = new Map<string, typeof recording.events>();
  for (const event of recording.events) {
    if (event.type !== "note_on") continue;
    const list = byInstrument.get(event.instrument) || [];
    list.push(event);
    byInstrument.set(event.instrument, list);
  }

  // 3. Create tracks for each instrument
  let trackIndex = 0;
  for (const [instrument, events] of byInstrument) {
    const instrumentPreset = instruments[instrument] || "Default";
    const fx = effects[instrument] || { reverb: 0.3, delay: 0.1, compression: 0.3 };

    // Create MIDI track
    commands.push({
      action: "create_midi_track",
      params: {
        index: trackIndex,
        name: `${instrument.charAt(0).toUpperCase() + instrument.slice(1)} - ${instrumentPreset}`,
      },
    });

    // Load instrument preset
    commands.push({
      action: "load_instrument",
      params: {
        track_index: trackIndex,
        preset_name: instrumentPreset,
        is_drum: instrument === "drums",
      },
    });

    // Add effects
    if (fx.reverb > 0) {
      commands.push({
        action: "add_device",
        params: { track_index: trackIndex, device_name: "Reverb", params: { "Decay Time": fx.reverb * 5, "Dry/Wet": fx.reverb } },
      });
    }
    if (fx.delay > 0) {
      commands.push({
        action: "add_device",
        params: { track_index: trackIndex, device_name: "Delay", params: { "Feedback": fx.delay, "Dry/Wet": fx.delay } },
      });
    }
    if (fx.compression > 0) {
      commands.push({
        action: "add_device",
        params: { track_index: trackIndex, device_name: "Compressor", params: { "Threshold": -20 * fx.compression, "Ratio": 1 + fx.compression * 5 } },
      });
    }

    // Create MIDI clip with notes
    const clipDurationBeats = Math.max(4, Math.ceil(recording.durationBeats / 4) * 4); // Round up to bars
    commands.push({
      action: "create_clip",
      params: {
        track_index: trackIndex,
        clip_slot: 0,
        length_beats: clipDurationBeats,
      },
    });

    // Add notes to clip
    for (const event of events) {
      const midiNote = instrument === "drums"
        ? DRUM_MIDI_MAP[String(event.note)] || 36
        : Number(event.note);

      commands.push({
        action: "add_notes_to_clip",
        params: {
          track_index: trackIndex,
          clip_slot: 0,
          notes: [{
            pitch: midiNote,
            start_time: event.beatPosition,
            duration: instrument === "drums" ? 0.25 : 0.5,
            velocity: event.velocity,
          }],
        },
      });
    }

    trackIndex++;
  }

  return commands;
}

// Send commands to AbletonMCP via the PartyKit server
export async function sendToAbleton(
  recording: SessionRecording,
  serverEndpoint: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const commands = buildAbletonCommands(recording);
    const res = await fetch(`${serverEndpoint}/ableton-export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commands, recording: { genre: recording.genre, bpm: recording.bpm, key: recording.key, scale: recording.scale } }),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { success: true };
  } catch (e: any) {
    return { success: false, error: e.message };
  }
}
