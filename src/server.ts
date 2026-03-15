import type * as Party from "partykit/server";

interface Player {
  instrument: string;
  name: string;
}

interface RoomState {
  genre: string;
  bpm: number;
  key: string;
  scale: string;
  notes: number[];
  players: Record<string, Player>;
  isPlaying: boolean;
  beatCount: number;
  startTime: number;
  aiEnabled: boolean;
}

// --- Voice IDs ---
const ELEVENLABS_SCORE_VOICE = "pNInz6obpgDQGcFmaJgB"; // Adam — clear narrator
const ELEVENLABS_MC_VOICE = "TX3LPaxmHKxFdv7VOQHJ"; // Liam — energetic MC

// --- Prompts ---

const SCORING_PROMPT = `You are a fun, witty music judge scoring a live jam session.
Rate the session based on the context provided. Be encouraging but honest.
Be specific about what each instrument did well or could improve.
Keep it light and entertaining — this is a hackathon demo, not a conservatory exam.

Return ONLY valid JSON:
{
  "overallScore": 7.8,
  "vibeDescription": "smooth jazz meets controlled chaos",
  "oneLiner": "I'd listen to this on a rainy Tuesday.",
  "instruments": {
    "drums": {"score": 8.5, "feedback": "Locked in tight."},
    "bass": {"score": 7.0, "feedback": "Solid groove."}
  },
  "spokenFeedback": "That was a 7.8 out of 10! The drums were locked in..."
}
Only include instruments actually playing. spokenFeedback = 2-3 entertaining sentences.`;

const AUDIO_SCORING_PROMPT = `You are a fun, witty music judge. You are LISTENING to a real audio recording of a live jam session.
Score what you actually HEAR. Comment on rhythm, harmony, energy, and cohesion.
Be encouraging but honest. Keep it light and entertaining.

Return ONLY valid JSON:
{
  "overallScore": 7.8,
  "vibeDescription": "smooth jazz meets controlled chaos",
  "oneLiner": "I'd listen to this on a rainy Tuesday.",
  "instruments": {
    "drums": {"score": 8.5, "feedback": "Locked in tight."},
    "bass": {"score": 7.0, "feedback": "Solid groove."}
  },
  "spokenFeedback": "That was a 7.8 out of 10! The drums were locked in..."
}
Only include instruments you can hear. spokenFeedback = 2-3 entertaining sentences.`;

const AI_BANDMATE_PROMPT = `You are an AI bandmate in a live jam session. You LISTEN to what players are doing and REACT.

Rules:
- Fill gaps: pick an instrument nobody is playing. If all covered, add tasteful fills on synth.
- MATCH the energy: if players are going hard (high velocity/density), go hard. If sparse/chill, stay minimal.
- When one player is soloing (high activity, others quiet), BACK OFF — play sparse support.
- When everyone is going full force, lock in with the groove — complement, don't clash.
- Never overpower humans. You're the sidekick, not the star.
- Use the "instrument" field to specify what you play (drums, bass, synth, guitar).

Return ONLY valid JSON:
{
  "instrument": "bass",
  "notes": [
    {"note": 60, "startBeat": 0, "duration": 0.5, "velocity": 80},
    {"note": 64, "startBeat": 1, "duration": 0.5, "velocity": 70}
  ]
}`;

const MC_PROMPT = `You are DJ VIBES, the hypest MC in the game. You host a live multiplayer music jam session.

Your personality:
- High energy, street-smart, music-obsessed
- Use music slang naturally: "fire", "slaps", "going crazy", "locked in", "vibes immaculate", "cooking"
- Genre-aware nicknames: jazz = "smooth cats", funk = "groovy souls", lofi = "chill architects", edm = "bass heads", afrobeats = "rhythm kings"
- Keep it SHORT: 1-2 punchy sentences max, under 25 words total
- Never repeat your last line. Always say something fresh.
- Scale your energy with the crowd energy level provided:
  Low (0-30): chill, laid back, warming up the room
  Mid (31-70): hyped, encouraging, building momentum
  High (71-100): LOSING YOUR MIND, peak hype, the room is ON FIRE

NEVER use quotation marks. NEVER describe actions. Just speak directly as if you're on a mic.`;

const REMIX_PROMPT = `You are a music producer. Given a jam session's score data, write a concise music production prompt for AI music generation.

Include:
- Genre and subgenre feel
- BPM and key
- Each instrument's role and character (based on the feedback)
- Overall energy and mood
- Song structure suggestion (intro, verse, chorus, bridge, outro)

Output a single paragraph, 3-5 sentences, that could be fed directly to a music generation AI.
Be specific about instruments, rhythms, and production style. Do NOT include JSON. Just the text prompt.`;

// --- SFX prompts by genre ---
const GENRE_SFX_PROMPTS: Record<string, string> = {
  jazz: "smooth jazz club transition, soft cymbal swell with upright bass slide, 2 seconds",
  funk: "funky wah-wah guitar hit with tight snare crack, groovy transition, 2 seconds",
  lofi: "lo-fi vinyl crackle with soft piano chord and rain ambience, 2 seconds",
  edm: "electronic build-up riser with bass drop impact, DJ transition, 2 seconds",
  afrobeats: "afrobeat percussion fill with shaker and talking drum, 2 seconds",
};

export default class JamRoom implements Party.Server {
  state: RoomState;
  aiInterval: ReturnType<typeof setInterval> | null = null;

  // MC state
  mcHistory: string[] = [];
  energyLevel: number = 30;
  lastMCTime: number = 0;
  mcHypeInterval: ReturnType<typeof setInterval> | null = null;

