"""BAND AI Server — FastAPI endpoints for Brev GPU instance."""
import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="BAND AI Server", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Import endpoint routers
from voice_command import router as voice_router
from ai_listen import router as listen_router
from ai_score import router as score_router
from hum_to_midi import router as hum_router

app.include_router(voice_router, prefix="/ai")
app.include_router(listen_router, prefix="/ai")
app.include_router(score_router, prefix="/ai")
app.include_router(hum_router, prefix="/ai")


@app.get("/health")
async def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
