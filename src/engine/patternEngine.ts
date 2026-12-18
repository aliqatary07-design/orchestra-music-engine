import type { MotionType } from "./types";

export interface PatternHit {
  beat: number;
  durBeats: number;
  accent: number;
}

export interface MotifStep {
  beat: number;
  degreeOffset: number;
  durBeats: number;
  accent: number;
}

export type MotifTransform = "original" | "sequence_up" | "sequence_down" | "invert" | "cadence";

/**
 * Classical gap-fill melodic motif: expressive upward leap followed by stepwise descending resolution.
 */
export function generateGapFillMotif(leapDegrees = 4): MotifStep[] {
  return [
    { beat: 0, degreeOffset: 0, durBeats: 1.0, accent: 0.96 },
    { beat: 1.0, degreeOffset: leapDegrees, durBeats: 1.2, accent: 1.0 },
    { beat: 2.25, degreeOffset: leapDegrees - 1, durBeats: 0.5, accent: 0.84 },
    { beat: 2.75, degreeOffset: Math.max(1, leapDegrees - 2), durBeats: 0.5, accent: 0.78 },
    { beat: 3.25, degreeOffset: Math.max(0, leapDegrees - 3), durBeats: 0.7, accent: 0.74 },
  ];
}

/**
 * Dramatic "pianto" (weeping sigh) motif inspired by Mozart's Lacrimosa and romantic film drama:
 * rising minor breath followed by descending stepwise sigh and silence.
 */
export function generatePiantoMotif(): MotifStep[] {
  return [
    { beat: 0, degreeOffset: 2, durBeats: 1.25, accent: 0.94 },
    { beat: 1.25, degreeOffset: 1, durBeats: 1.0, accent: 0.78 },
    { beat: 2.75, degreeOffset: 0, durBeats: 1.15, accent: 0.7 },
  ];
}

/**
 * Bjorklund Euclidean rhythm generator (inspired by Strudel / TidalCycles).
 * Distributes `pulses` as evenly as possible across `steps`, with optional step rotation.
 */
export function euclideanSteps(pulses: number, steps: number, rotation = 0): boolean[] {
  const k = Math.max(0, Math.min(steps, Math.round(pulses)));
  const n = Math.max(1, Math.round(steps));
  if (k === 0) return Array(n).fill(false);
  if (k === n) return Array(n).fill(true);

  let pattern: number[][] = Array.from({ length: k }, () => [1]);
  let remainder: number[][] = Array.from({ length: n - k }, () => [0]);

  while (remainder.length > 1) {
    const nextPattern: number[][] = [];
    const minLen = Math.min(pattern.length, remainder.length);
    for (let i = 0; i < minLen; i++) {
      nextPattern.push([...pattern[i], ...remainder[i]]);
    }
    const leftoverPattern = pattern.slice(minLen);
    const leftoverRemainder = remainder.slice(minLen);
    pattern = nextPattern;
    remainder = leftoverPattern.length > 0 ? leftoverPattern : leftoverRemainder;
    if (remainder.length === 0) break;
  }

  const flat = [...pattern.flat(), ...remainder.flat()].slice(0, n);
  const rot = ((rotation % n) + n) % n;
  return flat.map((_, i) => flat[(i - rot + n) % n] === 1);
}

/**
 * Parse a Scribbletune-style pattern string into beat-aligned hits.
 * - `x`: accented hit (1.0)
 * - `o`: ghost/soft hit (0.58)
 * - `.` or `-`: rest
 * - `_`: extend previous hit duration
 */
export function parsePattern(patternStr: string, totalBeats = 4): PatternHit[] {
  const chars = patternStr.replace(/\s+/g, "").split("");
  if (chars.length === 0) return [];
  const stepBeats = totalBeats / chars.length;
  const hits: PatternHit[] = [];

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === "x" || ch === "X" || ch === "o" || ch === "O") {
      let span = 1;
      while (i + span < chars.length && chars[i + span] === "_") {
        span++;
      }
      hits.push({
        beat: i * stepBeats,
        durBeats: Math.max(0.12, span * stepBeats * 0.88),
        accent: ch === "x" || ch === "X" ? 1.0 : 0.58,
      });
    }
  }
  return hits;
}

/**
 * Convert boolean Euclidean steps into beat-aligned PatternHits.
 */
