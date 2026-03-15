/**
 * Client-side AI scoring — calls OpenAI directly (no Brev needed).
 * Falls back gracefully if API is unavailable.
 */

// OpenAI API key is loaded server-side via PartyKit env vars.
// For client-side scoring, we route through a PartyKit onRequest handler.

export interface ScoreResult {
  overallScore: number;
  vibeDescription: string;
  oneLiner: string;
  instruments: Record<string, { score: number; feedback: string }>;
  spokenFeedback: string;
}

const SCORING_PROMPT = `You are a fun, witty music judge scoring a live jam session.
Rate the session based on the context provided. Be encouraging but honest.
Be specific about what each instrument did well or could improve.
Keep it light and entertaining — this is a hackathon demo, not a conservatory exam.

Return ONLY valid JSON in this exact format:
{
  "overallScore": 7.8,
  "vibeDescription": "smooth jazz meets controlled chaos",
  "oneLiner": "I'd listen to this on a rainy Tuesday.",
  "instruments": {
    "drums": {"score": 8.5, "feedback": "Locked in tight. That hi-hat pattern was chef's kiss."},
    "bass": {"score": 7.0, "feedback": "Solid groove. Could use more variation."},
    "synth": {"score": 6.5, "feedback": "Some great moments, but the filter sweeps got wild."},
    "guitar": {"score": 8.0, "feedback": "Clean chord changes. That strum pattern carried the vibe."}
  },
  "spokenFeedback": "That was a 7.8 out of 10! The drums were locked in tight, the bass was grooving..."
}

Only include instruments that were actually playing. The spokenFeedback should be 2-3 entertaining sentences.`;

/**
 * Generate a mock score locally (no API needed).
 * Used as fallback and for testing.
 */
export function generateMockScore(
  genre: string,
  playerInstruments: string[]
): ScoreResult {
  const baseScore = 6 + Math.random() * 3.5;
  const instruments: Record<string, { score: number; feedback: string }> = {};

  const feedbacks: Record<string, string[]> = {
    drums: [
      "Locked in tight. That groove was infectious.",
      "Solid pocket. The hi-hat work was crispy.",
      "Great energy! A few fills were a bit busy but overall fire.",
    ],
    bass: [
      "Deep and groovy. The low end was sitting perfectly.",
      "Nice note choices. Could push the rhythm a bit more.",
      "Solid foundation. That walking line was smooth.",
    ],
    synth: [
      "Beautiful chord voicings. The pad sounds were lush.",
      "Some great melodic moments. The filter sweeps added atmosphere.",
      "Creative playing! A few clashes but mostly magical.",
    ],
    guitar: [
      "Clean chord changes. That strum pattern carried the vibe.",
      "Nice rhythmic feel. The chord choices were spot on.",
      "Great dynamics! The quiet parts were as good as the loud ones.",
    ],
    ai: [
      "Obviously the best musician in the room. Just saying.",
      "Perfectly complementary. Never overplayed, always on point.",
      "The AI knew exactly when to step in and when to lay back.",
    ],
  };

  const vibes = [
    "smooth jazz meets controlled chaos",
    "pure vibes and good times",
    "a musical conversation between friends",
    "that late-night jam session energy",
    "surprisingly tight for a bunch of strangers",
  ];

  const oneLiners = [
    "I'd listen to this on a rainy Tuesday.",
    "Someone call a record label.",
    "Not bad for a hackathon demo!",
    "The groove was real. The vibes were immaculate.",
    "10/10 would jam again.",
  ];

  for (const inst of playerInstruments) {
    const instFeedbacks = feedbacks[inst] || feedbacks.synth;
    instruments[inst] = {
      score: Math.round((baseScore + (Math.random() - 0.5) * 3) * 10) / 10,
      feedback: instFeedbacks[Math.floor(Math.random() * instFeedbacks.length)],
    };
  }

  // Always include AI
  if (!instruments.ai) {
    instruments.ai = {
      score: Math.round((baseScore + 1) * 10) / 10,
      feedback: feedbacks.ai[Math.floor(Math.random() * feedbacks.ai.length)],
    };
  }

  const overall = Math.round(baseScore * 10) / 10;
  const vibe = vibes[Math.floor(Math.random() * vibes.length)];
  const liner = oneLiners[Math.floor(Math.random() * oneLiners.length)];

  const instrumentList = Object.entries(instruments)
    .map(([name, { score, feedback }]) => `${name}: ${score}/10 — ${feedback}`)
    .join(" ");

  return {
    overallScore: overall,
    vibeDescription: vibe,
    oneLiner: liner,
    instruments,
    spokenFeedback: `That was a ${overall} out of 10! ${vibe}. ${instrumentList} ${liner}`,
  };
}
