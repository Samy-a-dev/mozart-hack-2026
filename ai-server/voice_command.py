"""Parse voice commands into genre config using GPT-4o."""
import os
import json
from fastapi import APIRouter
from pydantic import BaseModel
from openai import OpenAI

router = APIRouter()
client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

GENRE_DEFAULTS = {
    "jazz": {"bpm": 120, "key": "Bb", "scale": "major"},
    "funk": {"bpm": 110, "key": "Eb", "scale": "dorian"},
    "lofi": {"bpm": 85, "key": "C", "scale": "minor"},
    "edm": {"bpm": 128, "key": "A", "scale": "minor"},
    "afrobeats": {"bpm": 100, "key": "G", "scale": "major"},
}

SYSTEM_PROMPT = """You are a music genre parser. Given a voice command, extract:
- genre: one of "jazz", "funk", "lofi", "edm", "afrobeats"
- bpm: beats per minute (use default for genre if not specified)
- key: musical key (use default for genre if not specified)
- scale: "major", "minor", or "dorian" (use default for genre if not specified)
- command: one of "start", "switch", "speed_up", "speed_down", "score", "ai_on", "ai_off", "unknown"

Return ONLY valid JSON. No explanation."""


class VoiceCommandRequest(BaseModel):
    text: str


@router.post("/voice-command")
async def parse_voice_command(req: VoiceCommandRequest):
    try:
        response = client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": req.text},
            ],
            response_format={"type": "json_object"},
            max_tokens=200,
        )
        result = json.loads(response.choices[0].message.content)

        # Apply defaults if genre is recognised
        genre = result.get("genre", "jazz")
        if genre in GENRE_DEFAULTS:
            defaults = GENRE_DEFAULTS[genre]
            result.setdefault("bpm", defaults["bpm"])
            result.setdefault("key", defaults["key"])
            result.setdefault("scale", defaults["scale"])

        return result
    except Exception as e:
        return {"error": str(e), "genre": "jazz", **GENRE_DEFAULTS["jazz"], "command": "unknown"}
