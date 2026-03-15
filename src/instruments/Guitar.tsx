import { useState, useCallback, useRef } from "react";
import { playStrum, playGuitar } from "../audio/engine";
import type { GenreConfig } from "../audio/genres";

interface GuitarProps {
  genre: GenreConfig;
  send: (event: any) => void;
  playerId: string;
}

export function Guitar({ genre, send, playerId }: GuitarProps) {
  const [activeChord, setActiveChord] = useState(0);
  const strumZoneRef = useRef<HTMLDivElement>(null);
  const lastStrumTime = useRef(0);
  const strumStartY = useRef<number | null>(null);
  const strumStartTime = useRef(0);

  const chords = genre.chords;
  const currentChord = chords[activeChord];

  // Build a 6-string voicing from the chord notes
  const getStrumNotes = (): number[] => {
    const notes = currentChord.notes;
    // Spread chord notes across 6 strings
    const strings: number[] = [];
    for (let i = 0; i < 6; i++) {
      strings.push(notes[i % notes.length] + (i < 3 ? 0 : 12));
    }
    return strings;
  };

  const handleStrum = useCallback(
    (velocity: number, direction: "up" | "down") => {
      const now = Date.now();
      if (now - lastStrumTime.current < 100) return; // debounce
      lastStrumTime.current = now;

      const notes = getStrumNotes();
      playStrum(notes, velocity, direction);
      navigator.vibrate?.(20);

      // Send each note as an event
      notes.forEach((note, i) => {
        setTimeout(() => {
          send({
            type: "note_on",
            instrument: "guitar",
            note,
            velocity,
            timestamp: Date.now(),
          });
        }, i * 10);
      });
    },
    [activeChord, chords, send]
  );

  const handleStrumStart = (e: React.TouchEvent | React.MouseEvent) => {
    e.preventDefault();
    const y = "touches" in e ? e.touches[0].clientY : e.clientY;
    strumStartY.current = y;
    strumStartTime.current = Date.now();
  };

  const handleStrumEnd = (e: React.TouchEvent | React.MouseEvent) => {
    if (strumStartY.current === null) return;

    const y = "changedTouches" in e
      ? e.changedTouches[0].clientY
      : e.clientY;
    const deltaY = y - strumStartY.current;
    const deltaTime = Date.now() - strumStartTime.current;

    strumStartY.current = null;

    // Need minimum swipe distance
    if (Math.abs(deltaY) < 30) return;

    // Speed maps to velocity (faster = louder)
    const speed = Math.abs(deltaY) / Math.max(deltaTime, 1);
    const velocity = Math.min(127, Math.max(60, Math.round(speed * 200)));
    const direction = deltaY > 0 ? "down" : "up";

    handleStrum(velocity, direction);
  };

  // Tap individual string
  const handleStringTap = (stringIndex: number) => {
    const notes = getStrumNotes();
    const note = notes[stringIndex];
    playGuitar(note, 90);
    navigator.vibrate?.(10);
    send({
      type: "note_on",
      instrument: "guitar",
      note,
      velocity: 90,
      timestamp: Date.now(),
    });
  };

  return (
    <div className="guitar-layout">
      {/* Chord buttons */}
      <div className="chord-buttons">
        {chords.map((chord, i) => (
          <button
            key={chord.name}
            className={`chord-btn ${i === activeChord ? "active" : ""}`}
            style={{
              backgroundColor: i === activeChord ? genre.color : "transparent",
              borderColor: genre.color,
            }}
            onClick={() => setActiveChord(i)}
          >
            {chord.name}
          </button>
        ))}
      </div>

      {/* Strum zone */}
      <div
        ref={strumZoneRef}
        className="strum-zone"
        onTouchStart={handleStrumStart}
        onTouchEnd={handleStrumEnd}
        onMouseDown={handleStrumStart}
        onMouseUp={handleStrumEnd}
      >
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div
            key={i}
            className="guitar-string"
            onClick={() => handleStringTap(i)}
          >
            <div className="string-line" />
          </div>
        ))}
        <div className="strum-hint">Swipe to strum</div>
      </div>
    </div>
  );
}