export function euclideanToHits(
  pulses: number,
  steps: number,
  totalBeats = 4,
  rotation = 0,
  downbeatBoost = 1.08
): PatternHit[] {
  const bools = euclideanSteps(pulses, steps, rotation);
  const stepBeats = totalBeats / steps;
  const hits: PatternHit[] = [];

  for (let i = 0; i < bools.length; i++) {
    if (!bools[i]) continue;
    const beat = i * stepBeats;
    const isStrongBeat = Math.abs(beat % 1) < 0.05;
    hits.push({
      beat,
      durBeats: stepBeats * 0.82,
      accent: i === 0 ? downbeatBoost : isStrongBeat ? 0.92 : 0.72,
    });
  }
  return hits;
}

/**
 * Transform a melodic motif for 4-bar A-A'-B-A'' phrase development (inspired by Abundant Music).
 */
export function transformMotif(
  motif: MotifStep[],
  transform: MotifTransform
): MotifStep[] {
  if (transform === "original") return motif;

  const anchor = motif[0]?.degreeOffset ?? 0;

  return motif.map((step, idx) => {
    switch (transform) {
      case "sequence_up":
        return {
          ...step,
          degreeOffset: step.degreeOffset + 1,
        };
      case "sequence_down":
        return {
          ...step,
          degreeOffset: step.degreeOffset - 1,
        };
      case "invert":
        return {
          ...step,
          degreeOffset: anchor - (step.degreeOffset - anchor),
        };
      case "cadence": {
        const isLast = idx === motif.length - 1;
        return {
          ...step,
          degreeOffset: isLast ? 0 : step.degreeOffset,
          durBeats: isLast ? Math.max(step.durBeats, 1.0) : step.durBeats,
          accent: isLast ? Math.min(1.0, step.accent * 1.06) : step.accent,
        };
      }
    }
  });
}

/**
 * Select the A-A'-B-A'' motif transformation for a given bar within a 4-bar phrase.
 */
export function getPhraseMotif(
  baseMotif: MotifStep[],
  barIndex: number,
  energy: number
): MotifStep[] {
  const posInPhrase = barIndex % 4;
  switch (posInPhrase) {
    case 0:
      return baseMotif;
    case 1:
      return transformMotif(baseMotif, energy >= 0.55 ? "sequence_up" : "sequence_down");
    case 2:
      return transformMotif(baseMotif, "invert");
    case 3:
      return transformMotif(baseMotif, "cadence");
    default:
      return baseMotif;
  }
}

/**
 * Generate rhythmic ostinato subdivisions using Euclidean & pattern-based grids.
 */
export function getOstinatoPattern(
  motion: MotionType,
  energy: number,
  barIndex: number
): PatternHit[] {
  if (motion === "static") {
    return parsePattern("x...o...", 4);
  }
  if (motion === "flowing") {
    return parsePattern("x.o.x.o.x.o.x.o.", 4);
  }
  if (motion === "pulse") {
    // Alternate between straight 8ths and Euclidean E(5,8) cinematic pulse on odd bars
    if (energy > 0.6 && barIndex % 2 === 1) {
      return euclideanToHits(5, 8, 4, 0, 1.05);
    }
    return parsePattern("x.o.x.o.", 4);
  }
  // driving
  if (energy > 0.72) {
    // High-energy 16th drive with Euclidean accents E(7,16) layered feel
    return parsePattern("xoooxoooxoooxooo", 4);
  }
  return euclideanToHits(6, 16, 4, barIndex % 2 === 1 ? 1 : 0, 1.08);
}

/**
 * Generate varied light percussion patterns (hats, shakers, rim/claps) using Euclidean & DSL patterns.
 */
export function getLightPercPatterns(
  motion: MotionType,
  energy: number,
  isCommercial: boolean,
  barIndex: number
): { hats: PatternHit[]; accents: PatternHit[] } {
  if (motion === "static") {
    return {
      hats: parsePattern("o.......o.......", 4),
      accents: [],
    };
  }

  if (isCommercial) {
    const hats =
      energy > 0.65
        ? parsePattern("x.o.x.o.x.o.x.o.", 4)
        : euclideanToHits(5, 8, 4, barIndex % 2, 0.95);
    const accents =
      energy > 0.45
        ? parsePattern("....x.......x..o", 4)
        : parsePattern("....o.......o...", 4);
    return { hats, accents };
  }

  // Cinematic / orchestral light perc
  const hats =
    motion === "driving"
      ? euclideanToHits(7, 16, 4, 0, 0.95)
      : euclideanToHits(3, 8, 4, 0, 0.9);
  const accents =
    energy > 0.55 ? parsePattern("....o.......x...", 4) : parsePattern("........o.......", 4);
  return { hats, accents };
}

