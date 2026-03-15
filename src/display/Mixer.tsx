import { useEffect, useRef, useMemo } from "react";
import { GENRES } from "../audio/genres";
import type { GenreConfig } from "../audio/genres";
import type { Genre, InstrumentType } from "../types";

interface MixerProps {
  genre: GenreConfig;
  players: Record<string, { instrument: InstrumentType; name: string }>;
  recentNotes: Array<{
    instrument: string;
    note: number | string;
    time: number;
    playerId: string;
  }>;
  onGenreSelect: (genre: Genre) => void;
  onScoreRequest: () => void;
  audienceState?: { clapBurst: number; totalAudience: number; energyLevel: number } | null;
  genreLocked?: boolean;
}

const INSTRUMENT_COLORS: Record<string, string> = {
  drums: "#F09595",
  bass: "#FAC775",
  synth: "#B5D4F4",
  guitar: "#C0DD97",
  ai: "#D4A5FF",
};

const INSTRUMENT_ICONS: Record<string, string> = {
  drums: "🥁",
  bass: "🎸",
  synth: "🎹",
  guitar: "🎵",
  ai: "🤖",
};

const CLAP_EMOJIS = ["👏", "🔥", "✨", "💥", "⚡"];

// Piano roll constants
const VISIBLE_WINDOW_MS = 16000; // 16 seconds visible
const NOTE_WIDTH = 12;
const NOTE_HEIGHT = 8;

// Fixed Y positions for drum sub-lanes (fraction of lane height)
const DRUM_Y_MAP: Record<string, number> = {
  kick: 0.8,
  snare: 0.55,
  hihat: 0.3,
  clap: 0.15,
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  emoji: string;
}

