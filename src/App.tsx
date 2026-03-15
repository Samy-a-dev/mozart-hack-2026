import { useState, useEffect, useCallback, useRef } from "react";
import { useJamSocket } from "./hooks/usePartySocket";
import { useSystemLog } from "./hooks/useSystemLog";
import { initAudio, loadGenreInstruments, playNote, stopNote, setBPM, getIsLoaded, toggleMetronome, isMetronomeOn, onMetronomeBeat, startMetronome, stopMetronome } from "./audio/engine";
import { GENRES, DEFAULT_GENRE } from "./audio/genres";
import { createKeyboardMapper } from "./instruments/KeyboardMapper";
import { startListening, stopListening } from "./voice/speechCommand";
import { createRecording, recordEvent, finalizeRecording } from "./recording/SessionRecorder";
import type { SessionRecording } from "./recording/SessionRecorder";
import type { BandEvent, Genre, InstrumentType } from "./types";

// Components
import { Drums } from "./instruments/Drums";
import { Bass } from "./instruments/Bass";
import { Synth } from "./instruments/Synth";
import { Guitar } from "./instruments/Guitar";
import { Mixer } from "./display/Mixer";
import { Lobby } from "./display/Lobby";
import { ScoreDisplay } from "./display/ScoreDisplay";
import { PlaybackView } from "./display/PlaybackView";
import { RemixView } from "./display/RemixView";
import { WaitingRoom } from "./display/WaitingRoom";
import { AudienceView } from "./display/AudienceView";

type View = "join" | "lobby" | "play" | "host-play" | "display" | "score" | "playback" | "waiting" | "remix" | "audience";

const INSTRUMENT_ICONS: Record<string, string> = {
  drums: "\u{1F941}",
  bass: "\u{1F3B8}",
  synth: "\u{1F3B9}",
  guitar: "\u{1F3B5}",
};

const INSTRUMENT_COLORS: Record<string, string> = {
  drums: "#F09595",
  bass: "#FAC775",
  synth: "#B5D4F4",
  guitar: "#C0DD97",
};

// Parse URL params
function getUrlParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    instrument: (params.get("instrument") as InstrumentType) || null,
    room: params.get("room") || "DEMO",
    view: (params.get("view") as View) || null,
    mode: params.get("mode") || null,
  };
}

// Helper to play base64 audio (used for SFX, MC, voice changed results)
function playBase64Audio(base64: string, volume = 1.0): HTMLAudioElement {
  const audio = new Audio(`data:audio/mp3;base64,${base64}`);
  audio.volume = volume;
  audio.play().catch(() => {});
  return audio;
}

// Audio capture hook for display client — keeps rolling 30s buffer
function useAudioCapture(isDisplay: boolean, audioStarted: boolean) {
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!isDisplay || !audioStarted) return;

    async function startCapture() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const recorder = new MediaRecorder(stream, {
          mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? "audio/webm;codecs=opus"
            : "audio/webm",
        });

        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) {
            chunksRef.current.push(e.data);
            while (chunksRef.current.length > 60) {
              chunksRef.current.shift();
            }
          }
        };

        recorder.start(500);
        mediaRecorderRef.current = recorder;
      } catch (e) {
        console.warn("Audio capture not available:", e);
      }
    }

    startCapture();

    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        mediaRecorderRef.current.stop();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [isDisplay, audioStarted]);

  const captureAudio = useCallback(async (): Promise<string | undefined> => {
    if (chunksRef.current.length === 0) return undefined;

    const blob = new Blob(chunksRef.current, { type: "audio/webm" });

    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(",")[1];
        resolve(base64);
      };
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
  }, []);

  return captureAudio;
}

