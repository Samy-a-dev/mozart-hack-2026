import { useState, useCallback, useRef, useEffect } from "react";
import { playSynth, stopSynth } from "../audio/engine";
import { midiToNoteName } from "../audio/genres";
import type { GenreConfig } from "../audio/genres";

interface SynthProps {
  genre: GenreConfig;
  send: (event: any) => void;
  playerId: string;
}

function Dial({ label, value, onChange, color }: {
  label: string; value: number; onChange: (v: number) => void; color: string;
}) {
  const dragging = useRef(false);
  const startY = useRef(0);
  const startVal = useRef(0);

  const angle = -135 + (value / 127) * 270;

  const onPointerDown = (e: React.PointerEvent) => {
    dragging.current = true;
    startY.current = e.clientY;
    startVal.current = value;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragging.current) return;
    const delta = startY.current - e.clientY;
    const newVal = Math.max(0, Math.min(127, startVal.current + delta));
    onChange(Math.round(newVal));
  };

  const onPointerUp = () => { dragging.current = false; };

  return (
    <div className="synth-dial">
      <svg
        viewBox="0 0 48 48" width="48" height="48"
        className="dial-knob"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        style={{ touchAction: "none", cursor: "grab" }}
      >
        <circle cx="24" cy="24" r="20" fill="#1a1a25" stroke="#333" strokeWidth="2" />
        <circle cx="24" cy="24" r="16" fill="#222" stroke={color} strokeWidth="1.5" strokeOpacity={0.4} />
        <line
          x1="24" y1="24"
          x2={24 + 12 * Math.cos((angle - 90) * Math.PI / 180)}
          y2={24 + 12 * Math.sin((angle - 90) * Math.PI / 180)}
          stroke={color} strokeWidth="2.5" strokeLinecap="round"
        />
      </svg>
      <span className="dial-label">{label}</span>
      <span className="dial-value">{Math.round((value / 127) * 100)}%</span>
    </div>
  );
}

// P6: Browser-based pitch detection (converts frequency to MIDI note)
function frequencyToMidi(freq: number): number {
  return Math.round(12 * Math.log2(freq / 440) + 69);
}

// P6: Snap MIDI note to the nearest note in the scale
function snapToScale(midi: number, scaleNotes: number[]): number {
  if (scaleNotes.length === 0) return midi;
  let closest = scaleNotes[0];
  let minDist = Infinity;
  // Check notes across octaves
  for (const sn of scaleNotes) {
    for (let octOffset = -12; octOffset <= 12; octOffset += 12) {
      const dist = Math.abs(midi - (sn + octOffset));
      if (dist < minDist) {
        minDist = dist;
        closest = sn + octOffset;
      }
    }
  }
  return closest;
}