  // Player activity tracking
  playerActivity: Record<string, { noteCount: number; recentNotes: number; velocitySum: number; recentVelocitySum: number; lastNoteTime: number }> = {};

  // Audience state
  audienceConnections: Set<string> = new Set();
  audienceCount: number = 0;
  clapAccumulator: number = 0;
  clapInterval: ReturnType<typeof setInterval> | null = null;

  constructor(readonly room: Party.Room) {
    this.state = {
      genre: "jazz",
      bpm: 120,
      key: "Bb",
      scale: "major",
      notes: [58, 60, 62, 63, 65, 67, 69, 70],
      players: {},
      isPlaying: false,
      beatCount: 0,
      startTime: 0,
      aiEnabled: true,
    };
  }

  quantise(timestamp: number): number {
    const msPerBeat = 60000 / this.state.bpm;
    const msPerSixteenth = msPerBeat / 4;
    return Math.round(timestamp / msPerSixteenth) * msPerSixteenth;
  }

  onConnect(conn: Party.Connection, ctx: Party.ConnectionContext) {
    const url = new URL(ctx.request.url);
    const mode = url.searchParams.get("mode");

    if (mode === "audience") {
      this.audienceConnections.add(conn.id);
      this.audienceCount = this.audienceConnections.size;
      conn.send(
        JSON.stringify({
          type: "room_state",
          ...this.state,
          audienceCount: this.audienceCount,
        })
      );
      if (!this.clapInterval) this.startClapAggregation();
      // MC announces audience milestones
      if (this.audienceCount === 1) {
        this.generateMCAudio("The first spectator just showed up to watch the jam live", "normal");
      } else if (this.audienceCount % 5 === 0) {
        this.generateMCAudio(`${this.audienceCount} people are now watching the jam live`, "low");
      }
      console.log(`Audience member ${conn.id} connected (${this.audienceCount} total)`);
      return;
    }

    conn.send(
      JSON.stringify({
        type: "room_state",
        ...this.state,
      })
    );

    // Send system status so clients know which APIs are configured
    conn.send(
      JSON.stringify({
        type: "system_status",
        openai: !!(this.room.env?.OPENAI_API_KEY),
        elevenlabs: !!(this.room.env?.ELEVENLABS_API_KEY),
        brev: !!(this.room.env?.BREV_AI_ENDPOINT),
        partykit: true,
      })
    );

    console.log(`Player ${conn.id} connected to room ${this.room.id}`);
  }

  onMessage(message: string, sender: Party.Connection) {
    try {
      const event = JSON.parse(message);

      switch (event.type) {
        case "player_join": {
          this.state.players[sender.id] = {
            instrument: event.instrument,
            name: event.name || `Player ${Object.keys(this.state.players).length + 1}`,
          };
          this.room.broadcast(
            JSON.stringify({ ...event, playerId: sender.id })
          );
          // P4: MC announces new player
          this.generateMCAudio(
            `A new ${event.instrument} player named ${event.name || "mystery musician"} just joined the ${this.state.genre} jam`
          );
          break;
        }

        case "note_on":
        case "note_off": {
          const quantisedEvent = {
            ...event,
            playerId: sender.id,
            timestamp: this.quantise(event.timestamp || Date.now()),
          };
          this.room.broadcast(JSON.stringify(quantisedEvent), [sender.id]);
          // Track player activity for AI bandmate awareness
          if (event.type === "note_on") {
            if (!this.playerActivity[sender.id]) {
              this.playerActivity[sender.id] = { noteCount: 0, recentNotes: 0, velocitySum: 0, recentVelocitySum: 0, lastNoteTime: 0 };
            }
            const pa = this.playerActivity[sender.id];
            pa.noteCount++;
            pa.recentNotes++;
            pa.velocitySum += (event.velocity || 80);
            pa.recentVelocitySum += (event.velocity || 80);
            pa.lastNoteTime = Date.now();
          }
          break;
        }

        case "control_change": {
          this.room.broadcast(
            JSON.stringify({ ...event, playerId: sender.id }),
            [sender.id]
          );
          break;
        }

        case "genre_change": {
          // Block genre changes during active jam
          if (this.state.isPlaying) {
            sender.send(JSON.stringify({
              type: "genre_locked",
              message: "Genre is locked during a jam session",
            }));
            break;
          }
          const prevGenre = this.state.genre;
          this.state.genre = event.genre;
          this.state.bpm = event.bpm;
          this.state.key = event.key;
          this.state.scale = event.scale;
          this.state.notes = event.notes;
          this.state.isPlaying = true;
          this.state.startTime = Date.now();
          this.state.beatCount = 0;
          this.room.broadcast(JSON.stringify(event));
          // Start AI bandmate interval
          this.startAiBandmate();
          // P3: Generate SFX for genre transition
          this.generateTransitionSFX(event.genre);
          // P4: MC announces genre change
          this.generateMCAudio(
            `The genre just switched from ${prevGenre} to ${event.genre} at ${event.bpm} BPM`
          );
          break;
        }

        case "score_request": {
          this.handleScoreRequest(sender, event.audioBase64);
          break;
        }

        case "score_result": {
          this.room.broadcast(JSON.stringify(event));
          break;
        }

        case "ai_toggle": {
          this.state.aiEnabled = event.enabled;
          if (!this.state.aiEnabled && this.aiInterval) {
            clearInterval(this.aiInterval);
            this.aiInterval = null;
          } else if (this.state.aiEnabled && this.state.isPlaying) {
            this.startAiBandmate();
          }
          this.room.broadcast(JSON.stringify(event));
          break;
        }

        case "sync_request": {
          sender.send(
            JSON.stringify({
              type: "sync",
              bpm: this.state.bpm,
              beat: this.state.beatCount,
              serverTime: Date.now(),
            })
          );
          break;
        }

        // P5: Ableton export request
        case "ableton_export": {
          this.handleAbletonExport(event);
          break;
        }

        // P6+P7: Hum recording for pitch detection or voice change
        case "hum_recording": {
          this.handleHumRecording(event, sender);
          break;
        }

        // AI Remix: generate polished version of the jam
        case "remix_request": {
          this.handleRemixRequest(event);
          break;
        }

        // P8: Audience clap
        case "audience_clap": {
          if (!this.audienceConnections.has(sender.id)) break;
          const intensity = event.intensity || 1;
          this.clapAccumulator += intensity;
          this.energyLevel = Math.min(100, this.energyLevel + intensity * 2);
          break;
        }

        default: {
          this.room.broadcast(JSON.stringify(event), [sender.id]);
        }
      }
    } catch (e) {
      console.error("Failed to parse message:", e);
    }
  }

