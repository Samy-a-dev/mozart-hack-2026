import type { SessionRecording } from "./SessionRecorder";

export function downloadJson(recording: SessionRecording): void {
  const data = JSON.stringify(recording, null, 2);
  const blob = new Blob([data], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `band-session-${recording.genre}-${Date.now()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
