import type { ArrangedNote, ArrangedScore, LayerName } from "./types";

function createSeededRandom(seed: number): () => number {
  let state = (seed >>> 0) || 4219;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Genre- and layer-aware micro-timing jitter in seconds:
 * - Tight 0-4ms on rhythm/groove layers (kick, perc, drone, ostinato)
 * - Expressive 6-15ms on piano, cello, full strings, brass
 */
function getJitterMaxSec(layer: LayerName): number {
  switch (layer) {
    case "epic_drums":
    case "light_perc":
    case "drone":
      return 0.003; // ±3ms tight lock
    case "ostinato_strings":
    case "pizzicato":
      return 0.005; // ±5ms crisp groove
    case "piano":
    case "cello":
    case "full_strings":
    case "brass":
    case "choir":
    case "woodwinds":
      return 0.014; // ±14ms expressive phrasing
  }
}

function getBeatAccentMultiplier(beatPosition: number): number {
  const distToBeat1 = Math.min(beatPosition, 4 - beatPosition);
  if (distToBeat1 < 0.12) return 1.1; // Beat 1 strongest
  if (Math.abs(beatPosition - 2) < 0.12) return 1.04; // Beat 3 secondary
  if (Math.abs(beatPosition - Math.round(beatPosition)) < 0.12) return 0.96; // Beats 2 & 4
  return 0.86; // Subdivisions / ghost notes
}

/**
 * Apply genre-aware micro-timing, piano chord rolling, and smooth velocity phrasing arcs.
 */
export function humanizeScore(
  score: ArrangedScore,
  humanizationAmount = 1.0,
  seed = 42
): ArrangedScore {
  const amount = Math.max(0, Math.min(1, humanizationAmount));
  if (amount === 0) return score;

  const rand = createSeededRandom(seed);
  const bpm = score.plan.bpm;
  const beatSec = 60 / bpm;
  const barSec = beatSec * 4;
  const phraseSec = barSec * 4;
  const isCommercial =
    bpm >= 112 ||
    score.plan.mood === "uplifting_motion" ||
    score.plan.mood === "epic_action";

  // Precompute transition times for subtle crescendo arc before risers/impacts
  const impactTimes = score.transitions
    .filter((tr) => tr.type === "impact" || tr.type === "riser")
    .map((tr) => tr.time);

  const humanizedNotes: ArrangedNote[] = score.notes.map((note) => {
    const jitterMax = getJitterMaxSec(note.layer) * amount;
    const triRand = rand() - rand();
    let timeOffset = triRand * jitterMax;

    // Subtle intentional 16th swing (~6ms) on offbeat plucks/hats in commercial grooves
    if (
      isCommercial &&
      (note.layer === "pizzicato" || note.layer === "light_perc") &&
      Math.abs((note.beatPosition * 4) % 2 - 1) < 0.15
    ) {
      timeOffset += 0.006 * amount;
    }

    // Gentle piano chord roll (~12ms per voice)
    if (note.isChordRoll && typeof note.rollIndex === "number") {
      timeOffset += note.rollIndex * 0.012 * amount;
    }

    const finalTime = Math.max(0, note.time + timeOffset);

    // 4-Bar Macro Phrasing Arc: bars 1->3 swell gently, bar 4 breathes
    const phraseProgress = (note.time % phraseSec) / phraseSec;
    const macroArc = 1 + (0.91 + 0.13 * Math.sin(Math.PI * phraseProgress) - 1) * amount;

    // Smooth phrase arc: slight crescendo approaching transition impacts
    let arcBoost = 1.0;
    for (const impT of impactTimes) {
      const dist = impT - note.time;
      if (dist > 0 && dist <= barSec) {
        arcBoost = 1.0 + (1 - dist / barSec) * 0.12 * amount;
        break;
      }
    }

    const accent = 1 + (getBeatAccentMultiplier(note.beatPosition) - 1) * amount;
    const velVariance = 1 + (rand() * 2 - 1) * 0.06 * amount; // ±6% subtle variance
    const finalVelocity = Math.max(
      0.08,
      Math.min(1.0, note.velocity * accent * macroArc * arcBoost * velVariance)
    );

    return {
      ...note,
      time: finalTime,
      velocity: finalVelocity,
    };
  });

  return {
    ...score,
    notes: humanizedNotes.sort((a, b) => a.time - b.time),
  };
}
