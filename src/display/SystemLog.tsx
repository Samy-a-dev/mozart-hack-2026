import { useEffect, useRef } from "react";
import type { LogEntry } from "../hooks/useSystemLog";

interface SystemLogProps {
  logs: LogEntry[];
}

const CATEGORY_COLORS: Record<string, string> = {
  WS: "#4CAF50",
  AUDIO: "#FAC775",
  QR: "#B5D4F4",
  PLAYER: "#C0DD97",
  OPENAI: "#74AA9C",
  ELEVENLABS: "#F09595",
  PARTYKIT: "#6C63FF",
  AI: "#D4A5FF",
  MC: "#E85D75",
  SFX: "#F5A623",
  REMIX: "#FF6B6B",
  SYSTEM: "#888",
  AUDIENCE: "#4A90D9",
};

const STATUS_ICONS: Record<string, string> = {
  info: "\u25B8",
  success: "\u2713",
  error: "\u2717",
  loading: "\u25CB",
};

function formatTime(ts: number): string {
  const d = new Date(ts);
  return d.toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function SystemLog({ logs }: SystemLogProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  return (
    <div className="system-log">
      <div className="system-log-header">
        <span className="system-log-dot system-log-dot-active" />
        <span className="system-log-title">SYSTEM LOG</span>
        <span className="system-log-count">{logs.length} events</span>
      </div>
      <div className="system-log-body" ref={scrollRef}>
        {logs.map((entry, i) => (
          <div
            key={entry.id}
            className={`log-entry log-entry-${entry.status}`}
            style={{ animationDelay: `${Math.min(i * 30, 300)}ms` }}
          >
            <span className="log-time">{formatTime(entry.timestamp)}</span>
            <span
              className="log-status-icon"
              style={{
                color:
                  entry.status === "success"
                    ? "#4CAF50"
                    : entry.status === "error"
                    ? "#F44336"
                    : entry.status === "loading"
                    ? "#FAC775"
                    : "#666",
              }}
            >
              {STATUS_ICONS[entry.status]}
            </span>
            <span
              className="log-category"
              style={{ color: CATEGORY_COLORS[entry.category] || "#888" }}
            >
              [{entry.category}]
            </span>
            <span className="log-message">{entry.message}</span>
          </div>
        ))}
        {logs.length === 0 && (
          <div className="log-entry log-entry-info">
            <span className="log-time">{formatTime(Date.now())}</span>
            <span className="log-status-icon" style={{ color: "#666" }}>
              {STATUS_ICONS.info}
            </span>
            <span className="log-category" style={{ color: "#888" }}>
              [SYSTEM]
            </span>
            <span className="log-message">Initializing BAND systems...</span>
          </div>
        )}
      </div>
    </div>
  );
}