export function Synth({ genre, send, playerId }: SynthProps) {
  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());
  const [filter, setFilter] = useState(genre.synthDefaults.filter);
  const [reverb, setReverb] = useState(genre.synthDefaults.reverb);
  const [attack, setAttack] = useState(genre.synthDefaults.attack);
  const [delay, setDelay] = useState(genre.synthDefaults.delay);

  // Reset dials when genre changes
  useEffect(() => {
    setFilter(genre.synthDefaults.filter);
    setReverb(genre.synthDefaults.reverb);
    setAttack(genre.synthDefaults.attack);
    setDelay(genre.synthDefaults.delay);
  }, [genre.genre]);

  // P6+P7: Hum recording state
  const [isRecording, setIsRecording] = useState(false);
  const [humMode, setHumMode] = useState<"pitch" | "voice_change">("pitch");
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const pitchAnimRef = useRef<number>(0);
  const detectedNotesRef = useRef<Array<{ note: number; velocity: number; startBeat: number }>>([]);
  const recordStartRef = useRef<number>(0);
  const chunksRef = useRef<Blob[]>([]);

  const notes = genre.scaleNotes.slice(0, 14);
  const row1 = notes.slice(0, 7);
  const row2 = notes.slice(7, 14);

  const handleDialChange = useCallback(
    (control: string, value: number) => {
      send({ type: "control_change", instrument: "synth", control, value: Math.round(value) });
    },
    [send]
  );

  const handleNoteStart = useCallback(
    (note: number, e?: React.TouchEvent | React.MouseEvent) => {
      if (e) e.preventDefault();
      let velocity = 100;
      if (e && "touches" in e && e.touches[0] && "force" in (e.touches[0] as any)) {
        const force = (e.touches[0] as any).force;
        if (force > 0) velocity = Math.round(force * 127);
      }
      playSynth(note, velocity);
      navigator.vibrate?.(10);
      setActiveNotes((prev) => new Set(prev).add(note));
      send({ type: "note_on", instrument: "synth", note, velocity, timestamp: Date.now() });
    },
    [send]
  );

  const handleNoteEnd = useCallback(
    (note: number) => {
      stopSynth(note);
      setActiveNotes((prev) => { const n = new Set(prev); n.delete(note); return n; });
      send({ type: "note_off", instrument: "synth", note, timestamp: Date.now() });
    },
    [send]
  );

  // P6: Start hum recording with browser pitch detection
  const startHumRecording = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setIsRecording(true);
      recordStartRef.current = Date.now();
      detectedNotesRef.current = [];
      chunksRef.current = [];

      // Set up MediaRecorder for voice change mode
      const recorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm",
      });
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.start(500);
      mediaRecorderRef.current = recorder;

      // Set up pitch detection via AnalyserNode + autocorrelation
      const ctx = new AudioContext();
      audioContextRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);
      analyserRef.current = analyser;

      const buffer = new Float32Array(analyser.fftSize);
      let lastNote = -1;
      const msPerBeat = 60000 / genre.bpm;

      const detectPitch = () => {
        analyser.getFloatTimeDomainData(buffer);

        // Autocorrelation pitch detection
        const freq = autoCorrelate(buffer, ctx.sampleRate);
        if (freq > 0) {
          const rawMidi = frequencyToMidi(freq);
          const snapped = snapToScale(rawMidi, genre.scaleNotes);

          if (snapped !== lastNote && snapped >= 36 && snapped <= 96) {
            lastNote = snapped;
            const beatPos = (Date.now() - recordStartRef.current) / msPerBeat;
            detectedNotesRef.current.push({
              note: snapped,
              velocity: 80,
              startBeat: beatPos,
            });

            // Play the detected note through synth
            playSynth(snapped, 80);
            send({ type: "note_on", instrument: "synth", note: snapped, velocity: 80, timestamp: Date.now() });
            setTimeout(() => {
              stopSynth(snapped);
              send({ type: "note_off", instrument: "synth", note: snapped, timestamp: Date.now() });
            }, 200);
          }
        }

        pitchAnimRef.current = requestAnimationFrame(detectPitch);
      };

      detectPitch();

      // Auto-stop after 8 bars
      const eightBarsMs = msPerBeat * 4 * 8;
      setTimeout(() => stopHumRecording(), eightBarsMs);
    } catch (e) {
      console.warn("Mic access denied:", e);
      setIsRecording(false);
    }
  }, [genre, send]);

  // P6+P7: Stop hum recording
  const stopHumRecording = useCallback(async () => {
    setIsRecording(false);
    cancelAnimationFrame(pitchAnimRef.current);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }

    // Clean up audio context
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    // Send detected notes for pitch mode (+ audio for Brev Basic Pitch if available)
    if (humMode === "pitch") {
      const pitchPayload: any = {
        type: "hum_recording",
        mode: "pitch",
        notes: detectedNotesRef.current,
        playerId,
      };
      // Also send raw audio so server can try Brev Basic Pitch for better accuracy
      if (chunksRef.current.length > 0) {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = () => {
          pitchPayload.audioBase64 = (reader.result as string).split(",")[1];
          send(pitchPayload);
        };
        reader.readAsDataURL(blob);
      } else {
        send(pitchPayload);
      }
    }

    // P7: Send audio for voice change mode
    if (humMode === "voice_change" && chunksRef.current.length > 0) {
      const blob = new Blob(chunksRef.current, { type: "audio/webm" });
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(",")[1];
        if (base64) {
          send({
            type: "hum_recording",
            mode: "voice_change",
            audioBase64: base64,
            playerId,
          });
        }
      };
      reader.readAsDataURL(blob);
    }

    // Stop mic stream
    if (mediaRecorderRef.current?.stream) {
      mediaRecorderRef.current.stream.getTracks().forEach((t) => t.stop());
    }
  }, [humMode, send, playerId]);

  const renderKey = (note: number) => {
    const isActive = activeNotes.has(note);
    const noteName = midiToNoteName(note);
    const isSharp = noteName.includes("b") || noteName.includes("#");
    return (
      <button
        key={note}
        className={`synth-key ${isActive ? "active" : ""} ${isSharp ? "sharp" : "natural"}`}
        style={{
          backgroundColor: isActive ? genre.color : isSharp ? "#2a2a2a" : "#ffffff",
          color: isActive ? "#fff" : isSharp ? "#fff" : "#333",
        }}
        onTouchStart={(e) => handleNoteStart(note, e)}
        onTouchEnd={() => handleNoteEnd(note)}
        onMouseDown={(e) => handleNoteStart(note, e)}
        onMouseUp={() => handleNoteEnd(note)}
        onMouseLeave={() => { if (activeNotes.has(note)) handleNoteEnd(note); }}
      >
        <span className="key-label">{noteName}</span>
      </button>
    );
  };

  return (
    <div className="synth-layout">
      <div className="synth-keys">
        <div className="key-row">{row1.map(renderKey)}</div>
        <div className="key-row">{row2.map(renderKey)}</div>
      </div>
      <div className="synth-dials">
        <Dial label="Filter" value={filter} color={genre.color} onChange={(v) => { setFilter(v); handleDialChange("filter", v); }} />
        <Dial label="Reverb" value={reverb} color={genre.color} onChange={(v) => { setReverb(v); handleDialChange("reverb", v); }} />
        <Dial label="Attack" value={attack} color={genre.color} onChange={(v) => { setAttack(v); handleDialChange("attack", v); }} />
        <Dial label="Delay" value={delay} color={genre.color} onChange={(v) => { setDelay(v); handleDialChange("delay", v); }} />
      </div>

      {/* P6+P7: Hum-to-MIDI / Voice Changer controls */}
      <div className="hum-controls" style={{ "--genre-color": genre.color } as React.CSSProperties}>
        <button
          className={`hum-mode-btn ${humMode === "pitch" ? "active" : ""}`}
          onClick={() => setHumMode("pitch")}
          style={humMode === "pitch" ? { borderColor: genre.color, background: genre.color + "25" } : undefined}
        >
          Hum-to-MIDI
        </button>
        <button
          className={`hum-mode-btn ${humMode === "voice_change" ? "active" : ""}`}
          onClick={() => setHumMode("voice_change")}
          style={humMode === "voice_change" ? { borderColor: genre.color, background: genre.color + "25" } : undefined}
        >
          Voice Change
        </button>
        <button
          className={`hum-record-btn ${isRecording ? "recording" : ""}`}
          onClick={isRecording ? stopHumRecording : startHumRecording}
          style={!isRecording ? { background: genre.color } : undefined}
        >
          {isRecording ? "Stop" : "Hum"}
        </button>
      </div>
    </div>
  );
}

