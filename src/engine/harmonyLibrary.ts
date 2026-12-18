import { Chord, Note, Progression } from "@tonaljs/tonal";
import type { MoodType, MotionType } from "./types";

export type EasternMaqam =
  | "hijaz"
  | "nahawand"
  | "kurd"
  | "double_harmonic";

/**
 * 12-TET compatible Eastern / Egyptian / Pharaohs-inspired modal intervals (semitones from tonic)
 * for clean orchestral rendering in smplr without detuning artifacts.
 */
export const MAQAM_INTERVALS: Record<EasternMaqam, number[]> = {
  hijaz: [0, 1, 4, 5, 7, 8, 10], // Phrygian dominant (dramatic Middle Eastern color)
  nahawand: [0, 2, 3, 5, 7, 8, 11], // Harmonic minor (lyrical Egyptian drama)
  kurd: [0, 1, 3, 5, 7, 8, 10], // Phrygian (modern moody Egyptian cinema)
  double_harmonic: [0, 1, 4, 5, 7, 8, 11], // Byzantine / ancient monumental scale
};

/**
 * Resolve an Eastern maqam + tonic into pitch-class note names.
 */
export function resolveMaqamScale(maqam: EasternMaqam, tonic = "D"): string[] {
  const rootMidi = Note.midi(`${tonic.replace(/m(aj)?$/i, "") || "D"}4`) ?? 62;
  return MAQAM_INTERVALS[maqam].map((semi) =>
    Note.pitchClass(Note.fromMidi(rootMidi + semi) || tonic)
  );
}

/**
 * Compute a secondary dominant (V/target) or dramatic borrowed chord before phrase peaks.
 * Returns null if no harmonic substitution is needed.
 */
export function getSecondaryDominant(targetChordSymbol: string): string | null {
  const parsed = Chord.get(targetChordSymbol);
  if (parsed.empty || !parsed.tonic) return null;
  const targetMidi = Note.midi(`${parsed.tonic}4`);
  if (targetMidi === null) return null;
  const domPc = Note.pitchClass(Note.fromMidi(targetMidi + 7) || "G");
  return `${domPc}7`;
}

/**
 * Decide whether a bar should sustain a tonic pedal point in the bass for suspense/tension.
 */
export function shouldHoldPedalPoint(
  mood: MoodType,
  barIndex: number,
  tension: number
): boolean {
  if (mood === "uplifting_motion") return false;
  return tension >= 0.55 && barIndex % 4 < 3;
}

/**
 * Optional quarter-tone detune offsets (in cents) for authentic Egyptian/Arabic monophonic leads
 * (woodwinds / solo cello only — do not apply to polyphonic piano/strings chords).
 */
export const MICROTONAL_MAQAM_DETUNE_CENTS: Record<
  "bayati" | "rast" | "saba",
  Record<number, number>
> = {
  bayati: { 2: -50 }, // Neutral second (half-flat)
  rast: { 3: -50, 10: -50 }, // Neutral third & neutral seventh
  saba: { 2: -50, 4: -100 }, // Iconic sorrowful Saba inflection
};

/**
 * Transpose a chord symbol by `semitones` (used for chromatic mediant / climax modulations).
 */
export function modulateChordSymbol(chordSymbol: string, semitones: number): string {
  if (semitones === 0) return chordSymbol;
  const parsed = Chord.get(chordSymbol);
  if (parsed.empty || !parsed.tonic) return chordSymbol;
  const rootMidi = Note.midi(`${parsed.tonic}4`);
  if (rootMidi === null) return chordSymbol;
  const nextPc = Note.pitchClass(Note.fromMidi(rootMidi + semitones) || parsed.tonic);
  const suffix = chordSymbol.slice(parsed.tonic.length);
  return `${nextPc}${suffix}`;
}

/**
 * Return a Neapolitan major chord (bII) relative to the tonic for dramatic pre-dominant color.
 */
