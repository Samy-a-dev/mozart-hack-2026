import { useCallback, useRef } from "react";
import { playDrum } from "../audio/engine";
import type { GenreConfig } from "../audio/genres";

interface DrumProps {
  genre: GenreConfig;
  send: (event: any) => void;
  playerId: string;
}

const PADS = [
  { name: "kick", label: "KICK", color: "#F09595" },
  { name: "snare", label: "SNARE", color: "#FAC775" },
  { name: "hihat", label: "HI-HAT", color: "#B5D4F4" },
  { name: "clap", label: "CLAP", color: "#C0DD97" },
];

export function Drums({ genre, send, playerId }: DrumProps) {
  const holdTimers = useRef<Record<string, ReturnType<typeof setInterval>>>({});
  const activeRef = useRef<Set<string>>(new Set());

  const triggerDrum = useCallback(
    (name: string, velocity: number = 100) => {
      playDrum(name, velocity);
      send({
        type: "note_on",
        instrument: "drums",
        note: name,
        velocity,
        timestamp: Date.now(),
      });
    },
    [send]
  );

  const handlePadStart = useCallback(
    (name: string, e: React.TouchEvent | React.MouseEvent) => {
      e.preventDefault();
      if (activeRef.current.has(name)) return;
      activeRef.current.add(name);

      // Get velocity from touch force if available
      let velocity = 100;
      if ("touches" in e && e.touches[0] && "force" in e.touches[0]) {
        const force = (e.touches[0] as any).force;
        if (force > 0) velocity = Math.round(force * 127);
      }

      triggerDrum(name, velocity);
      navigator.vibrate?.(30);

      // Hold = roll (repeated 16th note hits)
      const msPerSixteenth = (60000 / genre.bpm) / 4;
      holdTimers.current[name] = setInterval(() => {
        if (activeRef.current.has(name)) {
          triggerDrum(name, velocity * 0.8);
        }
      }, msPerSixteenth);
    },
    [genre.bpm, triggerDrum]
  );

  const handlePadEnd = useCallback((name: string) => {
    activeRef.current.delete(name);
    if (holdTimers.current[name]) {
      clearInterval(holdTimers.current[name]);
      delete holdTimers.current[name];
    }
  }, []);

  return (
    <div className="drums-grid">
      {PADS.map((pad) => (
        <button
          key={pad.name}
          className="drum-pad"
          style={{
            backgroundColor: pad.color,
            "--pad-color": pad.color,
          } as React.CSSProperties}
          onTouchStart={(e) => handlePadStart(pad.name, e)}
          onTouchEnd={() => handlePadEnd(pad.name)}
          onMouseDown={(e) => handlePadStart(pad.name, e)}
          onMouseUp={() => handlePadEnd(pad.name)}
          onMouseLeave={() => handlePadEnd(pad.name)}
        >
          {pad.label}
        </button>
      ))}
    </div>
  );
}
