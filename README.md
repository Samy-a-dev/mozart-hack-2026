# BAND

A multiplayer AI-powered jam session app. 3 people join on phones via QR code, 1 person joins on a laptop keyboard, and an AI bandmate joins automatically. Say "Let's jam with jazz" and everyone is playing in sync within seconds. No musical skill required.

Built by **Mesona AI** for Mozart Hackathon 2026.

## How It Works

1. **Voice command** — Say "Let's jam with jazz" into the laptop mic. The genre locks in, BPM sets, and instruments load.
2. **QR scan** — QR codes on the table map to instruments (drums, bass, synth, guitar). Guests scan one — their phone becomes that instrument instantly, no app install.
3. **Jam** — Everyone taps/swipes their devices. Sound plays through the main speakers. The big screen shows a live visual mixer.
4. **AI plays along** — GPT-4o listens to the mix and plays its own part as another track on the mixer.
5. **Hum to play** — Hum into a phone mic and it converts to synth notes in the mix.
6. **Switch genres** — Say "Switch to funk" mid-session. The backing track crossfades, samples swap, the jam evolves.

**Core principle: Nobody can sound bad.** Scale-locking ensures only correct notes are available. Quantization snaps everything to the beat. The AI fills gaps.

## Tech Stack

- **[PartyKit](https://partykit.io)** — Real-time multiplayer server (WebSocket rooms)
- **[Tone.js](https://tonejs.github.io) + [smplr](https://github.com/danigb/smplr)** — Web Audio synthesis and sampled instruments
- **React** — UI for phone instruments and display views
- **OpenAI GPT-4o** — Voice command parsing, AI bandmate, scoring
- **ElevenLabs** — TTS feedback, sound effects, music composition, voice changer
- **Web Speech API** — Browser-native voice recognition

## Getting Started

### Prerequisites

- Node.js 18+
- Python 3.10+ (for AI server features)

### Install & Run

```bash
npm install
npm run dev
```

This starts the PartyKit dev server with live reload at `http://localhost:1999`.

### Environment Variables

Create a `.env` file in the root:

```
CLOUDFLARE_API_TOKEN=your_token
OPENAI_API_KEY=your_key
ELEVENLABS_API_KEY=your_key
```

### AI Server (optional)

The Python AI server provides voice command processing, AI scoring, and hum-to-MIDI conversion.

```bash
cd ai-server
pip install -r requirements.txt
python main.py
```

### Deploy

```bash
npm run deploy
```

Deploys to PartyKit's edge network via Cloudflare.

## Project Structure

```
src/
  server.ts          — PartyKit server (WebSocket room logic, AI integration)
  client.tsx         — React app entry point
  App.tsx            — Main app component with routing
  types.ts           — Shared TypeScript types
  instruments/       — Phone instrument UIs (Drums, Bass, Guitar, Synth)
  display/           — Big screen views (Lobby, Mixer, ScoreDisplay, etc.)
  audio/             — Audio engine, genre configs, scoring
  recording/         — Session recording, export (WAV, MIDI, JSON, Ableton)
  hooks/             — React hooks (PartySocket connection)
  voice/             — Speech command recognition
ai-server/           — Python AI services
public/
  sfx/               — Pre-generated sound effects
  qrcodes/           — Instrument QR code images
scripts/             — Utility scripts (QR generation, deployment)
```

## License

MIT