export function Mixer({
  genre,
  players,
  recentNotes,
  onGenreSelect,
  onScoreRequest,
  audienceState,
  genreLocked,
}: MixerProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const particleAnimRef = useRef<number>(0);
  const notesRef = useRef(recentNotes);
  const particlesRef = useRef<Particle[]>([]);
  const genreRef = useRef(genre);
  notesRef.current = recentNotes;
  genreRef.current = genre;

  // Spawn particles on audience clap bursts
  useEffect(() => {
    if (!audienceState || audienceState.clapBurst <= 0) return;
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    const count = Math.min(audienceState.clapBurst * 3, 30);
    for (let i = 0; i < count && particlesRef.current.length < 60; i++) {
      particlesRef.current.push({
        x: Math.random() * w,
        y: h * 0.3 + Math.random() * h * 0.4,
        vx: (Math.random() - 0.5) * 5,
        vy: -2 - Math.random() * 4,
        life: 1,
        maxLife: 0.8 + Math.random() * 0.6,
        size: 18 + Math.random() * 14,
        emoji: CLAP_EMOJIS[Math.floor(Math.random() * CLAP_EMOJIS.length)],
      });
    }
  }, [audienceState]);

  // Particle animation loop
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
      const dt = 0.016;
      ctx.clearRect(0, 0, w, h);

      particlesRef.current = particlesRef.current.filter((p) => p.life > 0);
      particlesRef.current.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15;
        p.life -= dt / p.maxLife;
        ctx.globalAlpha = Math.max(0, p.life);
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

  // Build lane data: one lane per unique instrument type across players + AI
  const laneArray = useMemo(() => {
    const lanes = new Map<string, { instrument: string; playerName: string; color: string }>();

    // Add player lanes
    Object.entries(players).forEach(([id, player]) => {
      if (!lanes.has(player.instrument)) {
        lanes.set(player.instrument, {
          instrument: player.instrument,
          playerName: player.name,
          color: INSTRUMENT_COLORS[player.instrument] || "#888",
        });
      }
    });

    // Always show AI lane
    if (!lanes.has("ai")) {
      lanes.set("ai", {
        instrument: "ai",
        playerName: "DJ Neural",
        color: INSTRUMENT_COLORS.ai,
      });
    }

    return Array.from(lanes.values());
  }, [players]);

  // Detect AI activity: count recent AI notes and check if active
  const aiActivity = useMemo(() => {
    const now = Date.now();
    const recentAiNotes = recentNotes.filter(
      (n) => n.playerId === "ai" && now - n.time < 8000
    );
    const isActive = recentAiNotes.length > 0;
    const density = recentAiNotes.length;
    const status = !isActive ? "listening" : density > 6 ? "locked in" : density > 3 ? "jamming" : "vibing";
    return { isActive, status, density };
  }, [recentNotes]);

  // Canvas animation for persistent piano roll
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
      const leftEdge = now - VISIBLE_WINDOW_MS;

      ctx.clearRect(0, 0, w, h);

      const laneHeight = h / Math.max(laneArray.length, 1);
      const currentGenre = genreRef.current;
      const scaleNotes = currentGenre.scaleNotes;
      const minNote = scaleNotes[0];
      const maxNote = scaleNotes[scaleNotes.length - 1];
      const noteRange = maxNote - minNote || 1;

      // Beat-aligned vertical gridlines
      const beatMs = 60000 / currentGenre.bpm;
      const firstBeat = Math.ceil(leftEdge / beatMs) * beatMs;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
      ctx.lineWidth = 1;
      for (let t = firstBeat; t <= now; t += beatMs) {
        const x = w - ((now - t) / VISIBLE_WINDOW_MS) * w;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      // Bar lines (every 4 beats) — slightly brighter
      const barMs = beatMs * 4;
      const firstBar = Math.ceil(leftEdge / barMs) * barMs;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
      for (let t = firstBar; t <= now; t += barMs) {
        const x = w - ((now - t) / VISIBLE_WINDOW_MS) * w;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }

      laneArray.forEach((lane, i) => {
        const y = i * laneHeight;

        // Lane background
        ctx.fillStyle = lane.color + "15";
        ctx.fillRect(0, y, w, laneHeight);

        // Lane divider
        ctx.strokeStyle = lane.color + "30";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + laneHeight);
        ctx.lineTo(w, y + laneHeight);
        ctx.stroke();

        // Draw notes for this instrument (only within visible window)
        const instrumentNotes = notesRef.current.filter(
          (n) => n.instrument === lane.instrument && n.time >= leftEdge
        );

        const isDrums = lane.instrument === "drums";

        instrumentNotes.forEach((note) => {
          const x = w - ((now - note.time) / VISIBLE_WINDOW_MS) * w;

          let noteY: number;
          if (isDrums) {
            // Fixed sub-lane positions for each drum type
            const drumFrac = DRUM_Y_MAP[String(note.note)] ?? 0.5;
            noteY = y + drumFrac * laneHeight;
          } else {
            // Pitch-based Y mapping for melodic instruments
            const midi = Number(note.note);
            if (isNaN(midi)) {
              noteY = y + laneHeight * 0.5;
            } else {
              const frac = (midi - minNote) / noteRange;
              const clamped = Math.max(0, Math.min(1, frac));
              // Invert: higher pitch = higher on screen (lower Y)
              noteY = y + laneHeight * 0.9 - clamped * laneHeight * 0.8;
            }
          }

          // Recent notes glow brighter
          const age = now - note.time;
          const isRecent = age < 300;

          ctx.fillStyle = lane.color;
          ctx.globalAlpha = isRecent ? 1.0 : 0.85;
          ctx.beginPath();
          ctx.roundRect(
            x - NOTE_WIDTH / 2,
            noteY - NOTE_HEIGHT / 2,
            NOTE_WIDTH,
            NOTE_HEIGHT,
            3
          );
          ctx.fill();

          // Glow effect on very recent notes
          if (isRecent) {
            ctx.shadowColor = lane.color;
            ctx.shadowBlur = 8;
            ctx.fill();
            ctx.shadowBlur = 0;
          }

          ctx.globalAlpha = 1;
        });
      });

      // "Now" playhead line at right edge
      ctx.strokeStyle = "rgba(255, 255, 255, 0.4)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(w - 2, 0);
      ctx.lineTo(w - 2, h);
      ctx.stroke();

      animRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, [laneArray]);

  return (
    <div className="mixer-screen">
      {/* Top bar */}
      <div className="mixer-header">
        <h1 className="mixer-logo">BAND</h1>
        <div className="mixer-info">
          <span className="genre-badge" style={{ background: genre.color }}>
            {genre.name}
          </span>
          <span className="bpm-badge">{genre.bpm} BPM</span>
          <span className="key-badge">
            {genre.key} {genre.scale}
          </span>
        </div>
        <button className="score-btn" onClick={onScoreRequest}>
          🎯 Score Us
        </button>
        {audienceState && audienceState.totalAudience > 0 && (
          <span className="audience-count-badge">
            👁 {audienceState.totalAudience} watching
          </span>
        )}
      </div>

      {/* Track lanes */}
      <div className="mixer-lanes">
        <div className="lane-labels">
          {laneArray.map((lane) => (
            <div
              key={lane.instrument}
              className={`lane-label ${lane.instrument === "ai" ? "ai-lane" : ""} ${lane.instrument === "ai" && aiActivity.isActive ? "ai-active" : ""}`}
              style={{ borderLeftColor: lane.color }}
            >
              <span className="lane-icon">
                {INSTRUMENT_ICONS[lane.instrument] || "🎵"}
              </span>
              <span className="lane-name">{lane.playerName}</span>
              {lane.instrument === "ai" && (
                <span className={`ai-status ${aiActivity.isActive ? "active" : "idle"}`}>
                  {aiActivity.status}
                </span>
              )}
            </div>
          ))}
        </div>
        <canvas ref={canvasRef} className="mixer-canvas" />
        <canvas ref={particleCanvasRef} className="particle-canvas" />
      </div>

      {/* Genre switcher (bottom) */}
      <div className="mixer-footer">
        {Object.values(GENRES).map((g) => (
          <button
            key={g.genre}
            className={`genre-mini-btn ${g.genre === genre.genre ? "active" : ""} ${genreLocked ? "locked" : ""}`}
            style={{
              backgroundColor: g.genre === genre.genre ? g.color : "transparent",
              borderColor: g.color,
            }}
            disabled={genreLocked}
            onClick={() => onGenreSelect(g.genre)}
          >
            {g.name}
          </button>
        ))}
      </div>
    </div>
  );
}
