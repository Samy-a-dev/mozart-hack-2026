import { useState, useEffect } from "react";
import QRCode from "qrcode";
import type { Genre, InstrumentType } from "../types";
import type { GenreConfig } from "../audio/genres";
import { SystemLog } from "./SystemLog";
import type { LogEntry } from "../hooks/useSystemLog";

interface WaitingRoomProps {
  genre: Genre;
  genreConfig: GenreConfig;
  room: string;
  players: Record<string, { instrument: InstrumentType; name: string }>;
  connected: boolean;
  onStartJam: (instrument: InstrumentType | null) => void;
  logs: LogEntry[];
  addLog: (category: LogEntry["category"], message: string, status?: LogEntry["status"]) => void;
}

const INSTRUMENTS: { type: InstrumentType; icon: string; color: string }[] = [
  { type: "drums", icon: "\u{1F941}", color: "#F09595" },
  { type: "bass", icon: "\u{1F3B8}", color: "#FAC775" },
  { type: "synth", icon: "\u{1F3B9}", color: "#B5D4F4" },
  { type: "guitar", icon: "\u{1F3B5}", color: "#C0DD97" },
];

export function WaitingRoom({ genre, genreConfig, room, players, connected, onStartJam, logs, addLog }: WaitingRoomProps) {
  const [qrUrls, setQrUrls] = useState<Record<string, string>>({});
  const [selectedInstrument, setSelectedInstrument] = useState<InstrumentType | null>(null);
  const playerList = Object.entries(players);

  // Which instruments are already taken by other players
  const takenInstruments = new Set(Object.values(players).map((p) => p.instrument));

  useEffect(() => {
    const base = window.location.origin;
    const generate = async () => {
      addLog("QR", "Generating instrument QR codes...", "loading");
      const urls: Record<string, string> = {};
      for (const inst of INSTRUMENTS) {
        const url = `${base}?instrument=${inst.type}&room=${encodeURIComponent(room)}`;
        urls[inst.type] = await QRCode.toDataURL(url, {
          width: 200,
          margin: 2,
          color: { dark: "#ffffffff", light: "#00000000" },
        });
      }
      setQrUrls(urls);
      addLog("QR", `Generated 4 instrument QR codes for room ${room}`, "success");
    };
    generate();
  }, [room, addLog]);

  return (
    <div className="waiting-screen waiting-screen-split">
      <div className="waiting-content">
        <h1 className="band-logo waiting-logo">BAND</h1>

        <div className="waiting-genre-badge" style={{ background: genreConfig.color }}>
          {genreConfig.name} &middot; {genreConfig.bpm} BPM
        </div>

        <p className="waiting-instruction">Scan a QR code to join on your phone</p>

        <div className="qr-grid">
          {INSTRUMENTS.map((inst) => {
            const taken = takenInstruments.has(inst.type);
            return (
              <div
                key={inst.type}
                className={`qr-card ${taken ? "qr-card-taken" : ""}`}
                style={{ borderColor: inst.color }}
              >
                {qrUrls[inst.type] ? (
                  <img
                    src={qrUrls[inst.type]}
                    alt={`QR code for ${inst.type}`}
                    className="qr-image"
                  />
                ) : (
                  <div className="qr-placeholder">
                    <span className="spinner-small" />
                  </div>
                )}
                <div className="qr-label">
                  <span className="qr-icon">{inst.icon}</span>
                  <span className="qr-name" style={{ color: inst.color }}>
                    {inst.type.toUpperCase()}
                  </span>
                  {taken && <span className="qr-taken-badge">JOINED</span>}
                </div>
              </div>
            );
          })}
        </div>

        {playerList.length > 0 && (
          <div className="connected-players">
            <h3>Players Ready</h3>
            <div className="player-list">
              {playerList.map(([id, player]) => (
                <div
                  key={id}
                  className="player-chip"
                  style={{
                    backgroundColor:
                      INSTRUMENTS.find((i) => i.type === player.instrument)?.color || "#888",
                  }}
                >
                  {player.name} ({player.instrument})
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="host-instrument-picker">
          <h3>Pick your instrument</h3>
          <div className="host-instrument-options">
            {INSTRUMENTS.map((inst) => {
              const taken = takenInstruments.has(inst.type);
              const selected = selectedInstrument === inst.type;
              return (
                <button
                  key={inst.type}
                  className={`host-inst-btn ${selected ? "host-inst-selected" : ""}`}
                  style={{
                    borderColor: inst.color,
                    background: selected ? inst.color : "transparent",
                    color: selected ? "#222" : inst.color,
                  }}
                  disabled={taken}
                  onClick={() => setSelectedInstrument(selected ? null : inst.type)}
                >
                  <span>{inst.icon}</span>
                  <span>{inst.type.charAt(0).toUpperCase() + inst.type.slice(1)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <button className="start-jam-btn" onClick={() => onStartJam(selectedInstrument)}>
          {selectedInstrument
            ? `Start Jam as ${selectedInstrument.charAt(0).toUpperCase() + selectedInstrument.slice(1)}`
            : "Start Jam as Spectator"}
        </button>

        <div className="connection-dot">
          <span
            className="dot"
            style={{ backgroundColor: connected ? "#4CAF50" : "#F44336" }}
          />
          {connected ? `${playerList.length} player${playerList.length !== 1 ? "s" : ""} connected` : "Connecting..."}
        </div>
      </div>

      <div className="waiting-log-panel">
        <SystemLog logs={logs} />
      </div>
    </div>
  );
}
