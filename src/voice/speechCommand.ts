import type { Genre } from "../types";
import { GENRES } from "../audio/genres";

type VoiceCommandHandler = {
  onGenreStart: (genre: Genre) => void;
  onGenreSwitch: (genre: Genre) => void;
  onSpeedChange: (delta: number) => void;
  onScoreRequest: () => void;
  onAIToggle: (enabled: boolean) => void;
  onStatusChange: (listening: boolean) => void;
};

let recognition: any = null;
let isListening = false;

export function startListening(handlers: VoiceCommandHandler): void {
  const SpeechRecognition =
    (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

  if (!SpeechRecognition) {
    console.warn("Speech recognition not supported in this browser");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.lang = "en-US";

  recognition.onresult = (event: any) => {
    const last = event.results[event.results.length - 1];
    if (!last.isFinal) return;

    const transcript = last[0].transcript.toLowerCase().trim();
    console.log("Voice command:", transcript);

    parseCommand(transcript, handlers);
  };

  recognition.onstart = () => {
    isListening = true;
    handlers.onStatusChange(true);
  };

  recognition.onend = () => {
    // Auto-restart if we're still supposed to be listening
    if (isListening) {
      try {
        recognition.start();
      } catch (e) {
        // Already started
      }
    }
    handlers.onStatusChange(false);
  };

  recognition.onerror = (event: any) => {
    // "no-speech" and "aborted" are normal — don't log as warnings
    if (event.error !== "no-speech" && event.error !== "aborted") {
      console.warn("Speech recognition error:", event.error);
    }
    if (event.error === "not-allowed" || event.error === "service-not-allowed") {
      isListening = false;
    }
  };

  try {
    recognition.start();
    isListening = true;
  } catch (e) {
    console.warn("Failed to start speech recognition:", e);
  }
}

export function stopListening(): void {
  isListening = false;
  if (recognition) {
    recognition.stop();
    recognition = null;
  }
}

function parseCommand(text: string, handlers: VoiceCommandHandler): void {
  // Genre detection
  const genreKeywords: Record<string, Genre> = {
    jazz: "jazz",
    funk: "funk",
    funky: "funk",
    "lo-fi": "lofi",
    lofi: "lofi",
    "lo fi": "lofi",
    "hip hop": "lofi",
    edm: "edm",
    house: "edm",
    electronic: "edm",
    afrobeats: "afrobeats",
    afro: "afrobeats",
  };

  // "Let's jam with [genre]" or "jam with [genre]"
  if (text.includes("jam") || text.includes("let's") || text.includes("play")) {
    for (const [keyword, genre] of Object.entries(genreKeywords)) {
      if (text.includes(keyword)) {
        handlers.onGenreStart(genre);
        return;
      }
    }
  }

  // "Switch to [genre]"
  if (text.includes("switch") || text.includes("change")) {
    for (const [keyword, genre] of Object.entries(genreKeywords)) {
      if (text.includes(keyword)) {
        handlers.onGenreSwitch(genre);
        return;
      }
    }
  }

  // Speed commands
  if (text.includes("speed") && text.includes("up")) {
    handlers.onSpeedChange(10);
    return;
  }
  if (text.includes("slow") && text.includes("down")) {
    handlers.onSpeedChange(-10);
    return;
  }
  if (text.includes("faster")) {
    handlers.onSpeedChange(10);
    return;
  }
  if (text.includes("slower")) {
    handlers.onSpeedChange(-10);
    return;
  }

  // Score commands
  if (text.includes("score") || text.includes("rate") || text.includes("judge")) {
    handlers.onScoreRequest();
    return;
  }

  // AI toggle
  if (text.includes("bring") && text.includes("ai")) {
    handlers.onAIToggle(true);
    return;
  }
  if (text.includes("drop") && text.includes("ai")) {
    handlers.onAIToggle(false);
    return;
  }

  // Direct genre name (fallback - just saying the genre)
  for (const [keyword, genre] of Object.entries(genreKeywords)) {
    if (text.includes(keyword)) {
      handlers.onGenreStart(genre);
      return;
    }
  }
}

export function getIsListening(): boolean {
  return isListening;
}
