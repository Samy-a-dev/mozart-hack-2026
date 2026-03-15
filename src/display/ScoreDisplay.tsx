import { useEffect, useState, useRef } from "react";

interface ScoreData {
  overallScore: number;
  vibeDescription: string;
  oneLiner: string;
  instruments: Record<string, { score: number; feedback: string }>;
  spokenFeedback: string;
  ttsAudioBase64?: string;
  ttsAudioUrl?: string;
}

interface ScoreDisplayProps {
  data: ScoreData | null;
  onJamAgain: () => void;
  onReviewJam?: () => void;
  onRemixRequest?: () => void;
}

const INSTRUMENT_COLORS: Record<string, string> = {
  drums: "#F09595",
  bass: "#FAC775",
  synth: "#B5D4F4",
  guitar: "#C0DD97",
  ai: "#D4A5FF",
};

function getScoreColor(score: number): string {
  if (score >= 8) return "#4CAF50";
  if (score >= 5) return "#FF9800";
  return "#F44336";
}

export function ScoreDisplay({ data, onJamAgain, onReviewJam, onRemixRequest }: ScoreDisplayProps) {
  const [displayedScore, setDisplayedScore] = useState(0);
  const [showCards, setShowCards] = useState(false);
  const [ttsPlaying, setTtsPlaying] = useState(false);
  const [remixRequested, setRemixRequested] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const ttsAttempted = useRef(false);

  // Animate score counter
  useEffect(() => {
    if (!data) return;
    const target = data.overallScore;
    const duration = 2000;
    const start = performance.now();

    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayedScore(Number((eased * target).toFixed(1)));

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        setShowCards(true);
      }
    };

    requestAnimationFrame(animate);
  }, [data]);

  // Play TTS audio when cards appear
  useEffect(() => {
    if (!showCards || !data || ttsAttempted.current) return;
    ttsAttempted.current = true;

    // Try base64 audio first (from Brev AI server)
    if (data.ttsAudioBase64) {
      try {
        const audio = new Audio(`data:audio/mp3;base64,${data.ttsAudioBase64}`);
        audioRef.current = audio;
        audio.onplay = () => setTtsPlaying(true);
        audio.onended = () => setTtsPlaying(false);
        audio.onerror = () => {
          setTtsPlaying(false);
          fallbackToSpeechSynthesis(data.spokenFeedback);
        };
        audio.play().catch(() => fallbackToSpeechSynthesis(data.spokenFeedback));
        return;
      } catch {}
    }

    // Try URL-based audio
    if (data.ttsAudioUrl) {
      try {
        const audio = new Audio(data.ttsAudioUrl);
        audioRef.current = audio;
        audio.onplay = () => setTtsPlaying(true);
        audio.onended = () => setTtsPlaying(false);
        audio.onerror = () => {
          setTtsPlaying(false);
          fallbackToSpeechSynthesis(data.spokenFeedback);
        };
        audio.play().catch(() => fallbackToSpeechSynthesis(data.spokenFeedback));
        return;
      } catch {}
    }

    // Fallback: browser speech synthesis
    fallbackToSpeechSynthesis(data.spokenFeedback);
  }, [showCards, data]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      speechSynthesis.cancel();
    };
  }, []);

  function fallbackToSpeechSynthesis(text: string) {
    if (!text || typeof speechSynthesis === "undefined") return;
    try {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.1;
      utterance.onstart = () => setTtsPlaying(true);
      utterance.onend = () => setTtsPlaying(false);
      speechSynthesis.speak(utterance);
    } catch {}
  }

  if (!data) {
    return (
      <div className="score-screen">
        <div className="score-loading">
          <div className="spinner" />
          <p>AI is listening to your jam...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="score-screen">
      <div className="score-content">
        {/* Big score number */}
        <div
          className="score-number"
          style={{ color: getScoreColor(data.overallScore) }}
        >
          {displayedScore}
        </div>
        <div className="score-out-of">/ 10</div>

        {/* TTS indicator */}
        {ttsPlaying && (
          <div className="tts-indicator">🔊 Speaking...</div>
        )}

        {/* Vibe description */}
        <p className="vibe-description">{data.vibeDescription}</p>
        <p className="one-liner">"{data.oneLiner}"</p>

        {/* Per-instrument cards */}
        {showCards && data.instruments && (
          <div className="score-cards">
            {Object.entries(data.instruments).map(([instrument, info]) => (
              <div
                key={instrument}
                className="score-card"
                style={{ borderLeftColor: INSTRUMENT_COLORS[instrument] || "#888" }}
              >
                <div className="card-header">
                  <span className="card-instrument">{instrument}</span>
                  <span
                    className="card-score"
                    style={{ color: getScoreColor(info.score) }}
                  >
                    {info.score}
                  </span>
                </div>
                <p className="card-feedback">{info.feedback}</p>
              </div>
            ))}
          </div>
        )}

        {/* Action buttons */}
        <div className="score-actions">
          {onReviewJam && (
            <button className="review-jam-btn" onClick={onReviewJam}>
              🎧 Review Jam
            </button>
          )}
          {onRemixRequest && (
            <button
              className="remix-this-btn"
              disabled={remixRequested}
              onClick={() => {
                setRemixRequested(true);
                onRemixRequest();
              }}
            >
              {remixRequested ? "Remixing..." : "🎛 Remix This"}
            </button>
          )}
          <button className="jam-again-btn" onClick={onJamAgain}>
            🎵 Jam Again
          </button>
        </div>
      </div>
    </div>
  );
}
