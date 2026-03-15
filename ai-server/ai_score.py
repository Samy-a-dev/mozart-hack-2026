"""AI Scoring — scores the jam session and generates TTS feedback."""
import os
import json
import base64
from fastapi import APIRouter
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from openai import OpenAI
from typing import Optional
from elevenlabs import ElevenLabs

router = APIRouter()
openai_client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))
elevenlabs_client = ElevenLabs(api_key=os.getenv("ELEVENLABS_API_KEY"))


class ScoreRequest(BaseModel):
    audio_base64: Optional[str] = None
    genre: str = "jazz"
    bpm: int = 120
    key: str = "Bb"
    player_instruments: list[str] = []


SCORING_PROMPT = """You are a fun, witty music judge scoring a live jam session.
Listen to this audio (or use the session context) and rate it.
Be encouraging but honest. Be specific about what each instrument did well or could improve.
Keep it light and entertaining — this is a hackathon demo, not a conservatory exam.

Return ONLY valid JSON in this exact format:
{
  "overallScore": 7.8,
  "vibeDescription": "smooth jazz meets controlled chaos",
  "oneLiner": "I'd listen to this on a rainy Tuesday.",
  "instruments": {
    "drums": {"score": 8.5, "feedback": "Locked in tight."},
    "bass": {"score": 7.0, "feedback": "Solid groove."},
    "synth": {"score": 6.5, "feedback": "Some great moments."},
    "guitar": {"score": 8.0, "feedback": "Clean chord changes."},
    "ai": {"score": 9.0, "feedback": "Obviously the best musician."}
  },
  "spokenFeedback": "That was a 7.8 out of 10! The drums were locked in tight..."
}

Only include instruments that were actually playing. The spokenFeedback should be
2-3 sentences that a voice will read aloud — make it entertaining."""


@router.post("/score")
async def score_jam(req: ScoreRequest):
    try:
        user_prompt = f"""Score this jam session:
Genre: {req.genre}, Tempo: {req.bpm} BPM, Key: {req.key}
Active instruments: {', '.join(req.player_instruments) if req.player_instruments else 'drums, bass, synth, guitar, ai'}
"""

        messages = [
            {"role": "system", "content": SCORING_PROMPT},
            {"role": "user", "content": user_prompt},
        ]

        response = openai_client.chat.completions.create(
            model="gpt-4o-mini",
            messages=messages,
            response_format={"type": "json_object"},
            max_tokens=800,
        )

        score_data = json.loads(response.choices[0].message.content)

        # Generate TTS audio for the spoken feedback
        tts_audio_base64 = None
        try:
            spoken = score_data.get("spokenFeedback", "Great vibes!")
            audio_generator = elevenlabs_client.text_to_speech.convert(
                text=spoken,
                voice_id="pNInz6obpgDQGcFmaJgB",  # "Adam" voice
                model_id="eleven_multilingual_v2",
                voice_settings={
                    "stability": 0.3,
                    "similarity_boost": 0.7,
                    "style": 0.5,
                },
            )
            # Collect audio bytes
            audio_bytes = b""
            for chunk in audio_generator:
                audio_bytes += chunk
            tts_audio_base64 = base64.b64encode(audio_bytes).decode("utf-8")
        except Exception as tts_error:
            print(f"TTS error: {tts_error}")

        score_data["ttsAudioBase64"] = tts_audio_base64
        return score_data

    except Exception as e:
        return {
            "overallScore": 7.5,
            "vibeDescription": "Good vibes all around!",
            "oneLiner": "Keep jamming!",
            "instruments": {},
            "spokenFeedback": "That was pretty solid! Good vibes all around.",
            "ttsAudioBase64": None,
            "error": str(e),
        }
