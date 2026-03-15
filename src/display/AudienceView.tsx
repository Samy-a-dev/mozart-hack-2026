import { useEffect, useRef, useState, useCallback } from "react";
import type { GenreConfig } from "../audio/genres";
import type { InstrumentType } from "../types";

interface AudienceViewProps {
  genre: GenreConfig;
  players: Record<string, { instrument: InstrumentType; name: string }>;
  recentNotes: Array<{
    instrument: string;
    note: number | string;
    time: number;
    playerId: string;
  }>;
  send: (event: any) => void;
  connected: boolean;
  audienceState: { clapBurst: number; totalAudience: number; energyLevel: number } | null;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  emoji: string;
}

const INSTRUMENT_COLORS: Record<string, string> = {
  drums: "#F09595",
  bass: "#FAC775",
  synth: "#B5D4F4",
  guitar: "#C0DD97",
  ai: "#D4A5FF",
};

const CLAP_EMOJIS = ["👏", "🔥", "✨", "💥", "⚡"];

export function AudienceView({
  genre,
  players,
  recentNotes,
  send,
  connected,
  audienceState,
}: AudienceViewProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const particleAnimRef = useRef<number>(0);
  const notesRef = useRef(recentNotes);
  const particlesRef = useRef<Particle[]>([]);
  const lastClapRef = useRef(0);
  const tapTimesRef = useRef<number[]>([]);

  notesRef.current = recentNotes;

  const energyLevel = audienceState?.energyLevel ?? 30;
  const totalAudience = audienceState?.totalAudience ?? 1;

  // Spawn particles
  const spawnParticles = useCallback((count: number, originX?: number, originY?: number) => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const cx = originX ?? w / 2;
    const cy = originY ?? h * 0.8;

    for (let i = 0; i < Math.min(count, 50 - particlesRef.current.length); i++) {
      particlesRef.current.push({
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 6,
        vy: -2 - Math.random() * 5,
        life: 1,
        maxLife: 0.8 + Math.random() * 0.7,
        color: genre.color,
        size: 16 + Math.random() * 12,
        emoji: CLAP_EMOJIS[Math.floor(Math.random() * CLAP_EMOJIS.length)],
      });
    }
  }, [genre.color]);

  // React to audience_state clap bursts from other audience members
  useEffect(() => {
    if (audienceState && audienceState.clapBurst > 0) {
      const canvas = particleCanvasRef.current;
      if (!canvas) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      // Spawn from random positions across the screen
      for (let i = 0; i < Math.min(audienceState.clapBurst, 8); i++) {
        spawnParticles(2, Math.random() * w, h * 0.3 + Math.random() * h * 0.4);
      }
    }
  }, [audienceState, spawnParticles]);

  // Clap handler with intensity detection
  const handleClap = useCallback(() => {
    const now = Date.now();
    if (now - lastClapRef.current < 150) return; // rate limit
    lastClapRef.current = now;

    // Track tap speed for intensity
    tapTimesRef.current.push(now);
    tapTimesRef.current = tapTimesRef.current.filter((t) => now - t < 1000);
    const intensity = tapTimesRef.current.length >= 5 ? 3 : tapTimesRef.current.length >= 3 ? 2 : 1;

    send({ type: "audience_clap", intensity });
    spawnParticles(5 + intensity * 5);
  }, [send, spawnParticles]);

  // Build lane data
  const laneArray = (() => {
    const lanes = new Map<string, { instrument: string; playerName: string; color: string }>();
    Object.entries(players).forEach(([, player]) => {
      if (!lanes.has(player.instrument)) {
        lanes.set(player.instrument, {
          instrument: player.instrument,
          playerName: player.name,
          color: INSTRUMENT_COLORS[player.instrument] || "#888",
        });
      }
    });
    if (!lanes.has("ai")) {
      lanes.set("ai", { instrument: "ai", playerName: "DJ Neural", color: INSTRUMENT_COLORS.ai });
    }
    return Array.from(lanes.values());
  })();

  // Note visualization canvas (reused from Mixer)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      canvas.width = canvas.clientWidth * 2;
      canvas.height = canvas.clientHeight * 2;
      ctx.scale(2, 2);

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const now = Date.now();
      const windowMs = 4000;

      ctx.clearRect(0, 0, w, h);
      const laneHeight = h / Math.max(laneArray.length, 1);

      laneArray.forEach((lane, i) => {
        const y = i * laneHeight;
        ctx.fillStyle = lane.color + "15";
        ctx.fillRect(0, y, w, laneHeight);
        ctx.strokeStyle = lane.color + "30";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + laneHeight);
        ctx.lineTo(w, y + laneHeight);
        ctx.stroke();

        const instrumentNotes = notesRef.current.filter(
          (n) => n.instrument === lane.instrument && now - n.time < windowMs
        );

        instrumentNotes.forEach((note) => {
          const age = now - note.time;
          const x = w - (age / windowMs) * w;
          const noteY = y + laneHeight * 0.2 + Math.random() * laneHeight * 0.6;
          const size = 8 + Math.random() * 8;
          const alpha = 1 - age / windowMs;

          ctx.fillStyle = lane.color + Math.round(alpha * 255).toString(16).padStart(2, "0");
          ctx.beginPath();
          ctx.roundRect(x - size / 2, noteY - size / 4, size, size / 2, 3);
          ctx.fill();
        });
      });

      animRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, [laneArray]);

  // Particle animation canvas
  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const drawParticles = () => {
      canvas.width = canvas.clientWidth * 2;
      canvas.height = canvas.clientHeight * 2;
      ctx.scale(2, 2);

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const dt = 0.016; // ~60fps

      ctx.clearRect(0, 0, w, h);

      particlesRef.current = particlesRef.current.filter((p) => p.life > 0);

      particlesRef.current.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15; // gravity
        p.life -= dt / p.maxLife;

        const alpha = Math.max(0, p.life);
        ctx.globalAlpha = alpha;
        ctx.font = `${p.size}px serif`;
        ctx.textAlign = "center";
        ctx.fillText(p.emoji, p.x, p.y);
      });

      ctx.globalAlpha = 1;
      particleAnimRef.current = requestAnimationFrame(drawParticles);
    };

    drawParticles();
    return () => cancelAnimationFrame(particleAnimRef.current);
  }, []);

  return (
    <div className="audience-screen">
      <div className="audience-header">
        <h1 className="mixer-logo">BAND</h1>
        <span className="audience-badge">LIVE</span>
        <div className="mixer-info">
          <span className="genre-badge" style={{ background: genre.color }}>
            {genre.name}
          </span>
          <span className="bpm-badge">{genre.bpm} BPM</span>
        </div>
        {!connected && <span className="audience-disconnected">Reconnecting...</span>}
      </div>

      <div className="audience-viz">
        <div className="lane-labels">
          {laneArray.map((lane) => (
            <div
              key={lane.instrument}
              className={`lane-label ${lane.instrument === "ai" ? "ai-lane" : ""}`}
              style={{ borderLeftColor: lane.color }}
            >
              <span className="lane-name">{lane.playerName}</span>
            </div>
          ))}
        </div>
        <canvas ref={canvasRef} className="mixer-canvas" />
        <canvas ref={particleCanvasRef} className="particle-canvas" />
      </div>

      <div className="audience-footer">
        <div className="energy-meter">
          <div
            className="energy-fill"
            style={{ width: `${energyLevel}%` }}
          />
        </div>
        <button
          className="clap-button"
          onPointerDown={handleClap}
          disabled={!connected}
        >
          👏
        </button>
        <span className="audience-count">{totalAudience} watching</span>
      </div>
    </div>
  );
}
