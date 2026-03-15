import { GENRES } from "../audio/genres";
import type { Genre, InstrumentType } from "../types";

interface LobbyProps {
  onGenreSelect: (genre: Genre) => void;
  players: Record<string, { instrument: InstrumentType; name: string }>;
  connected: boolean;
}

const INSTRUMENT_COLORS: Record<string, string> = {
  drums: "#F09595",
  bass: "#FAC775",
  synth: "#B5D4F4",
  guitar: "#C0DD97",
  ai: "#D4A5FF",
};

export function Lobby({ onGenreSelect, players, connected }: LobbyProps) {
  const playerList = Object.entries(players);

  return (
    <div className="lobby-screen">
      <div className="lobby-content">
        <h1 className="band-logo lobby-logo">BAND</h1>
        <p className="lobby-subtitle">Speak. Scan. Pick. Jam.</p>

        <div className="mic-prompt">
          <div className="mic-icon pulsing">🎤</div>
          <p>Say a genre to start</p>
        </div>

        {/* Genre buttons (fallback) */}
        <div className="genre-buttons">
          {Object.values(GENRES).map((config) => (
            <button
              key={config.genre}
              className="genre-btn"
              style={{ backgroundColor: config.color }}
              onClick={() => onGenreSelect(config.genre)}
            >
              <span className="genre-name">{config.name}</span>
              <span className="genre-bpm">{config.bpm} BPM</span>
            </button>
          ))}
        </div>

        {/* Connected players */}
        {playerList.length > 0 && (
          <div className="connected-players">
            <h3>Players Ready</h3>
            <div className="player-list">
              {playerList.map(([id, player]) => (
                <div
                  key={id}
                  className="player-chip"
                  style={{ backgroundColor: INSTRUMENT_COLORS[player.instrument] || "#888" }}
                >
                  {player.name} ({player.instrument})
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="connection-dot">
          <span
            className="dot"
            style={{ backgroundColor: connected ? "#4CAF50" : "#F44336" }}
          />
          {connected ? "Connected" : "Connecting..."}
        </div>
      </div>
    </div>
  );
}