  onClose(conn: Party.Connection) {
    // Handle audience disconnect
    if (this.audienceConnections.has(conn.id)) {
      this.audienceConnections.delete(conn.id);
      this.audienceCount = this.audienceConnections.size;
      if (this.audienceCount === 0 && this.clapInterval) {
        clearInterval(this.clapInterval);
        this.clapInterval = null;
      }
      console.log(`Audience member ${conn.id} disconnected (${this.audienceCount} remaining)`);
      return;
    }

    // Handle player disconnect
    const player = this.state.players[conn.id];
    delete this.state.players[conn.id];
    delete this.playerActivity[conn.id];
    this.room.broadcast(
      JSON.stringify({
        type: "player_leave",
        playerId: conn.id,
        instrument: player?.instrument,
      })
    );

    // MC reacts to player leaving
    if (player) {
      this.generateMCAudio(`${player.name} just left the ${this.state.genre} session`, "low");
    }

    // Stop AI if no players left
    if (Object.keys(this.state.players).length === 0) {
      this.state.isPlaying = false;
      if (this.aiInterval) {
        clearInterval(this.aiInterval);
        this.aiInterval = null;
      }
      if (this.mcHypeInterval) {
        clearInterval(this.mcHypeInterval);
        this.mcHypeInterval = null;
      }
    }

    console.log(`Player ${conn.id} disconnected`);
  }

  // =============================================
  // P1+P2: AI Scoring (GPT-4o-audio-preview + ElevenLabs TTS)
  // =============================================
  async handleScoreRequest(sender: Party.Connection, audioBase64?: string) {
    const playerInstruments = Object.values(this.state.players).map(
      (p) => p.instrument
    );

    const brevEndpoint = this.room.env?.BREV_AI_ENDPOINT as string | undefined;
    const openaiKey = this.room.env?.OPENAI_API_KEY as string | undefined;
    const elevenLabsKey = this.room.env?.ELEVENLABS_API_KEY as string | undefined;

    let scoreResult: any;

    // Try Brev first — single call does scoring + TTS, fastest path
    if (!scoreResult && brevEndpoint) {
      try {
        console.log("Scoring via Brev AI server...");
        const res = await fetch(`${brevEndpoint}/ai/score`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audio_base64: audioBase64,
            genre: this.state.genre,
            bpm: this.state.bpm,
            key: this.state.key,
            player_instruments: playerInstruments,
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data && typeof data.overallScore === "number") {
            scoreResult = data;
            console.log("Brev scoring succeeded!");
          }
        }
      } catch (e) {
        console.warn("Brev scoring failed, falling back to direct API:", e);
      }
    }

