import { useState, useCallback, useRef } from "react";

export interface LogEntry {
  id: number;
  timestamp: number;
  category: "WS" | "AUDIO" | "QR" | "PLAYER" | "OPENAI" | "ELEVENLABS" | "PARTYKIT" | "AI" | "MC" | "SFX" | "REMIX" | "SYSTEM" | "AUDIENCE";
  message: string;
  status: "info" | "success" | "error" | "loading";
}

let nextId = 0;

export function useSystemLog() {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const logsRef = useRef<LogEntry[]>([]);

  const addLog = useCallback(
    (
      category: LogEntry["category"],
      message: string,
      status: LogEntry["status"] = "info"
    ) => {
      const entry: LogEntry = {
        id: nextId++,
        timestamp: Date.now(),
        category,
        message,
        status,
      };
      logsRef.current = [...logsRef.current, entry];
      setLogs(logsRef.current);
    },
    []
  );

  // Update a loading entry to success/error by finding the last entry with matching category + partial message
  const updateLog = useCallback(
    (
      category: LogEntry["category"],
      match: string,
      message: string,
      status: LogEntry["status"]
    ) => {
      let idx = -1;
      for (let i = logsRef.current.length - 1; i >= 0; i--) {
        if (logsRef.current[i].category === category && logsRef.current[i].message.includes(match)) {
          idx = i;
          break;
        }
      }
      if (idx >= 0) {
        const updated = [...logsRef.current];
        updated[idx] = { ...updated[idx], message, status };
        logsRef.current = updated;
        setLogs(updated);
      } else {
        // Fallback: just add a new entry
        addLog(category, message, status);
      }
    },
    [addLog]
  );

  return { logs, addLog, updateLog };
}