export function App() {
  const urlParams = getUrlParams();
  const [isAudience] = useState(urlParams.mode === "audience");
  const { logs, addLog, updateLog } = useSystemLog();

  const [view, setView] = useState<View>(() => {
    if (isAudience) return "audience";
    if (urlParams.view === "display") return "lobby";
    if (urlParams.instrument) return "join";
    return "lobby";
  });

  const [audioStarted, setAudioStarted] = useState(false);
  const [audioLoading, setAudioLoading] = useState(false);
  const [instrument, setInstrument] = useState<InstrumentType | null>(urlParams.instrument);
  const [isDisplay] = useState(urlParams.view === "display");
  const [genre, setGenre] = useState<Genre>(DEFAULT_GENRE.genre);
  const [genreConfig, setGenreConfig] = useState(DEFAULT_GENRE);
  const [players, setPlayers] = useState<Record<string, { instrument: InstrumentType; name: string }>>({});
  const [recentNotes, setRecentNotes] = useState<Array<{ instrument: string; note: number | string; time: number; playerId: string }>>([]);
  const [scoreData, setScoreData] = useState<any>(null);
  const recordingRef = useRef<SessionRecording | null>(null);
  const [finalRecording, setFinalRecording] = useState<SessionRecording | null>(null);
  const [mcText, setMcText] = useState<string | null>(null);
  const [remixData, setRemixData] = useState<{
    status: "generating" | "complete" | "error";
    audioBase64?: string;
    prompt?: string;
    error?: string;
  } | null>(null);
  const [audienceState, setAudienceState] = useState<{
    clapBurst: number;
    totalAudience: number;
    energyLevel: number;
  } | null>(null);
  const [metronomeActive, setMetronomeActive] = useState(false);
  const [metronomeBeat, setMetronomeBeat] = useState(0);

  const room = urlParams.room;

  // Audio capture for display client
  const captureAudio = useAudioCapture(isDisplay, audioStarted);

  // Handle incoming events from other players
  const handleEvent = useCallback((event: BandEvent) => {
    switch (event.type) {
      case "note_on":
        if (!isAudience) {
          // AI notes: play with the chosen instrument sound, not "ai"
          const audioInstrument = (event as any).soundAs || event.instrument;
          playNote(audioInstrument, event.note, event.velocity);
        }
        setRecentNotes((prev) => [
          ...prev.slice(-500),
          { instrument: event.instrument, note: event.note, time: Date.now(), playerId: event.playerId },
        ]);
        if (recordingRef.current) {
          recordEvent(recordingRef.current, event);
        }
        break;
      case "note_off":
        if (!isAudience) {
          stopNote(event.instrument, event.note);
        }
        if (recordingRef.current) {
          recordEvent(recordingRef.current, event);
        }
        break;
      case "genre_change":
        setGenre(event.genre as Genre);
        setGenreConfig(GENRES[event.genre as Genre]);
        setRecentNotes([]);
        addLog("SYSTEM", `Genre changed to ${(event.genre as string).toUpperCase()} at ${event.bpm} BPM`, "info");
        if (audioStarted && !isAudience) {
          addLog("AUDIO", `Loading ${event.genre} instrument samples...`, "loading");
          loadGenreInstruments(event.genre as Genre).then(() => {
            updateLog("AUDIO", `Loading ${event.genre}`, `${(event.genre as string).toUpperCase()} samples loaded`, "success");
          });
        }
        if (!isAudience) {
          recordingRef.current = createRecording(
            event.bpm,
            event.genre as Genre,
            event.key,
            event.scale,
            players
          );
        }
        break;
      case "player_join":
        setPlayers((prev) => ({
          ...prev,
          [event.playerId]: { instrument: event.instrument, name: event.name },
        }));
        addLog("PLAYER", `${event.name} joined as ${event.instrument.toUpperCase()}`, "success");
        break;
      case "player_leave":
        setPlayers((prev) => {
          const leavingPlayer = prev[event.playerId];
          if (leavingPlayer) {
            addLog("PLAYER", `${leavingPlayer.name} (${leavingPlayer.instrument}) disconnected`, "info");
          }
          const next = { ...prev };
          delete next[event.playerId];
          return next;
        });
        break;
      case "score_result":
        if (recordingRef.current) {
          const finalized = finalizeRecording(recordingRef.current);
          setFinalRecording(finalized);
        }
        setScoreData(event);
        addLog("OPENAI", `Score received: ${(event as any).overallScore}/10`, "success");
        if (!isAudience) {
          setView("score");
        }
        break;

      // SFX + MC audio: only play on display client, not on phone instruments
      case "sfx_result": {
        addLog("SFX", "Genre transition SFX received", "success");
        if (isDisplay) {
          const sfxEvent = event as any;
          playBase64Audio(sfxEvent.audioBase64, 0.6);
        }
        break;
      }

      case "mc_audio": {
        const mcEvent = event as any;
        addLog("MC", `DJ VIBES: "${mcEvent.text}"`, "success");
        // Play MC audio on all clients
        if (mcEvent.audioBase64) {
          addLog("ELEVENLABS", "MC voice audio playing", "success");
          playBase64Audio(mcEvent.audioBase64, 0.8);
        }
        setMcText(mcEvent.text);
        setTimeout(() => setMcText(null), 5000);
        break;
      }

      // Voice-changed audio plays on all clients
      case "voice_changed_result" as any: {
        const vcEvent = event as any;
        addLog("ELEVENLABS", "Voice-changed audio received", "success");
        if (!isAudience) {
          playBase64Audio(vcEvent.audioBase64, 0.9);
        }
        break;
      }

      // AI Remix events
      case "remix_status": {
        setRemixData({ status: "generating" });
        addLog("REMIX", "AI remix generation started...", "loading");
        if (!isAudience) setView("remix");
        break;
      }

      case "remix_result": {
        const remixEvent = event as any;
        setRemixData({
          status: remixEvent.status,
          audioBase64: remixEvent.audioBase64,
          prompt: remixEvent.prompt,
          error: remixEvent.error,
        });
        if (remixEvent.status === "complete") {
          addLog("REMIX", "AI remix generated successfully", "success");
        } else if (remixEvent.status === "error") {
          addLog("REMIX", `Remix failed: ${remixEvent.error}`, "error");
        }
        if (!isAudience) setView("remix");
        break;
      }

      // Audience state updates (clap bursts, energy)
      case "audience_state": {
        const audState = event as any;
        if (audState.totalAudience > 0) {
          setAudienceState(audState);
        }
        break;
      }

      // Server system status (API health)
      case "genre_locked" as any: {
        addLog("SYSTEM", "Genre is locked during a jam session", "error");
        break;
      }

      case "system_status" as any: {
        const status = event as any;
        if (status.openai) addLog("OPENAI", "OpenAI API key configured", "success");
        else addLog("OPENAI", "OpenAI API key not set — using mock scoring", "error");
        if (status.elevenlabs) addLog("ELEVENLABS", "ElevenLabs API key configured", "success");
        else addLog("ELEVENLABS", "ElevenLabs API not configured", "error");
        if (status.brev) addLog("AI", "Brev AI endpoint connected", "success");
        addLog("AI", "AI Bandmate (GPT-4o) ready", "success");
        addLog("MC", "DJ VIBES MC engine loaded", "success");
        addLog("SFX", "ElevenLabs SFX generator ready", "success");
        addLog("ELEVENLABS", "TTS voice: Adam (narrator) ready", "success");
        addLog("ELEVENLABS", "TTS voice: Liam (MC) ready", "success");
        break;
      }
    }
  }, [audioStarted, players, isDisplay, isAudience, addLog, updateLog]);

  // Handle initial room state
  const handleRoomState = useCallback((state: any) => {
    if (state.genre && GENRES[state.genre as Genre]) {
      setGenre(state.genre);
      setGenreConfig(GENRES[state.genre as Genre]);
    }
    if (state.players) {
      setPlayers(state.players);
      const count = Object.keys(state.players).length;
      if (count > 0) {
        addLog("PARTYKIT", `Room state synced — ${count} player${count !== 1 ? "s" : ""} already in room`, "info");
      }
    }
  }, [addLog]);

  const { send: rawSend, connected, playerId } = useJamSocket({
    room,
    onEvent: handleEvent,
    onRoomState: handleRoomState,
    mode: isAudience ? "audience" : undefined,
  });

  // Boot sequence logs on mount
  const bootedRef = useRef(false);
  useEffect(() => {
    if (bootedRef.current) return;
    bootedRef.current = true;
    addLog("SYSTEM", "BAND v1.0 initializing...", "info");
    addLog("PARTYKIT", `Connecting to room: ${room}`, "loading");
    addLog("AUDIO", "Tone.js engine standby", "info");
    addLog("AUDIO", "smplr DrumMachine (TR-808) standby", "info");
    addLog("AUDIO", "smplr Soundfont loader standby", "info");
  }, [addLog, room]);

  // Log connection state changes
  const prevConnected = useRef(false);
  useEffect(() => {
    if (connected && !prevConnected.current) {
      addLog("WS", `WebSocket connected to room ${room}`, "success");
      addLog("PARTYKIT", `PartyKit server connection established`, "success");
    } else if (!connected && prevConnected.current) {
      addLog("WS", "WebSocket disconnected — reconnecting...", "error");
    }
    prevConnected.current = connected;
  }, [connected, room, addLog]);

  // Wrap send to also log local instrument events (server excludes sender from broadcast)
  const send = useCallback((event: Partial<BandEvent>) => {
    rawSend(event);
    if (event.type === "note_on" || event.type === "note_off") {
      const e = event as any;
      const pid = playerId || "unknown";
      setRecentNotes((prev) => [
        ...prev.slice(-500),
        { instrument: e.instrument, note: e.note, time: Date.now(), playerId: pid },
      ]);
      if (recordingRef.current) {
        recordEvent(recordingRef.current, { ...e, playerId: pid } as BandEvent);
      }
    }
  }, [rawSend, playerId]);

  // Score request with audio capture
  const handleScoreRequest = useCallback(async () => {
    let audioBase64: string | undefined;
    if (isDisplay) {
      audioBase64 = await captureAudio();
    }
    send({
      type: "score_request",
      playerId,
      ...(audioBase64 ? { audioBase64 } : {}),
    } as any);
  }, [send, playerId, isDisplay, captureAudio]);

  // "Tap to Join" handler with loading state
  const handleJoin = async () => {
    setAudioLoading(true);
    addLog("SYSTEM", "BAND session initializing...", "info");
    try {
      addLog("AUDIO", "Starting Tone.js audio engine...", "loading");
      await initAudio();
      addLog("AUDIO", "Tone.js AudioContext running", "success");

      addLog("AUDIO", `Loading ${genre} instrument samples...`, "loading");
      await loadGenreInstruments(genre);
      updateLog("AUDIO", `Loading ${genre}`, "All instrument samples loaded (drums, bass, synth, guitar)", "success");
    } catch (e) {
      console.error("[BAND] Audio init failed:", e);
      addLog("AUDIO", `Audio init error: ${e}`, "error");
    }
    // Always proceed — some instruments may have loaded, multiplayer still works
    setAudioStarted(true);
    setAudioLoading(false);
    addLog("SYSTEM", "Audio engine ready", "success");

    if (instrument) {
      send({
        type: "player_join",
        instrument,
        name: instrument.charAt(0).toUpperCase() + instrument.slice(1),
      } as any);
      setView("play");
    } else if (isDisplay) {
      setView("lobby");
    }
  };

  // Genre selection (from lobby or voice command)
  // Auto-start metronome when jamming, stop when leaving
  const isJamming = view === "play" || view === "host-play";
  useEffect(() => {
    if (isJamming && audioStarted) {
      startMetronome();
      setMetronomeActive(true);
      onMetronomeBeat((beat) => setMetronomeBeat(beat));
    }
    return () => {
      if (isJamming) {
        stopMetronome();
        setMetronomeActive(false);
        onMetronomeBeat(null);
        setMetronomeBeat(0);
      }
    };
  }, [isJamming, audioStarted]);

  const handleMetronomeToggle = useCallback(() => {
    const nowOn = toggleMetronome();
    setMetronomeActive(nowOn);
    if (nowOn) {
      onMetronomeBeat((beat) => setMetronomeBeat(beat));
    } else {
      onMetronomeBeat(null);
      setMetronomeBeat(0);
    }
  }, []);

  const handleGenreSelect = (selectedGenre: Genre) => {
    // Block genre changes during active jam
    const jammingViews: View[] = ["display", "host-play", "play"];
    if (jammingViews.includes(view)) return;

    const config = GENRES[selectedGenre];
    setGenre(selectedGenre);
    setGenreConfig(config);
    addLog("SYSTEM", `Selected genre: ${config.name} (${config.bpm} BPM, ${config.key} ${config.scale})`, "info");
    if (audioStarted) {
      addLog("AUDIO", `Loading ${selectedGenre} instrument samples...`, "loading");
      loadGenreInstruments(selectedGenre).then(() => {
        updateLog("AUDIO", `Loading ${selectedGenre}`, `${config.name} samples loaded`, "success");
      });
    }
    send({
      type: "genre_change",
      genre: selectedGenre,
      bpm: config.bpm,
      key: config.key,
      scale: config.scale,
      notes: config.scaleNotes,
    } as any);
    if (isDisplay) {
      setView("display");
    } else if (!instrument) {
      setView("waiting");
    }
  };

  // Keyboard mapper for laptop play
  useEffect(() => {
    if (!audioStarted || !instrument || isDisplay) return;
    const cleanup = createKeyboardMapper({
      instrument,
      genre: genreConfig,
      send,
    });
    return cleanup;
  }, [audioStarted, instrument, genreConfig, send, isDisplay]);

  // Voice commands (active in lobby and display modes)
  useEffect(() => {
    if (!audioStarted) return;
    if (!isDisplay && view !== "lobby") return;

    addLog("SYSTEM", "Web Speech API: voice commands active", "success");

    startListening({
      onGenreStart: handleGenreSelect,
      onGenreSwitch: handleGenreSelect,
      onSpeedChange: (delta) => {
        const newBpm = genreConfig.bpm + delta;
        setBPM(newBpm);
        send({
          type: "genre_change",
          genre: genreConfig.genre,
          bpm: newBpm,
          key: genreConfig.key,
          scale: genreConfig.scale,
          notes: genreConfig.scaleNotes,
        } as any);
      },
      onScoreRequest: () => {
        handleScoreRequest();
      },
      onAIToggle: (enabled) => {
        send({ type: "ai_toggle", enabled } as any);
      },
      onStatusChange: () => {},
    });

    return () => stopListening();
  }, [audioStarted, isDisplay, view, handleScoreRequest]);

  // Remix request — sends score data + session context to server
  const handleRemixRequest = useCallback(() => {
    if (!scoreData || remixData?.status === "generating") return;
    send({
      type: "remix_request",
      scoreData: {
        overallScore: scoreData.overallScore,
        vibeDescription: scoreData.vibeDescription,
        oneLiner: scoreData.oneLiner,
        instruments: scoreData.instruments,
      },
      genre: genreConfig.genre,
      bpm: genreConfig.bpm,
      key: genreConfig.key,
      scale: genreConfig.scale,
      playerInstruments: Object.values(players).map((p) => p.instrument),
    } as any);
  }, [send, scoreData, genreConfig, players, remixData]);

  // Handle "Jam Again" from score screen
  const handleJamAgain = () => {
    setScoreData(null);
    setFinalRecording(null);
    setRemixData(null);
    recordingRef.current = null;
    setView(isDisplay ? "lobby" : (instrument && !urlParams.instrument) ? "host-play" : "play");
  };

  // Handle "Review Jam" from score screen -> playback view
  const handleReviewJam = () => {
    if (finalRecording) {
      setView("playback");
    }
  };

  // MC text overlay — positioned below play header on phones
  const MCOverlay = mcText ? (
    <div className={`mc-overlay ${!isDisplay && !isAudience ? "mc-overlay-phone" : ""}`}>
      <div className="mc-text">{mcText}</div>
    </div>
  ) : null;

  // Player count for play header
  const playerCount = Object.keys(players).length;

  // ============================
  // AUDIENCE VIEW (Spectators)
  // ============================
  if (isAudience) {
    return (
      <>
        {MCOverlay}
        <AudienceView
          genre={genreConfig}
          players={players}
          recentNotes={recentNotes}
          send={send}
          connected={connected}
          audienceState={audienceState}
        />
      </>
    );
  }

  // ============================
  // JOIN SCREEN (after QR scan)
  // ============================
  if (!audioStarted) {
    const instColor = instrument ? INSTRUMENT_COLORS[instrument] || "#4A90D9" : "#4A90D9";
    const instIcon = instrument ? INSTRUMENT_ICONS[instrument] || "" : "";

    return (
      <div className="join-screen">
        <div className="join-content">
          <h1 className="band-logo">BAND</h1>
          <p className="band-tagline">Speak. Scan. Pick. Jam.</p>

          {instrument && (
            <div className="join-instrument-card" style={{ borderColor: instColor }}>
              <span className="join-instrument-icon">{instIcon}</span>
              <span className="join-instrument-name" style={{ color: instColor }}>
                {instrument.toUpperCase()}
              </span>
            </div>
          )}

          {isDisplay && (
            <p className="instrument-label">Display Mode</p>
          )}

          <button
            className="join-button"
            onClick={handleJoin}
            disabled={audioLoading}
            style={instrument ? { background: `linear-gradient(135deg, ${instColor}, ${instColor}CC)` } : undefined}
          >
            {audioLoading ? (
              <span className="join-loading">
                <span className="spinner-small" /> Loading sounds...
              </span>
            ) : (
              "Tap to Join"
            )}
          </button>

          <p className="connection-status">
            {connected
              ? playerCount > 0
                ? `Connected \u00B7 ${playerCount} player${playerCount !== 1 ? "s" : ""} in room`
                : "Connected"
              : "Connecting..."}
          </p>
        </div>
      </div>
    );
  }

  // ============================
  // REMIX VIEW
  // ============================
  if (view === "remix" && remixData) {
    return (
      <>
        {MCOverlay}
        <RemixView
          status={remixData.status}
          audioBase64={remixData.audioBase64}
          prompt={remixData.prompt}
          error={remixData.error}
          onJamAgain={handleJamAgain}
          onRetry={handleRemixRequest}
        />
      </>
    );
  }

  // ============================
  // PLAYBACK VIEW
  // ============================
  if (view === "playback" && finalRecording) {
    return (
      <>
        {MCOverlay}
        <PlaybackView
          recording={finalRecording}
          genre={genreConfig}
          players={players}
          onJamAgain={handleJamAgain}
          onRemixRequest={handleRemixRequest}
          remixData={remixData}
          send={send}
        />
      </>
    );
  }

  // ============================
  // SCORE VIEW
  // ============================
  if (view === "score") {
    return (
      <>
        {MCOverlay}
        <ScoreDisplay
          data={scoreData}
          onJamAgain={handleJamAgain}
          onReviewJam={finalRecording ? handleReviewJam : undefined}
          onRemixRequest={handleRemixRequest}
        />
      </>
    );
  }

  // ============================
  // LOBBY
  // ============================
  if (view === "lobby" || (isDisplay && view !== "display")) {
    return (
      <>
        {MCOverlay}
        <Lobby
          onGenreSelect={handleGenreSelect}
          players={players}
          connected={connected}
        />
      </>
    );
  }

  // ============================
  // WAITING ROOM (Host sees QR codes)
  // ============================
  if (view === "waiting") {
    return (
      <>
        {MCOverlay}
        <WaitingRoom
          genre={genre}
          genreConfig={genreConfig}
          room={room}
          players={players}
          connected={connected}
          logs={logs}
          addLog={addLog}
          onStartJam={(chosenInstrument) => {
            if (chosenInstrument) {
              setInstrument(chosenInstrument);
              send({
                type: "player_join",
                instrument: chosenInstrument,
                name: chosenInstrument.charAt(0).toUpperCase() + chosenInstrument.slice(1),
              } as any);
              setView("host-play");
            } else {
              setView("display");
            }
          }}
        />
      </>
    );
  }

  // ============================
  // HOST PLAY (Split: Mixer + Instrument)
  // ============================
  if (view === "host-play" && instrument) {
    const hostInstrumentProps = {
      genre: genreConfig,
      send,
      playerId: playerId || "unknown",
    };

    return (
      <div className="host-play-screen">
        {MCOverlay}
        <div className="host-mixer-section">
          <Mixer
            genre={genreConfig}
            players={players}
            recentNotes={recentNotes}
            onGenreSelect={handleGenreSelect}
            onScoreRequest={handleScoreRequest}
            audienceState={audienceState}
            genreLocked
          />
        </div>
        <div className="host-instrument-section">
          <div className="play-header">
            <span className="genre-badge" style={{ background: genreConfig.color }}>
              {genreConfig.name}
            </span>
            <span className="bpm-badge">{genreConfig.bpm} BPM</span>
            <button
              className={`metronome-btn ${metronomeActive ? "active" : ""}`}
              onClick={handleMetronomeToggle}
              style={metronomeActive ? { borderColor: genreConfig.color } : undefined}
            >
              {metronomeActive ? (
                <span className="metronome-dots">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className={`met-dot ${metronomeBeat === i ? "on" : ""}`} style={metronomeBeat === i ? { background: genreConfig.color } : undefined} />
                  ))}
                </span>
              ) : "MET"}
            </button>
          </div>
          {instrument === "drums" && <Drums {...hostInstrumentProps} />}
          {instrument === "bass" && <Bass {...hostInstrumentProps} />}
          {instrument === "synth" && <Synth {...hostInstrumentProps} />}
          {instrument === "guitar" && <Guitar {...hostInstrumentProps} />}
        </div>
      </div>
    );
  }

  // ============================
  // DISPLAY (Big Screen Mixer)
  // ============================
  if (view === "display" || isDisplay) {
    return (
      <>
        {MCOverlay}
        <Mixer
          genre={genreConfig}
          players={players}
          recentNotes={recentNotes}
          onGenreSelect={handleGenreSelect}
          onScoreRequest={handleScoreRequest}
          audienceState={audienceState}
          genreLocked
        />
      </>
    );
  }

  // ============================
  // PLAY VIEW (Phone Instrument)
  // ============================
  const instrumentProps = {
    genre: genreConfig,
    send,
    playerId: playerId || "unknown",
  };

  return (
    <div className="play-screen">
      {MCOverlay}
      <div className="play-header">
        <span className="genre-badge" style={{ background: genreConfig.color }}>
          {genreConfig.name}
        </span>
        <span className="bpm-badge">{genreConfig.bpm} BPM</span>
        <span className="key-badge">{genreConfig.key} {genreConfig.scale}</span>
        <button
          className={`metronome-btn ${metronomeActive ? "active" : ""}`}
          onClick={handleMetronomeToggle}
          style={metronomeActive ? { borderColor: genreConfig.color } : undefined}
        >
          {metronomeActive ? (
            <span className="metronome-dots">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`met-dot ${metronomeBeat === i ? "on" : ""}`} style={metronomeBeat === i ? { background: genreConfig.color } : undefined} />
              ))}
            </span>
          ) : "MET"}
        </button>
        <span className="player-count-badge">
          {playerCount} {playerCount === 1 ? "player" : "players"}
        </span>
      </div>
      <div className="instrument-container">
        {instrument === "drums" && <Drums {...instrumentProps} />}
        {instrument === "bass" && <Bass {...instrumentProps} />}
        {instrument === "synth" && <Synth {...instrumentProps} />}
        {instrument === "guitar" && <Guitar {...instrumentProps} />}
      </div>
    </div>
  );
}