    // P1: Try GPT-4o-audio-preview with actual audio first
    if (!scoreResult && openaiKey && audioBase64) {
      try {
        console.log("Scoring with GPT-4o-audio-preview (real audio)...");
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-audio-preview",
            messages: [
              { role: "system", content: AUDIO_SCORING_PROMPT },
              {
                role: "user",
                content: [
                  {
                    type: "text",
                    text: `Listen to this ${this.state.genre} jam at ${this.state.bpm} BPM in ${this.state.key} ${this.state.scale}. Active instruments: ${playerInstruments.join(", ")}. Score what you hear!`,
                  },
                  {
                    type: "input_audio",
                    input_audio: {
                      data: audioBase64,
                      format: "wav",
                    },
                  },
                ],
              },
            ],
            response_format: { type: "json_object" },
            max_tokens: 800,
          }),
        });
        const data = await res.json();
        if (data.choices?.[0]?.message?.content) {
          const parsed = JSON.parse(data.choices[0].message.content);
          if (parsed && typeof parsed.overallScore === "number") {
            scoreResult = parsed;
            // Ensure required fields have defaults
            scoreResult.spokenFeedback = scoreResult.spokenFeedback || `That was a ${scoreResult.overallScore} out of 10!`;
            scoreResult.vibeDescription = scoreResult.vibeDescription || "pure vibes";
            scoreResult.oneLiner = scoreResult.oneLiner || "Not bad at all!";
            scoreResult.instruments = scoreResult.instruments || {};
            console.log("GPT-4o-audio-preview scoring succeeded!");
          }
        }
      } catch (e) {
        console.warn("GPT-4o-audio-preview scoring failed, falling back to text:", e);
      }
    }

    // Fallback: GPT-4o-mini text-only scoring
    if (!scoreResult && openaiKey) {
      try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              { role: "system", content: SCORING_PROMPT },
              {
                role: "user",
                content: `Score this ${this.state.genre} jam at ${this.state.bpm} BPM in ${this.state.key} ${this.state.scale}. Active instruments: ${playerInstruments.join(", ")}`,
              },
            ],
            response_format: { type: "json_object" },
            max_tokens: 600,
          }),
        });
        const data = await res.json();
        const parsed = JSON.parse(data.choices[0].message.content);
        if (parsed && typeof parsed.overallScore === "number") {
          scoreResult = parsed;
          scoreResult.spokenFeedback = scoreResult.spokenFeedback || `That was a ${scoreResult.overallScore} out of 10!`;
          scoreResult.vibeDescription = scoreResult.vibeDescription || "pure vibes";
          scoreResult.oneLiner = scoreResult.oneLiner || "Not bad at all!";
          scoreResult.instruments = scoreResult.instruments || {};
        }
      } catch (e) {
        console.warn("OpenAI scoring failed, using mock:", e);
      }
    }

    // Fallback mock score
    if (!scoreResult) {
      scoreResult = this.generateMockScore(playerInstruments);
    }

    // P2: Generate ElevenLabs TTS for spoken feedback
    let ttsAudioBase64: string | undefined;
    if (elevenLabsKey && scoreResult.spokenFeedback) {
      try {
        ttsAudioBase64 = await this.generateElevenLabsTTS(
          scoreResult.spokenFeedback,
          ELEVENLABS_SCORE_VOICE,
          elevenLabsKey
        );
      } catch (e) {
        console.warn("ElevenLabs TTS failed:", e);
      }
    }

    // Broadcast score to all clients
    this.room.broadcast(
      JSON.stringify({
        type: "score_result",
        ...scoreResult,
        ...(ttsAudioBase64 ? { ttsAudioBase64 } : {}),
      })
    );

    // P3: Generate crowd reaction SFX
    this.generateScoreReactionSFX(scoreResult.overallScore);

    // P4: MC comments on score
    this.generateMCAudio(
      `The jam just got scored ${scoreResult.overallScore} out of 10, described as "${scoreResult.vibeDescription}"`
    );
  }

  generateMockScore(instruments: string[]) {
    const base = 6 + Math.random() * 3.5;
    const instScores: Record<string, { score: number; feedback: string }> = {};
    for (const inst of instruments) {
      instScores[inst] = {
        score: Math.round((base + (Math.random() - 0.5) * 3) * 10) / 10,
        feedback: `Solid ${inst} work. Keep it up!`,
      };
    }
    instScores.ai = {
      score: Math.round((base + 1) * 10) / 10,
      feedback: "Obviously the best musician in the room.",
    };
    return {
      overallScore: Math.round(base * 10) / 10,
      vibeDescription: "pure vibes and good times",
      oneLiner: "Not bad for a hackathon demo!",
      instruments: instScores,
      spokenFeedback: `That was a ${Math.round(base * 10) / 10} out of 10! Great jam everyone.`,
    };
  }

  // =============================================
  // AI Remix: Auto-generate polished version of the jam
  // =============================================
  async handleRemixRequest(event: any) {
    const openaiKey = this.room.env?.OPENAI_API_KEY as string | undefined;
    const elevenLabsKey = this.room.env?.ELEVENLABS_API_KEY as
      | string
      | undefined;

    // Immediately broadcast generating status
    this.room.broadcast(
      JSON.stringify({ type: "remix_status", status: "generating" }),
    );

    try {
      // Step 1: Generate music production prompt via GPT-4o-mini
      let musicPrompt: string | undefined;

      if (openaiKey) {
        const scoreData = event.scoreData || {};
        const instrumentFeedback = Object.entries(
          scoreData.instruments || {},
        )
          .map(
            ([inst, info]: [string, any]) =>
              `${inst} (${info.score}/10): ${info.feedback}`,
          )
          .join(". ");

        const res = await fetch(
          "https://api.openai.com/v1/chat/completions",
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${openaiKey}`,
            },
            body: JSON.stringify({
              model: "gpt-4o-mini",
              messages: [
                { role: "system", content: REMIX_PROMPT },
                {
                  role: "user",
                  content: `Genre: ${event.genre || this.state.genre}. BPM: ${event.bpm || this.state.bpm}. Key: ${event.key || this.state.key} ${event.scale || this.state.scale}. Instruments: ${(event.playerInstruments || []).join(", ")}. Overall score: ${scoreData.overallScore || "N/A"}/10. Vibe: ${scoreData.vibeDescription || "good vibes"}. ${instrumentFeedback}`,
                },
              ],
              max_tokens: 300,
            }),
          },
        );

        const data = await res.json();
        musicPrompt = data.choices?.[0]?.message?.content?.trim();
      }

      // Fallback prompt if GPT fails
      if (!musicPrompt) {
        const instruments =
          event.playerInstruments ||
          Object.values(this.state.players).map((p: any) => p.instrument);
        musicPrompt = `A ${event.genre || this.state.genre} track at ${event.bpm || this.state.bpm} BPM in ${event.key || this.state.key} ${event.scale || this.state.scale}. Studio-quality production with ${instruments.join(", ")}. Polished and energetic.`;
      }

      console.log("Remix prompt:", musicPrompt);

      if (!elevenLabsKey) {
        throw new Error("ELEVENLABS_API_KEY not configured");
      }

      // Step 2: Create composition plan (free, no credits)
      console.log("Creating ElevenLabs composition plan...");
      const planRes = await fetch(
        "https://api.elevenlabs.io/v1/music/plan",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": elevenLabsKey,
          },
          body: JSON.stringify({
            prompt: musicPrompt,
            music_length_ms: 60000,
            model_id: "music_v1",
          }),
        },
      );

      if (!planRes.ok) {
        const errText = await planRes.text();
        throw new Error(
          `Composition plan failed (HTTP ${planRes.status}): ${errText}`,
        );
      }

      const compositionPlan = await planRes.json();
      console.log(
        "Composition plan created:",
        JSON.stringify(compositionPlan).slice(0, 200),
      );

      // Step 3: Generate music from composition plan
      console.log("Generating music from composition plan...");
      const musicRes = await fetch(
        "https://api.elevenlabs.io/v1/music/detailed",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "xi-api-key": elevenLabsKey,
          },
          body: JSON.stringify({
            composition_plan: compositionPlan,
            model_id: "music_v1",
          }),
        },
      );

      if (!musicRes.ok) {
        const errText = await musicRes.text();
        throw new Error(
          `Music generation failed (HTTP ${musicRes.status}): ${errText}`,
        );
      }

      // Convert audio response to base64
      const audioBuffer = await musicRes.arrayBuffer();
      const audioBytes = new Uint8Array(audioBuffer);
      let binary = "";
      for (let i = 0; i < audioBytes.length; i++) {
        binary += String.fromCharCode(audioBytes[i]);
      }
      const audioBase64 = btoa(binary);

      console.log(`Remix generated! Audio size: ${audioBytes.length} bytes`);

      // Broadcast result to all clients
      this.room.broadcast(
        JSON.stringify({
          type: "remix_result",
          audioBase64,
          prompt: musicPrompt,
          status: "complete",
        }),
      );
    } catch (e: any) {
      console.error("Remix generation failed:", e);
      this.room.broadcast(
        JSON.stringify({
          type: "remix_result",
          status: "error",
          error: e.message || "Remix generation failed. Try again.",
        }),
      );
    }
  }

  // =============================================
  // P2: ElevenLabs TTS Helper
  // =============================================
  async generateElevenLabsTTS(
    text: string,
    voiceId: string,
    apiKey: string,
    energy?: number
  ): Promise<string> {
    // Dynamic voice: higher energy = less stable (more expressive) + higher similarity
    const stability = energy !== undefined
      ? Math.max(0.2, 0.6 - energy / 200)
      : 0.5;
    const similarityBoost = energy !== undefined
      ? Math.min(0.9, 0.6 + energy / 300)
      : 0.75;

    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": apiKey,
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_turbo_v2_5",
          voice_settings: {
            stability,
            similarity_boost: similarityBoost,
          },
        }),
      }
    );

    if (!res.ok) {
      throw new Error(`ElevenLabs TTS HTTP ${res.status}`);
    }

    const arrayBuffer = await res.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    // Convert to base64
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  // =============================================
  // P3: ElevenLabs SFX Generation
  // =============================================
  async generateTransitionSFX(genre: string) {
    const elevenLabsKey = this.room.env?.ELEVENLABS_API_KEY as string | undefined;
    if (!elevenLabsKey) return;

    const prompt = GENRE_SFX_PROMPTS[genre] || "musical transition sound effect, 2 seconds";

    try {
      const res = await fetch("https://api.elevenlabs.io/v1/sound-generation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": elevenLabsKey,
        },
        body: JSON.stringify({
          text: prompt,
          duration_seconds: 2.0,
        }),
      });

      if (!res.ok) {
        console.warn(`ElevenLabs SFX HTTP ${res.status}`);
        return;
      }

      const arrayBuffer = await res.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const audioBase64 = btoa(binary);

      this.room.broadcast(
        JSON.stringify({
          type: "sfx_result",
          audioBase64,
          trigger: "genre_change",
        })
      );
    } catch (e) {
      console.warn("SFX generation failed:", e);
    }
  }

  async generateScoreReactionSFX(score: number) {
    const elevenLabsKey = this.room.env?.ELEVENLABS_API_KEY as string | undefined;
    if (!elevenLabsKey) return;

    const prompt =
      score >= 8
        ? "excited crowd cheering and clapping, 2 seconds"
        : score >= 5
          ? "polite crowd applause with some whistles, 2 seconds"
          : "sympathetic crowd murmur with scattered claps, 2 seconds";

    try {
      const res = await fetch("https://api.elevenlabs.io/v1/sound-generation", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "xi-api-key": elevenLabsKey,
        },
        body: JSON.stringify({
          text: prompt,
          duration_seconds: 2.0,
        }),
      });

      if (!res.ok) return;

      const arrayBuffer = await res.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let binary = "";
      for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      const audioBase64 = btoa(binary);

      this.room.broadcast(
        JSON.stringify({
          type: "sfx_result",
          audioBase64,
          trigger: "score_reaction",
        })
      );
    } catch (e) {
      console.warn("Score reaction SFX failed:", e);
    }
  }

  // =============================================
  // P4: AI MC Voice Commentary
  // =============================================
  async generateMCAudio(eventDescription: string, priority: "low" | "normal" | "high" = "normal") {
    const now = Date.now();
    if (priority === "low" && now - this.lastMCTime < 5000) return;
    if (priority === "normal" && now - this.lastMCTime < 3000) return;
    this.lastMCTime = now;

    const openaiKey = this.room.env?.OPENAI_API_KEY as string | undefined;
    const elevenLabsKey = this.room.env?.ELEVENLABS_API_KEY as string | undefined;
    console.log("[DEBUG] ElevenLabs key present:", !!elevenLabsKey, "| first 8 chars:", elevenLabsKey?.slice(0, 8) || "MISSING");
    if (!openaiKey || !elevenLabsKey) return;

    try {
      const playerList = Object.values(this.state.players)
        .map((p) => `${p.name} on ${p.instrument}`)
        .join(", ");

      const contextMessage = `Session context:
- Genre: ${this.state.genre} at ${this.state.bpm} BPM
- Players: ${playerList || "none yet"}
- Audience: ${this.audienceCount} spectators watching
- Crowd energy: ${this.energyLevel}/100
- Your last lines (DO NOT REPEAT): ${this.mcHistory.slice(-3).join(" | ") || "none yet"}

Event: ${eventDescription}`;

      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [
            { role: "system", content: MC_PROMPT },
            { role: "user", content: contextMessage },
          ],
          max_tokens: 60,
        }),
      });

      const data = await res.json();
      const mcLine = data.choices?.[0]?.message?.content?.trim();
      if (!mcLine) return;

      this.mcHistory.push(mcLine);
      if (this.mcHistory.length > 5) this.mcHistory.shift();

      let audioBase64: string | null = null;
      try {
        audioBase64 = await this.generateElevenLabsTTS(
          mcLine,
          ELEVENLABS_MC_VOICE,
          elevenLabsKey,
          this.energyLevel
        );
      } catch (ttsErr) {
        console.warn("✘ [ERROR] MC TTS failed, broadcasting text only:", ttsErr);
      }

      this.room.broadcast(
        JSON.stringify({
          type: "mc_audio",
          audioBase64,
          text: mcLine,
        })
      );
    } catch (e) {
      console.warn("✘ [ERROR] MC audio generation failed:", e);
    }
  }

  // =============================================
  // P5: Ableton Export (forward to AbletonMCP)
  // =============================================
  async handleAbletonExport(event: any) {
    const abletonEndpoint = (this.room.env?.ABLETON_MCP_ENDPOINT as string) || "http://localhost:9000";

    try {
      // Forward commands to AbletonMCP running on Samy's laptop
      const res = await fetch(`${abletonEndpoint}/execute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
      });

      const result = await res.json();
      this.room.broadcast(
        JSON.stringify({
          type: "ableton_export_result",
          success: result.success ?? true,
        })
      );
    } catch (e) {
      console.warn("Ableton export failed:", e);
      this.room.broadcast(
        JSON.stringify({
          type: "ableton_export_result",
          success: false,
          error: "Could not connect to Ableton. Is AbletonMCP running?",
        })
      );
    }
  }

  // =============================================
  // P6+P7: Hum Recording (Basic Pitch + Voice Changer)
  // =============================================
  async handleHumRecording(event: any, sender: Party.Connection) {
    const elevenLabsKey = this.room.env?.ELEVENLABS_API_KEY as string | undefined;

    // P7: Voice changer via ElevenLabs Speech-to-Speech
    if (event.mode === "voice_change" && elevenLabsKey) {
      try {
        // Decode base64 audio to binary
        const binaryStr = atob(event.audioBase64);
        const bytes = new Uint8Array(binaryStr.length);
        for (let i = 0; i < binaryStr.length; i++) {
          bytes[i] = binaryStr.charCodeAt(i);
        }

        // Create form data for speech-to-speech
        const boundary = "----FormBoundary" + Math.random().toString(36).slice(2);
        const voiceId = ELEVENLABS_SCORE_VOICE; // Use a clean voice for transformation

        // Build multipart form body
        const bodyParts: Uint8Array[] = [];
        const encoder = new TextEncoder();

        // Audio file part
        bodyParts.push(encoder.encode(
          `--${boundary}\r\nContent-Disposition: form-data; name="audio"; filename="hum.wav"\r\nContent-Type: audio/wav\r\n\r\n`
        ));
        bodyParts.push(bytes);
        bodyParts.push(encoder.encode("\r\n"));

        // Model ID part
        bodyParts.push(encoder.encode(
          `--${boundary}\r\nContent-Disposition: form-data; name="model_id"\r\n\r\neleven_english_sts_v2\r\n`
        ));

        // End boundary
        bodyParts.push(encoder.encode(`--${boundary}--\r\n`));

        // Combine parts
        const totalLength = bodyParts.reduce((sum, part) => sum + part.length, 0);
        const body = new Uint8Array(totalLength);
        let offset = 0;
        for (const part of bodyParts) {
          body.set(part, offset);
          offset += part.length;
        }

        const res = await fetch(
          `https://api.elevenlabs.io/v1/speech-to-speech/${voiceId}`,
          {
            method: "POST",
            headers: {
              "xi-api-key": elevenLabsKey,
              "Content-Type": `multipart/form-data; boundary=${boundary}`,
            },
            body: body,
          }
        );

        if (res.ok) {
          const arrayBuffer = await res.arrayBuffer();
          const resultBytes = new Uint8Array(arrayBuffer);
          let binary = "";
          for (let i = 0; i < resultBytes.length; i++) {
            binary += String.fromCharCode(resultBytes[i]);
          }
          const resultBase64 = btoa(binary);

          this.room.broadcast(
            JSON.stringify({
              type: "voice_changed_result",
              audioBase64: resultBase64,
              playerId: sender.id,
            })
          );
        }
      } catch (e) {
        console.warn("Voice changer failed:", e);
      }
    }

    // P6: Pitch detection — try Brev Basic Pitch first (GPU-accelerated), fall back to client-detected notes
    if (event.mode === "pitch") {
      const brevEndpoint = this.room.env?.BREV_AI_ENDPOINT as string | undefined;

      // Try server-side Basic Pitch via Brev for better accuracy
      if (brevEndpoint && event.audioBase64) {
        try {
          const res = await fetch(`${brevEndpoint}/ai/hum-to-midi`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              audio_base64: event.audioBase64,
              genre: this.state.genre,
              key: this.state.key,
              scale: this.state.scale,
              bpm: this.state.bpm,
            }),
          });
          if (res.ok) {
            const result = await res.json();
            if (result.notes && result.notes.length > 0) {
              const msPerBeat = 60000 / this.state.bpm;
              for (const note of result.notes) {
                setTimeout(() => {
                  this.room.broadcast(
                    JSON.stringify({
                      type: "note_on",
                      instrument: "synth",
                      note: note.note,
                      velocity: note.velocity || 80,
                      timestamp: Date.now(),
                      playerId: sender.id,
                    })
                  );
                }, (note.startBeat || 0) * msPerBeat);
              }
              return; // Brev handled it
            }
          }
        } catch (e) {
          console.warn("Brev hum-to-midi failed, using client-detected notes:", e);
        }
      }

      // Fall back to client-detected notes (browser autocorrelation)
      if (event.notes) {
        for (const note of event.notes) {
          this.room.broadcast(
            JSON.stringify({
              type: "note_on",
              instrument: "synth",
              note: note.note,
              velocity: note.velocity || 80,
              timestamp: Date.now(),
              playerId: sender.id,
            })
          );
        }
      }
    }
  }

  // =============================================
  // AI Bandmate
  // =============================================
  startAiBandmate() {
    if (this.aiInterval) clearInterval(this.aiInterval);
    if (this.mcHypeInterval) clearInterval(this.mcHypeInterval);
    if (!this.state.aiEnabled) return;

    // Every 8 bars, generate AI notes
    const msPerBar = (60000 / this.state.bpm) * 4;
    const intervalMs = msPerBar * 4; // every 4 bars — react faster

    this.aiInterval = setInterval(() => {
      if (!this.state.isPlaying || !this.state.aiEnabled) return;
      this.generateAiNotes();
    }, intervalMs);

    // Every 16 bars, MC drops a contextual hype line
    this.mcHypeInterval = setInterval(() => {
      if (!this.state.isPlaying) return;
      const playerCount = Object.keys(this.state.players).length;
      const players = Object.values(this.state.players);
      const randomPlayer = players.length > 0 ? players[Math.floor(Math.random() * players.length)] : null;
      const lines = [
        `The ${this.state.genre} jam is deep in the groove right now`,
        `${playerCount} musicians making magic at ${this.state.bpm} BPM`,
        `This ${this.state.genre} session is heating up`,
        `Listen to that ${this.state.genre} pocket, the rhythm is LOCKED`,
        `We got ${playerCount} players and they are NOT holding back`,
        `The vibe in this ${this.state.genre} session is unmatched right now`,
        ...(randomPlayer ? [
          `Shoutout to ${randomPlayer.name} on the ${randomPlayer.instrument}, absolutely cooking`,
          `${randomPlayer.name} is holding it DOWN on that ${randomPlayer.instrument}`,
        ] : []),
        `${this.state.bpm} BPM and nobody is slowing down`,
        `This is what ${this.state.genre} is supposed to sound like`,
        `Y'all are making something special right now, I can feel it`,
      ];
      this.generateMCAudio(lines[Math.floor(Math.random() * lines.length)], "low");
    }, msPerBar * 16);
  }

  // =============================================
  // P8: Audience Clap Aggregation
  // =============================================
  startClapAggregation() {
    if (this.clapInterval) return;
    this.clapInterval = setInterval(() => {
      if (this.clapAccumulator > 0) {
        this.room.broadcast(
          JSON.stringify({
            type: "audience_state",
            clapBurst: this.clapAccumulator,
            totalAudience: this.audienceCount,
            energyLevel: this.energyLevel,
          })
        );

        if (this.clapAccumulator >= 5) {
          this.generateMCAudio(
            `The audience just dropped ${this.clapAccumulator} claps, energy is at ${this.energyLevel}`,
            "low"
          );
        }

        this.clapAccumulator = 0;
      }

      // Energy decay: drift back toward 30
      if (this.energyLevel > 30) {
        this.energyLevel = Math.max(30, this.energyLevel - 1);
      }
    }, 500);
  }

  // Build a snapshot of what players are doing right now
  getPlayerSnapshot() {
    const now = Date.now();
    const players = Object.entries(this.state.players).map(([id, p]) => {
      const activity = this.playerActivity[id];
      const recentNotes = activity?.recentNotes || 0;
      const avgVelocity = activity && activity.recentNotes > 0
        ? Math.round(activity.recentVelocitySum / activity.recentNotes)
        : 0;
      const isActive = activity ? (now - activity.lastNoteTime) < 8000 : false;
      return { name: p.name, instrument: p.instrument, recentNotes, avgVelocity, isActive };
    });

    const activePlayers = players.filter(p => p.isActive);
    const totalNotes = activePlayers.reduce((sum, p) => sum + p.recentNotes, 0);
    const avgVelocity = activePlayers.length > 0
      ? Math.round(activePlayers.reduce((sum, p) => sum + p.avgVelocity, 0) / activePlayers.length)
      : 60;
    const activeInstruments = activePlayers.map(p => p.instrument);
    const missing = ["drums", "bass", "synth", "guitar"].filter(i => !activeInstruments.includes(i));

    // Detect musical dynamics
    const isSolo = activePlayers.length === 1 && players.length > 1;
    const isFullBand = activePlayers.length === players.length && players.length > 1;
    const energy = totalNotes > 20 ? "high" : totalNotes > 8 ? "medium" : "low";

    // Reset recent counters for next window
    for (const id of Object.keys(this.playerActivity)) {
      this.playerActivity[id].recentNotes = 0;
      this.playerActivity[id].recentVelocitySum = 0;
    }

    return { players, activePlayers, activeInstruments, missing, totalNotes, avgVelocity, isSolo, isFullBand, energy };
  }

  async generateAiNotes() {
    const snapshot = this.getPlayerSnapshot();
    const brevEndpoint = this.room.env?.BREV_AI_ENDPOINT as string | undefined;
    const openaiKey = this.room.env?.OPENAI_API_KEY as string | undefined;

    // Build context string describing what's happening
    const playerLines = snapshot.players.map(p =>
      p.isActive
        ? `${p.name} on ${p.instrument}: ${p.recentNotes} notes, avg velocity ${p.avgVelocity}`
        : `${p.name} on ${p.instrument}: quiet`
    ).join(". ");

    const dynamicsInfo = [
      snapshot.isSolo ? `SOLO: only ${snapshot.activePlayers[0]?.name} is playing — back off, play sparse support` : null,
      snapshot.isFullBand ? `FULL BAND: everyone is locked in — complement the groove` : null,
      `Energy: ${snapshot.energy} (${snapshot.totalNotes} notes this window, avg velocity ${snapshot.avgVelocity})`,
    ].filter(Boolean).join(". ");

    const contextPrompt = `Genre: ${this.state.genre}, ${this.state.bpm} BPM, key ${this.state.key} ${this.state.scale}.
Players: ${playerLines || "nobody playing yet"}.
${dynamicsInfo}
Missing instruments: ${snapshot.missing.join(", ") || "none — add tasteful fills"}.
Suggest 4 bars. Use MIDI note numbers in range 48-72. Match the energy level.`;

    let aiResponse: any;

    // Try Brev first
    if (!aiResponse && brevEndpoint) {
      try {
        const res = await fetch(`${brevEndpoint}/ai/listen`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            genre: this.state.genre,
            bpm: this.state.bpm,
            key: this.state.key,
            scale: this.state.scale,
            active_instruments: snapshot.activeInstruments,
            player_context: contextPrompt,
          }),
        });
        if (res.ok) {
          const parsed = await res.json();
          if (parsed && Array.isArray(parsed.notes)) {
            aiResponse = parsed;
          }
        }
      } catch (e) {
        console.warn("Brev AI listen failed:", e);
      }
    }

    // Fall back to OpenAI direct
    if (!aiResponse && openaiKey) {
      try {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${openaiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [
              { role: "system", content: AI_BANDMATE_PROMPT },
              { role: "user", content: contextPrompt },
            ],
            response_format: { type: "json_object" },
            max_tokens: 400,
          }),
        });
        const data = await res.json();
        const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}");
        if (parsed && Array.isArray(parsed.notes)) {
          aiResponse = parsed;
        }
      } catch (e) {
        console.warn("OpenAI AI bandmate failed:", e);
      }
    }

    // Fall back to smart pattern
    if (!aiResponse) {
      aiResponse = this.generateSmartPattern(snapshot);
    }

    // Broadcast AI notes — keep instrument:"ai" for UI lane, soundAs for audio
    if (aiResponse?.notes) {
      const soundAs = aiResponse.instrument || "synth";
      const msPerBeat = 60000 / this.state.bpm;
      for (const note of aiResponse.notes) {
        setTimeout(() => {
          this.room.broadcast(
            JSON.stringify({
              type: "note_on",
              instrument: "ai",
              soundAs,
              note: note.note,
              velocity: note.velocity || 75,
              timestamp: Date.now(),
              playerId: "ai",
            })
          );
        }, (note.startBeat || 0) * msPerBeat);
      }
    }
  }

  generateSmartPattern(snapshot: ReturnType<typeof this.getPlayerSnapshot>) {
    const notes = this.state.notes;
    if (notes.length === 0) return { instrument: "synth", notes: [] };

    // Pick instrument: fill the gap
    const instrument = snapshot.missing.length > 0 ? snapshot.missing[0] : "synth";

    // Match energy: more notes when players are active, sparse when quiet
    const noteCount = snapshot.energy === "high" ? 8 : snapshot.energy === "medium" ? 4 : 2;

    // Match velocity to players
    const baseVelocity = snapshot.avgVelocity || 65;
    const velocityRange = 15;

    // If someone is soloing, play very sparse and quiet
    const soloMode = snapshot.isSolo;

    const pattern = [];
    const count = soloMode ? 1 : noteCount;
    for (let i = 0; i < count; i++) {
      const noteIdx = Math.floor(Math.random() * Math.min(notes.length, 5));
      const beat = soloMode
        ? 8 // one note halfway through for support
        : Math.floor((i / count) * 16) + Math.floor(Math.random() * 2);
      pattern.push({
        note: notes[noteIdx],
        startBeat: beat,
        duration: 0.5 + Math.random() * 1,
        velocity: soloMode
          ? Math.max(40, baseVelocity - 25)
          : Math.max(40, Math.min(110, baseVelocity - velocityRange + Math.floor(Math.random() * velocityRange * 2))),
      });
    }
    return { instrument, notes: pattern };
  }
}

JamRoom satisfies Party.Worker;
