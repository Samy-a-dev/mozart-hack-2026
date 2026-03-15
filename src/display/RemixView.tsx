import { useState, useRef, useEffect } from "react";

interface RemixViewProps {
  status: "generating" | "complete" | "error";
  audioBase64?: string;
  prompt?: string;
  error?: string;
  onJamAgain: () => void;
  onRetry: () => void;
}

export function RemixView({
  status,
  audioBase64,
  prompt,
  error,
  onJamAgain,
  onRetry,
}: RemixViewProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const animFrameRef = useRef<number>(0);

  // Set up audio element when we get the base64 data
  useEffect(() => {
    if (!audioBase64) return;

    const audio = new Audio(`data:audio/mpeg;base64,${audioBase64}`);
    audioRef.current = audio;

    audio.onloadedmetadata = () => setDuration(audio.duration);
    audio.onended = () => setIsPlaying(false);

    return () => {
      audio.pause();
      cancelAnimationFrame(animFrameRef.current);
    };
  }, [audioBase64]);

  // Update progress bar
  useEffect(() => {
    if (!isPlaying) return;

    const tick = () => {
      if (audioRef.current) {
        setProgress(audioRef.current.currentTime);
      }
      animFrameRef.current = requestAnimationFrame(tick);
    };
    animFrameRef.current = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(animFrameRef.current);
  }, [isPlaying]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pct = (e.clientX - rect.left) / rect.width;
    audioRef.current.currentTime = pct * duration;
    setProgress(pct * duration);
  };

  const handleDownload = () => {
    if (!audioBase64) return;
    const link = document.createElement("a");
    link.href = `data:audio/mpeg;base64,${audioBase64}`;
    link.download = `band-remix-${Date.now()}.mp3`;
    link.click();
  };

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  };

  // Loading state
  if (status === "generating") {
    return (
      <div className="remix-screen">
        <div className="remix-content">
          <h2 className="remix-title">AI Remix</h2>
          <div className="remix-loading">
            <div className="remix-eq">
              <div className="remix-eq-bar" />
              <div className="remix-eq-bar" />
              <div className="remix-eq-bar" />
              <div className="remix-eq-bar" />
              <div className="remix-eq-bar" />
            </div>
            <p className="remix-loading-text">Remixing your jam...</p>
            <p className="remix-loading-sub">This usually takes 30-60 seconds</p>
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (status === "error") {
    return (
      <div className="remix-screen">
        <div className="remix-content">
          <h2 className="remix-title">AI Remix</h2>
          <p className="remix-error">{error || "Something went wrong."}</p>
          <div className="remix-actions">
            <button className="remix-retry-btn" onClick={onRetry}>
              Try Again
            </button>
            <button className="jam-again-btn" onClick={onJamAgain}>
              Jam Again
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Complete state
  return (
    <div className="remix-screen">
      <div className="remix-content">
        <h2 className="remix-title">AI Remix</h2>

        {/* Audio player */}
        <div className="remix-player">
          <button className="remix-play-btn" onClick={togglePlay}>
            {isPlaying ? "⏸" : "▶"}
          </button>
          <div className="remix-progress-bar" onClick={handleSeek}>
            <div
              className="remix-progress-fill"
              style={{ width: duration ? `${(progress / duration) * 100}%` : "0%" }}
            />
          </div>
          <span className="remix-time">
            {formatTime(progress)} / {formatTime(duration)}
          </span>
        </div>

        {/* AI-generated prompt */}
        {prompt && (
          <div className="remix-prompt-block">
            <p className="remix-prompt-label">What the AI heard:</p>
            <p className="remix-prompt-text">{prompt}</p>
          </div>
        )}

        {/* Actions */}
        <div className="remix-actions">
          <button className="remix-download-btn" onClick={handleDownload}>
            Download Remix
          </button>
          <button className="jam-again-btn" onClick={onJamAgain}>
            Jam Again
          </button>
        </div>
      </div>
    </div>
  );
}