export type EasternRhythmName = "maqsum" | "saidi" | "ayoub" | "samai_10_8";

/**
 * Refined Eastern / Egyptian rhythmic cycles (dum = low frame/timpani/kick, tek = crisp accent).
 */
export function getEasternRhythmPattern(
  rhythm: EasternRhythmName
): { low: PatternHit[]; high: PatternHit[] } {
  switch (rhythm) {
    case "maqsum":
      // D - T - - T D - T - (4/4 equivalent: beats 0, 0.5, 1.5, 2, 3)
      return {
        low: parsePattern("x...o...", 4),
        high: parsePattern("..x...x.....x...", 4),
      };
    case "saidi":
      // D T - D D - T - (monumental Upper-Egyptian / epic historical pulse)
      return {
        low: parsePattern("x...x.x.", 4),
        high: parsePattern("..x.........x...", 4),
      };
    case "ayoub":
      // D - - D T - (driving psychological suspense / Zar trance feel)
      return {
        low: parsePattern("x..o..x..o..", 4),
        high: parsePattern("....x.....x.", 4),
      };
    case "samai_10_8":
      // Classical 10/8 Sama'i: D - - T - D D T - -
      return {
        low: parsePattern("x....xx...", 5),
        high: parsePattern("...x...x..", 5),
      };
  }
}

/**
 * Return beats per bar for supported time signatures.
 */
export function getBeatsPerBar(timeSignature?: string): number {
  switch (timeSignature) {
    case "3/4":
      return 3;
    case "6/8":
      return 3;
    case "5/4":
      return 5;
    case "10/8":
      return 5;
    default:
      return 4;
  }
}

/**
 * Return primary/secondary metric accent beat positions for compound and odd meters.
 */
export function getCompoundBeatAccents(timeSignature?: string): {
  strong: number[];
  secondary: number[];
} {
  switch (timeSignature) {
    case "3/4":
      return { strong: [0], secondary: [1] };
    case "6/8":
      return { strong: [0], secondary: [1.5] };
    case "5/4":
      return { strong: [0], secondary: [3] };
    case "10/8":
      return { strong: [0], secondary: [1.5, 2.5, 3.5] };
    default:
      return { strong: [0], secondary: [2] };
  }
}

/**
 * Generate a staggered canon/fugato imitation entry from a base motif.
 */
export function createCanonEntry(
  motif: MotifStep[],
  delayBeats = 2,
  degreeShift = 0
): MotifStep[] {
  return motif.map((step) => ({
    beat: step.beat + delayBeats,
    degreeOffset: step.degreeOffset + degreeShift,
    durBeats: step.durBeats,
    accent: Math.max(0.45, step.accent * 0.88),
  }));
}

/**
 * Detect disallowed parallel fifths (7 semitones) or octaves/unisons (0 semitones) between two voices.
 */
export function hasParallelFifthOrOctave(
  prevA: number,
  nextA: number,
  prevB: number,
  nextB: number
): boolean {
  const stepA = nextA - prevA;
  const stepB = nextB - prevB;
  if (stepA === 0 || stepA !== stepB) return false;
  const interval = Math.abs(nextB - nextA) % 12;
  return interval === 0 || interval === 7;
}

/**
 * Prepend a subtle lyrical grace-note ornament (Eastern ney/rababa or classical appoggiatura).
 */
export function applyGraceNoteOrnament(
  steps: MotifStep[],
  leadBeats = 0.14
): MotifStep[] {
  if (steps.length === 0) return steps;
  const first = steps[0];
  if (first.beat < leadBeats) return steps;
  return [
    {
      beat: Math.max(0, first.beat - leadBeats),
      degreeOffset: first.degreeOffset + 1,
      durBeats: leadBeats * 0.9,
      accent: first.accent * 0.62,
    },
    ...steps,
  ];
}