export function getNeapolitanChord(tonicPc: string): string {
  const clean = tonicPc.replace(/(m|min|maj|7|dim|aug).*$/i, "") || "C";
  const midi = Note.midi(`${clean}4`) ?? 60;
  return Note.pitchClass(Note.fromMidi(midi + 1) || "Db");
}

/**
 * Return a tasteful modulation shift (in semitones) for arch_build climaxes.
 */
export function getModulationOffset(
  form: string | undefined,
  barIndex: number,
  totalBars: number
): number {
  if (form !== "arch_build" || totalBars < 12) return 0;
  const progress = barIndex / totalBars;
  // Brief +2 semitone heroic lift inside the climax window (65%..85%), resolving back at the end
  if (progress >= 0.65 && progress < 0.85) return 2;
  return 0;
}

export interface ProgressionTemplate {
  name: string;
  numerals: string[];
  tags: string[];
}

export interface AccompanimentStep {
  beat: number;
  voiceIndex: number; // 0 = bass/root, 1 = low-mid, 2 = mid, 3 = top
  durBeats: number;
  velScale: number;
}

/**
 * Curated progression bank inspired by Chordonomicon, free-midi-chords, and cinematic scoring.
 */
export const MOOD_PROGRESSIONS: Record<MoodType, ProgressionTemplate[]> = {
  suspense: [
    { name: "Aeolian Tension", numerals: ["Im", "bVI", "IVm", "V7"], tags: ["minor", "mystery"] },
    { name: "Phrygian Shadow", numerals: ["Im", "bII", "Im", "V"], tags: ["dark", "phrygian"] },
    { name: "Half-Cadence Pulse", numerals: ["Im", "IVm", "bVI", "V"], tags: ["tense"] },
  ],
  drama: [
    { name: "Andalusian Descent", numerals: ["Im", "bVII", "bVI", "V7"], tags: ["dramatic", "classic"] },
    { name: "Noble Minor", numerals: ["Im", "bIII", "bVII", "IVm"], tags: ["emotional", "wide"] },
    { name: "Bittersweet Lift", numerals: ["Im", "bVI", "bIII", "IVm"], tags: ["lyrical"] },
  ],
  epic_action: [
    { name: "Anthemic Minor", numerals: ["Im", "bVI", "bIII", "bVII"], tags: ["epic", "trailer"] },
    { name: "Driving Aeolian", numerals: ["Im", "bVII", "bVI", "bVII"], tags: ["action", "loop"] },
    { name: "Heroic Lift", numerals: ["Im", "IVm", "bVI", "bVII"], tags: ["heroic"] },
  ],
  suspense_to_epic: [
    { name: "Rising Resolve", numerals: ["Im", "bVI", "bIII", "V7"], tags: ["build", "climax"] },
    { name: "Dorian Awakening", numerals: ["Im", "IIm", "bVI", "V"], tags: ["cinematic"] },
  ],
  dark_tension: [
    { name: "Phrygian Dread", numerals: ["Im", "bII", "bVI", "V"], tags: ["horror", "thriller"] },
    { name: "Neapolitan Pulse", numerals: ["Im", "IVm", "bII", "V7"], tags: ["dark", "noir"] },
  ],
  uplifting_motion: [
    { name: "Modern Commercial", numerals: ["I", "V", "VIm", "IV"], tags: ["pop", "tech"] },
    { name: "Lydian Horizon", numerals: ["IV", "I", "V", "VIm"], tags: ["bright", "open"] },
    { name: "Warm Editorial", numerals: ["I", "IIIm", "VIm", "IV"], tags: ["indie", "warm"] },
  ],
};

/**
 * Resolve a mood + key into concrete chord symbols using @tonaljs/tonal.
 */
export function generateProgressionForMood(
  mood: MoodType,
  keyStr: string,
  variantIndex = 0
): string[] {
  const templates = MOOD_PROGRESSIONS[mood] ?? MOOD_PROGRESSIONS.drama;
  const template = templates[Math.abs(variantIndex) % templates.length];
  const tonic = keyStr.replace(/m(aj)?$/i, "") || "C";
  const chords = Progression.fromRomanNumerals(tonic, template.numerals);
  return chords.map((c, idx) => (c && c.length > 0 ? c : template.numerals[idx]));
}

