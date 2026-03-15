"""Hum-to-MIDI — converts hummed audio to MIDI notes using Basic Pitch."""
import os
import json
import base64
import tempfile
from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional

router = APIRouter()


class HumRequest(BaseModel):
    audio_base64: str  # WAV audio as base64
    genre: str = "jazz"
    key: str = "Bb"
    scale: str = "major"
    bpm: int = 120


# Scale intervals for quantising to key
SCALE_INTERVALS = {
    "major": [0, 2, 4, 5, 7, 9, 11],
    "minor": [0, 2, 3, 5, 7, 8, 10],
    "dorian": [0, 2, 3, 5, 7, 9, 10],
}

NOTE_TO_MIDI = {
    "C": 0, "Db": 1, "D": 2, "Eb": 3, "E": 4, "F": 5,
    "Gb": 6, "G": 7, "Ab": 8, "A": 9, "Bb": 10, "B": 11,
}


def quantise_to_scale(midi_note: int, key: str, scale: str) -> int:
    """Snap a MIDI note to the nearest note in the given key/scale."""
    root = NOTE_TO_MIDI.get(key, 0)
    intervals = SCALE_INTERVALS.get(scale, SCALE_INTERVALS["major"])

    # Build set of valid pitch classes
    valid_pcs = set((root + i) % 12 for i in intervals)

    pc = midi_note % 12
    if pc in valid_pcs:
        return midi_note

    # Find nearest valid pitch class
    best_dist = 12
    best_note = midi_note
    for vpc in valid_pcs:
        dist = min(abs(pc - vpc), 12 - abs(pc - vpc))
        if dist < best_dist:
            best_dist = dist
            # Adjust the MIDI note
            diff = vpc - pc
            if abs(diff) > 6:
                diff = diff - 12 if diff > 0 else diff + 12
            best_note = midi_note + diff

    return best_note


@router.post("/hum-to-midi")
async def hum_to_midi(req: HumRequest):
    try:
        # Decode audio
        audio_bytes = base64.b64decode(req.audio_base64)

        # Save to temp file
        with tempfile.NamedTemporaryFile(suffix=".wav", delete=False) as f:
            f.write(audio_bytes)
            temp_path = f.name

        try:
            # Run Basic Pitch
            from basic_pitch.inference import predict
            from basic_pitch import ICASSP_2022_MODEL_PATH

            model_output, midi_data, note_events = predict(temp_path)

            # Convert note events to our MIDI format
            notes = []
            ms_per_beat = 60000 / req.bpm

            for start_time, end_time, pitch, velocity, _ in note_events:
                quantised_pitch = quantise_to_scale(int(pitch), req.key, req.scale)
                start_beat = (start_time * 1000) / ms_per_beat
                duration = ((end_time - start_time) * 1000) / ms_per_beat

                notes.append({
                    "note": quantised_pitch,
                    "startBeat": round(start_beat, 2),
                    "duration": round(max(duration, 0.25), 2),
                    "velocity": min(127, max(40, int(velocity * 127))),
                })

            return {"notes": notes, "instrument": "synth"}

        finally:
            os.unlink(temp_path)

    except ImportError:
        return {
            "error": "Basic Pitch not installed. Install with: pip install basic-pitch",
            "notes": [],
            "instrument": "synth",
        }
    except Exception as e:
        return {"error": str(e), "notes": [], "instrument": "synth"}
