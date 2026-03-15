import { useState, useCallback } from "react";
import { playBass, stopBass } from "../audio/engine";
import { midiToNoteName } from "../audio/genres";
import type { GenreConfig } from "../audio/genres";

interface BassProps {
  genre: GenreConfig;
  send: (event: any) => void;
  playerId: string;
}

export function Bass({ genre, send, playerId }: BassProps) {
  const [octaveOffset, setOctaveOffset] = useState(0);
  const [activeNotes, setActiveNotes] = useState<Set<number>>(new Set());

  // Get one octave of scale notes for bass
  const baseNotes = genre.scaleNotes.slice(0, 7);
  const notes = baseNotes.map((n) => n + octaveOffset * 12);

  const handleNoteStart = useCallback(
    (note: number, e?: React.TouchEvent | React.MouseEvent) => {
      if (e) e.preventDefault();

      let velocity = 100;
      if (e && "touches" in e && e.touches[0] && "force" in (e.touches[0] as any)) {
        const force = (e.touches[0] as any).force;
        if (force > 0) velocity = Math.round(force * 127);
      }

      playBass(note, velocity);
      navigator.vibrate?.(15);
      setActiveNotes((prev) => new Set(prev).add(note));
      send({
        type: "note_on",
        instrument: "bass",
        note,
        velocity,
        timestamp: Date.now(),
      });
    },
    [send]
  );

  const handleNoteEnd = useCallback(
    (note: number) => {
      stopBass(note);
      setActiveNotes((prev) => {
        const next = new Set(prev);
        next.delete(note);
        return next;
      });
      send({
        type: "note_off",
        instrument: "bass",
        note,
        timestamp: Date.now(),
      });
    },
    [send]
  );

  return (
    <div className="bass-layout">
      {/* Octave controls */}
      <div className="octave-controls">
        <button
          className="octave-btn"
          onClick={() => setOctaveOffset((o) => Math.max(-2, o - 1))}
        >
          OCT -
        </button>
        <span className="octave-label">Oct {octaveOffset}</span>
        <button
          className="octave-btn"
          onClick={() => setOctaveOffset((o) => Math.min(2, o + 1))}
        >
          OCT +
        </button>
      </div>

      {/* Note buttons */}
      <div className="bass-notes">
        {notes.map((note) => (
          <button
            key={note}
            className={`bass-note ${activeNotes.has(note) ? "active" : ""}`}
            style={{ backgroundColor: genre.color + "CC" }}
            onTouchStart={(e) => handleNoteStart(note, e)}
            onTouchEnd={() => handleNoteEnd(note)}
            onMouseDown={(e) => handleNoteStart(note, e)}
            onMouseUp={() => handleNoteEnd(note)}
            onMouseLeave={() => {
              if (activeNotes.has(note)) handleNoteEnd(note);
            }}
          >
            {midiToNoteName(note)}
          </button>
        ))}
      </div>
    </div>
  );
}
