import { getBeatsPerBar, getCompoundBeatAccents } from "./patternEngine";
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

function getBeatAccentMultiplier(
  beatPosition: number,
  beatsPerBar = 4,
  timeSignature?: string
): number {
  const { strong, secondary } = getCompoundBeatAccents(timeSignature);
  for (const s of strong) {
    if (Math.min(Math.abs(beatPosition - s), beatsPerBar - Math.abs(beatPosition - s)) < 0.12) {
      return 1.1;
    }
  }
  for (const sec of secondary) {
    if (Math.abs(beatPosition - sec) < 0.12) return 1.04;
  }
  if (Math.abs(beatPosition - Math.round(beatPosition)) < 0.12) return 0.96;
  return 0.86;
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
  const beatsPerBar = getBeatsPerBar(score.plan.timeSignature);
  const beatSec = 60 / bpm;
  const barSec = beatSec * beatsPerBar;
  const phraseSec = barSec * 4;
  const isCommercial =
    bpm >= 112 ||
    score.plan.mood === "uplifting_motion" ||
    score.plan.mood === "epic_action";

  // Precompute transition times for subtle crescendo arc before risers/impacts
  const impactTimes = score.transitions
    .filter((tr) => tr.type === "impact" || tr.type === "riser")
    .map((tr) => tr.time);
  const totalDuration = Math.max(barSec, score.plan.durationSec);
  const longPhraseSec = barSec * 8;

  // Correlated phrase rubato + ritardando curve (in seconds)
  const computeExpressiveOffset = (t: number, layer: LayerName): number => {
    if (isCommercial) return 0;
    // Keep rhythm foundation tighter than melodic voices
    const layerWeight =
      layer === "epic_drums" || layer === "light_perc" || layer === "drone"
        ? 0.25
        : layer === "ostinato_strings" || layer === "pizzicato"
        ? 0.5
        : 1.0;

    // Gentle phrase-level rubato (pushes slightly forward mid-phrase, relaxes at ends)
    const p = (t % phraseSec) / phraseSec;
    let rubatoSec = -Math.sin(2 * Math.PI * p) * Math.min(0.038, beatSec * 0.065);

    // Subtle ritardando approaching transition impacts or final cadence
    for (const impT of impactTimes) {
      const dist = impT - t;
      if (dist > 0 && dist <= beatSec * 2.5) {
        const u = 1 - dist / (beatSec * 2.5);
        rubatoSec += u * u * Math.min(0.075, beatSec * 0.12);
        break;
      }
    }
    const distToEnd = totalDuration - t;
    if (distToEnd > 0 && distToEnd <= barSec) {
      const u = 1 - distToEnd / barSec;
      rubatoSec += u * u * Math.min(0.11, beatSec * 0.16);
    }

    return rubatoSec * layerWeight * amount;
  };

  const humanizedNotes: ArrangedNote[] = score.notes.map((note) => {
    const jitterMax = getJitterMaxSec(note.layer) * amount;
    const triRand = rand() - rand();
    let timeOffset = triRand * jitterMax + computeExpressiveOffset(note.time, note.layer);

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

    // Style-aware Macro Phrasing Arc:
    // - Commercial: tight ±13% swell across 4 bars
    // - Classical / Cinematic: genuine pp -> ff breathing across 4-bar & 8-bar arches
    const phraseProgress = (note.time % phraseSec) / phraseSec;
    const longProgress = (note.time % longPhraseSec) / longPhraseSec;
    const arcTarget = isCommercial
      ? 0.91 + 0.13 * Math.sin(Math.PI * phraseProgress)
      : 0.72 +
        0.3 * Math.sin(Math.PI * phraseProgress) +
        0.16 * Math.sin(Math.PI * longProgress);
    const macroArc = 1 + (arcTarget - 1) * amount;

    // Smooth phrase arc: slight crescendo approaching transition impacts
    let arcBoost = 1.0;
    for (const impT of impactTimes) {
      const dist = impT - note.time;
      if (dist > 0 && dist <= barSec) {
        const swellDepth = isCommercial ? 0.12 : 0.22;
        arcBoost = 1.0 + (1 - dist / barSec) * swellDepth * amount;
        break;
      }
    }

    const accent =
      1 +
      (getBeatAccentMultiplier(
        note.beatPosition,
        beatsPerBar,
        score.plan.timeSignature
      ) -
        1) *
        amount;
    const velVariance = 1 + (rand() * 2 - 1) * (isCommercial ? 0.06 : 0.1) * amount;
    const finalVelocity = Math.max(
      0.08,
      Math.min(1.0, note.velocity * accent * macroArc * arcBoost * velVariance)
    );

    // Subtle fermata tail extension on final-bar sustained orchestral/piano notes
    const isFinalCadenceNote =
      !isCommercial &&
      totalDuration - note.time <= barSec &&
      note.duration >= beatSec * 1.2 &&
      (note.layer === "piano" ||
        note.layer === "cello" ||
        note.layer === "full_strings" ||
        note.layer === "choir" ||
        note.layer === "brass");
    const finalDuration = isFinalCadenceNote
      ? note.duration * (1 + 0.18 * amount)
      : note.duration;

    return {
      ...note,
      time: finalTime,
      duration: finalDuration,
      velocity: finalVelocity,
    };
  });

  return {
    ...score,
    notes: humanizedNotes.sort((a, b) => a.time - b.time),
  };
}
