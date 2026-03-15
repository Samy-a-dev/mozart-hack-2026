import { useEffect, useRef, useState, useCallback } from "react";
import type { GenreConfig } from "../audio/genres";
import type { SessionRecording } from "../recording/SessionRecorder";
import type { InstrumentType } from "../types";
import type { PlaybackState } from "../recording/PlaybackEngine";
import {
  initPlayback,
  play,
  pause,
  togglePlayPause,
  seekTo,
  rewind,
  fastForward,
  toggleLoop,
  setLoop,
  clearLoop,
  toggleMute,
  toggleSolo,
  disposePlayback,
} from "../recording/PlaybackEngine";
import { downloadMidi } from "../recording/exportMidi";
import { downloadJson } from "../recording/exportJson";
import { downloadWav } from "../recording/exportWav";
import { buildAbletonCommands } from "../recording/exportAbleton";

interface PlaybackViewProps {
  recording: SessionRecording;
  genre: GenreConfig;
  players: Record<string, { instrument: InstrumentType; name: string }>;
  onJamAgain: () => void;
  onScoreSection?: (startBeat: number, endBeat: number) => void;
  onRemixRequest?: () => void;
  remixData?: { status: string } | null;
  send?: (event: any) => void;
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

function formatBeatTime(beats: number, bpm: number): string {
  const totalSeconds = (beats / bpm) * 60;
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function PlaybackView({
  recording,
  genre,
  players,
  onJamAgain,
  onScoreSection,
  onRemixRequest,
  remixData,
  send,
}: PlaybackViewProps) {
  const [pbState, setPbState] = useState<PlaybackState>({
    isPlaying: false,
    currentBeat: 0,
    loopStart: null,
    loopEnd: null,
    loopEnabled: false,
    mutedTracks: new Set(),
    soloedTracks: new Set(),
  });
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number>(0);
  const scrubRef = useRef<HTMLDivElement>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [abletonStatus, setAbletonStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [loopDragStart, setLoopDragStart] = useState<number | null>(null);

  // Get unique instruments from recording
  const instruments = Array.from(
    new Set(recording.events.map((e) => e.instrument))
  );

  // Initialize playback engine
  useEffect(() => {
    initPlayback(recording, (newState) => {
      setPbState(newState);
    });
    return () => disposePlayback();
  }, [recording]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      switch (e.key) {
        case " ":
          e.preventDefault();
          togglePlayPause();
          break;
        case "Home":
          rewind();
          break;
        case "End":
          fastForward();
          break;
        case "l":
        case "L":
          toggleLoop();
          break;
      }
    };
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, []);

  // Canvas animation for note lanes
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
      const laneHeight = h / Math.max(instruments.length, 1);
      const beatsPerPixel = recording.durationBeats / w;
      const currentBeat = pbState.currentBeat;

      ctx.clearRect(0, 0, w, h);

      instruments.forEach((instrument, i) => {
        const y = i * laneHeight;
        const color = INSTRUMENT_COLORS[instrument] || "#888";
        const isMuted = pbState.mutedTracks.has(instrument as InstrumentType);
        const isSoloed = pbState.soloedTracks.has(instrument as InstrumentType);

        // Lane background
        const bgAlpha = isMuted ? "08" : "15";
        ctx.fillStyle = color + bgAlpha;
        ctx.fillRect(0, y, w, laneHeight);

        // Lane divider
        ctx.strokeStyle = color + "30";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + laneHeight);
        ctx.lineTo(w, y + laneHeight);
        ctx.stroke();

        // Draw notes for this instrument
        const instrumentEvents = recording.events.filter(
          (e) => e.instrument === instrument && e.type === "note_on"
        );

        instrumentEvents.forEach((event) => {
          const x = (event.beatPosition / recording.durationBeats) * w;
          const noteY = y + laneHeight * 0.2;
          const noteHeight = laneHeight * 0.6;
          const noteWidth = Math.max(3, 6 / beatsPerPixel);

          // Highlight if near playhead
          const isPast = event.beatPosition <= currentBeat;
          const alpha = isMuted ? "30" : isPast ? "CC" : "80";

          ctx.fillStyle = color + alpha;
          ctx.beginPath();
          ctx.roundRect(x, noteY, noteWidth, noteHeight, 2);
          ctx.fill();
        });

        // Solo indicator
        if (isSoloed) {
          ctx.strokeStyle = color;
          ctx.lineWidth = 2;
          ctx.strokeRect(0, y, w, laneHeight);
        }
      });

      // Loop region highlight
      if (pbState.loopStart !== null && pbState.loopEnd !== null) {
        const loopX1 = (pbState.loopStart / recording.durationBeats) * w;
        const loopX2 = (pbState.loopEnd / recording.durationBeats) * w;
        ctx.fillStyle = "rgba(74, 144, 217, 0.12)";
        ctx.fillRect(loopX1, 0, loopX2 - loopX1, h);
        ctx.strokeStyle = "rgba(74, 144, 217, 0.5)";
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.strokeRect(loopX1, 0, loopX2 - loopX1, h);
        ctx.setLineDash([]);
      }

      // Playhead
      const playheadX = (currentBeat / recording.durationBeats) * w;
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(playheadX, 0);
      ctx.lineTo(playheadX, h);
      ctx.stroke();

      animRef.current = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animRef.current);
  }, [instruments, recording, pbState]);

  // Scrub bar click handler
  const handleScrubClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!scrubRef.current) return;
    const rect = scrubRef.current.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    const beat = pct * recording.durationBeats;
    seekTo(beat);
  };

  // Loop drag handlers
  const handleScrubMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!scrubRef.current) return;
    const rect = scrubRef.current.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    setLoopDragStart(pct * recording.durationBeats);
  };

  const handleScrubMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    if (loopDragStart === null || !scrubRef.current) return;
    const rect = scrubRef.current.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    const endBeat = pct * recording.durationBeats;

    if (Math.abs(endBeat - loopDragStart) > 1) {
      const start = Math.min(loopDragStart, endBeat);
      const end = Math.max(loopDragStart, endBeat);
      setLoop(start, end);
    } else {
      seekTo(endBeat);
    }
    setLoopDragStart(null);
  };

  // P5: Send to Ableton via AbletonMCP
  const handleSendToAbleton = () => {
    if (!send) return;
    setAbletonStatus("sending");
    try {
      const commands = buildAbletonCommands(recording);
      send({
        type: "ableton_export",
        commands,
        recording: {
          genre: recording.genre,
          bpm: recording.bpm,
          key: recording.key,
          scale: recording.scale,
        },
      });
      setAbletonStatus("sent");
      setTimeout(() => setAbletonStatus("idle"), 3000);
    } catch {
      setAbletonStatus("error");
      setTimeout(() => setAbletonStatus("idle"), 3000);
    }
  };

  const handleExportWav = async () => {
    setIsExporting(true);
    try {
      await downloadWav(recording);
    } catch (e) {
      console.error("WAV export failed:", e);
    }
    setIsExporting(false);
  };

  const progressPct =
    recording.durationBeats > 0
      ? (pbState.currentBeat / recording.durationBeats) * 100
      : 0;

  return (
    <div className="playback-screen">
      {/* Header */}
      <div className="playback-header">
        <h1 className="mixer-logo">BAND</h1>
        <div className="mixer-info">
          <span className="genre-badge" style={{ background: genre.color }}>
            {genre.name}
          </span>
          <span className="bpm-badge">{recording.bpm} BPM</span>
          <span className="key-badge">
            {recording.key} {recording.scale}
          </span>
          <span className="bpm-badge">
            {formatBeatTime(recording.durationBeats, recording.bpm)}
          </span>
        </div>
        <div className="playback-actions">
          <button className="export-btn" onClick={() => downloadMidi(recording)}>
            MIDI
          </button>
          <button
            className="export-btn"
            onClick={handleExportWav}
            disabled={isExporting}
          >
            {isExporting ? "..." : "WAV"}
          </button>
          <button className="export-btn" onClick={() => downloadJson(recording)}>
            JSON
          </button>
          {send && (
            <button
              className={`export-btn ableton-btn ${abletonStatus === "sent" ? "ableton-sent" : abletonStatus === "error" ? "ableton-error" : ""}`}
              onClick={handleSendToAbleton}
              disabled={abletonStatus === "sending"}
            >
              {abletonStatus === "sending" ? "..." : abletonStatus === "sent" ? "Sent!" : abletonStatus === "error" ? "Error" : "Ableton"}
            </button>
          )}
        </div>
      </div>

      {/* Track lanes with mute/solo */}
      <div className="playback-lanes">
        <div className="lane-labels">
          {instruments.map((instrument) => (
            <div
              key={instrument}
              className={`lane-label ${instrument === "ai" ? "ai-lane" : ""}`}
              style={{ borderLeftColor: INSTRUMENT_COLORS[instrument] || "#888" }}
            >
              <div className="lane-controls">
                <button
                  className={`mute-btn ${pbState.mutedTracks.has(instrument as InstrumentType) ? "active" : ""}`}
                  onClick={() => toggleMute(instrument as InstrumentType)}
                >
                  M
                </button>
                <button
                  className={`solo-btn ${pbState.soloedTracks.has(instrument as InstrumentType) ? "active" : ""}`}
                  onClick={() => toggleSolo(instrument as InstrumentType)}
                >
                  S
                </button>
              </div>
              <span className="lane-icon">
                {INSTRUMENT_ICONS[instrument] || "🎵"}
              </span>
              <span className="lane-name">{instrument}</span>
            </div>
          ))}
        </div>
        <canvas ref={canvasRef} className="mixer-canvas" />
      </div>

      {/* Transport controls */}
      <div className="playback-transport">
        <div className="transport-controls">
          <button className="transport-btn" onClick={rewind}>
            ⏮
          </button>
          <button
            className={`transport-btn play-btn ${pbState.isPlaying ? "playing" : ""}`}
            onClick={togglePlayPause}
          >
            {pbState.isPlaying ? "⏸" : "▶"}
          </button>
          <button className="transport-btn" onClick={fastForward}>
            ⏭
          </button>
          <button
            className={`transport-btn loop-btn ${pbState.loopEnabled ? "active" : ""}`}
            onClick={() => {
              if (pbState.loopEnabled) clearLoop();
              else if (pbState.loopStart === null)
                setLoop(0, recording.durationBeats);
              else toggleLoop();
            }}
          >
            🔁
          </button>
        </div>

        {/* Scrub bar */}
        <div
          ref={scrubRef}
          className="scrub-bar"
          onClick={handleScrubClick}
          onMouseDown={handleScrubMouseDown}
          onMouseUp={handleScrubMouseUp}
        >
          {/* Loop region */}
          {pbState.loopStart !== null && pbState.loopEnd !== null && (
            <div
              className="scrub-loop-region"
              style={{
                left: `${(pbState.loopStart / recording.durationBeats) * 100}%`,
                width: `${((pbState.loopEnd - pbState.loopStart) / recording.durationBeats) * 100}%`,
              }}
            />
          )}
          <div className="scrub-progress" style={{ width: `${progressPct}%` }} />
          <div className="scrub-playhead" style={{ left: `${progressPct}%` }} />
        </div>

        <div className="transport-time">
          {formatBeatTime(pbState.currentBeat, recording.bpm)} /{" "}
          {formatBeatTime(recording.durationBeats, recording.bpm)}
        </div>
      </div>

      {/* Bottom actions */}
      <div className="playback-footer">
        {pbState.loopEnabled && onScoreSection && (
          <button
            className="score-btn"
            onClick={() =>
              onScoreSection(pbState.loopStart || 0, pbState.loopEnd || recording.durationBeats)
            }
          >
            🎯 Score This Section
          </button>
        )}
        {onRemixRequest && (
          <button
            className="remix-this-btn"
            onClick={onRemixRequest}
            disabled={remixData?.status === "generating"}
          >
            {remixData?.status === "generating" ? "🎶 Generating..." : "🎛️ Remix This"}
          </button>
        )}
        <button className="jam-again-btn" onClick={onJamAgain}>
          🎵 Jam Again
        </button>
      </div>
    </div>
  );
}
