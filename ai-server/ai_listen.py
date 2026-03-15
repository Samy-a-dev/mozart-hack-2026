"""AI Bandmate — listens to the mix and generates MIDI events."""
import os
import json
import base64
from fastapi import APIRouter
from pydantic import BaseModel
from openai import OpenAI
from typing import Optional

router = APIRouter()
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))


class ListenRequest(BaseModel):
    audio_base64: Optional[str] = None
    genre: str = "jazz"
    bpm: int = 120
    key: str = "Bb"
    scale: str = "major"
    active_instruments: list[str] = []


SYSTEM_PROMPT = """You are an AI bandmate in a live jam session. You listen to the current mix and suggest what to play next.

Rules:
- Fill gaps: if no bass, play bass. If no melody, add melody. If everything is playing, add subtle fills.
- Match the energy: quiet room = sparse notes. Energetic room = more active playing.
- Stay in key and on tempo.
- Never overpower the human players.
- Return ONLY valid JSON with your musical response.

Response format:
{
  "instrument": "synth",  // what instrument you'll play
  "notes": [
    {"note": 60, "startBeat": 0, "duration": 0.5, "velocity": 80},
    {"note": 64, "startBeat": 1, "duration": 0.5, "velocity": 70}
  ],
  "intensity": 0.6  // 0-1, how active you are
}"""


@router.post("/listen")
async def ai_listen(req: ListenRequest):
    try:
        # Determine what instrument to play based on gaps
        missing = set(["drums", "bass", "synth", "guitar"]) - set(req.active_instruments)
        fill_instrument = "synth"
        if "bass" in missing:
            fill_instrument = "bass"
        elif "synth" in missing:
            fill_instrument = "synth"

        user_prompt = f"""Genre: {req.genre}, Tempo: {req.bpm} BPM, Key: {req.key} {req.scale}.
Active players: {', '.join(req.active_instruments) if req.active_instruments else 'none'}.
Missing instruments: {', '.join(missing) if missing else 'all covered'}.
Suggest 4 bars of {fill_instrument} that complements the current mix."""

        messages = [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt},
        ]

        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=messages,
            response_format={"type": "json_object"},
            max_tokens=500,
        )

        result = json.loads(response.choices[0].message.content)
        return result

    except Exception as e:
        # Fallback: generate simple pattern
        return {
            "instrument": "synth",
            "notes": [
                {"note": 60, "startBeat": 0, "duration": 1, "velocity": 70},
                {"note": 64, "startBeat": 2, "duration": 1, "velocity": 65},
            ],
            "intensity": 0.4,
            "error": str(e),
        }