/**
 * Apply tasteful harmonic coloring (add9, sus4, 7th) based on tension & phrase position
 * (inspired by AccoMontage2 & Chordonomicon).
 */
export function colorizeChord(
  chordSymbol: string,
  barIndex: number,
  tension: number,
  energy: number
): string {
  const parsed = Chord.get(chordSymbol);
  if (parsed.empty || !parsed.tonic) return chordSymbol;

  const isPhraseEnd = barIndex % 4 === 3;
  // Already has extensions (7, 9, sus, dim, aug) -> keep as is
  if (/[0-9]|sus|dim|aug|add/i.test(chordSymbol)) {
    return chordSymbol;
  }

  // At phrase endings with high tension, turn major triad into dominant 7th or sus4
  if (isPhraseEnd && tension >= 0.68) {
    if (parsed.quality === "Major") {
      return `${parsed.tonic}7`;
    }
    if (parsed.quality === "Minor") {
      return `${parsed.tonic}m7`;
    }
  }

  // Warm lush add9 on sustained / lyrical mid-energy sections
  if (!isPhraseEnd && tension <= 0.45 && energy >= 0.35 && energy <= 0.78) {
    if (parsed.quality === "Major") return `${parsed.tonic}add9`;
    if (parsed.quality === "Minor") return `${parsed.tonic}madd9`;
  }

  return chordSymbol;
}

/**
 * Quantized accompaniment voicing patterns (inspired by AccoMontage2 note matrices).
 * Generates varied arpeggio / broken-chord / pulse figures across 4 beats.
 */
export function getAccompanimentPattern(
  motion: MotionType,
  isCommercial: boolean,
  barIndex: number
): AccompanimentStep[] {
  if (motion === "static") {
    return [
      { beat: 0, voiceIndex: 0, durBeats: 3.8, velScale: 0.9 },
      { beat: 0.02, voiceIndex: 1, durBeats: 3.8, velScale: 0.78 },
      { beat: 0.04, voiceIndex: 2, durBeats: 3.8, velScale: 0.75 },
    ];
  }

  if (motion === "flowing") {
    // Broken Alberti / cinematic harp-piano wave (8th notes)
    const pattern =
      barIndex % 2 === 0
        ? [0, 1, 2, 3, 2, 1, 2, 3]
        : [0, 2, 1, 3, 2, 3, 1, 2];
    return pattern.map((voiceIndex, i) => ({
      beat: i * 0.5,
      voiceIndex,
      durBeats: 0.65,
      velScale: i === 0 ? 1.0 : i % 2 === 0 ? 0.84 : 0.72,
    }));
  }

  if (motion === "pulse") {
    if (isCommercial) {
      // Syncopated modern pop/tech piano pulse
      return [
        { beat: 0, voiceIndex: 0, durBeats: 1.4, velScale: 1.0 },
        { beat: 0, voiceIndex: 2, durBeats: 0.6, velScale: 0.85 },
        { beat: 0.75, voiceIndex: 1, durBeats: 0.6, velScale: 0.76 },
        { beat: 1.5, voiceIndex: 2, durBeats: 0.8, velScale: 0.88 },
        { beat: 2.5, voiceIndex: 1, durBeats: 0.6, velScale: 0.74 },
        { beat: 3.0, voiceIndex: 3, durBeats: 0.8, velScale: 0.86 },
      ];
    }
    return [0, 1, 2, 3].map((beat) => ({
      beat,
      voiceIndex: beat % 3,
      durBeats: 0.85,
      velScale: beat === 0 ? 0.96 : 0.78,
    }));
  }

  // driving
  const drivingOrder = [0, 2, 1, 2, 3, 2, 1, 2];
  return drivingOrder.map((voiceIndex, i) => ({
    beat: i * 0.5,
    voiceIndex,
    durBeats: 0.42,
    velScale: i % 4 === 0 ? 1.0 : 0.8,
  }));
}