// Autocorrelation pitch detection algorithm
function autoCorrelate(buffer: Float32Array, sampleRate: number): number {
  // Check if there's enough signal
  let rms = 0;
  for (let i = 0; i < buffer.length; i++) {
    rms += buffer[i] * buffer[i];
  }
  rms = Math.sqrt(rms / buffer.length);
  if (rms < 0.01) return -1; // Too quiet

  // Autocorrelation
  const size = buffer.length;
  const correlations = new Float32Array(size);
  for (let lag = 0; lag < size; lag++) {
    let sum = 0;
    for (let i = 0; i < size - lag; i++) {
      sum += buffer[i] * buffer[i + lag];
    }
    correlations[lag] = sum;
  }

  // Find the first peak after the initial decline
  let foundPeak = false;
  let peakLag = 0;
  let peakVal = 0;

  // Skip the zero-lag peak
  let i = 1;
  while (i < size && correlations[i] > correlations[i - 1]) i++;
  while (i < size) {
    if (correlations[i] > peakVal) {
      peakVal = correlations[i];
      peakLag = i;
      foundPeak = true;
    }
    i++;
    if (foundPeak && correlations[i] < peakVal * 0.9) break;
  }

  if (!foundPeak || peakLag === 0) return -1;

  const frequency = sampleRate / peakLag;
  // Only return reasonable vocal frequencies (80Hz - 1000Hz)
  if (frequency < 80 || frequency > 1000) return -1;
  return frequency;
}
