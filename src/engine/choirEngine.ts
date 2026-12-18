import { Note } from "@tonaljs/tonal";
import type { ArrangedNote, ChoirStyleType, VocalGenderType } from "./types";

export interface VocalRegisterSpec {
  id: string;
  gender: "male" | "female";
  minMidi: number;
  maxMidi: number;
  tessitura: [number, number];
  vowel: "ooh" | "aah";
  role: string;
}

/**
 * 22 complete vocal register definitions (11 male + 11 female)
 * spanning Basso Profondo through Coloratura Soprano.
 */
export const VOCAL_REGISTERS: VocalRegisterSpec[] = [
  // Male (11)
  { id: "basso_profondo", gender: "male", minMidi: 36, maxMidi: 52, tessitura: [38, 48], vowel: "ooh", role: "Sub-bass foundation" },
  { id: "bass", gender: "male", minMidi: 40, maxMidi: 60, tessitura: [43, 55], vowel: "ooh", role: "Choral harmonic anchor" },
  { id: "bass_baritone", gender: "male", minMidi: 43, maxMidi: 64, tessitura: [46, 59], vowel: "aah", role: "Heroic low melody" },
  { id: "baritone", gender: "male", minMidi: 45, maxMidi: 65, tessitura: [48, 60], vowel: "aah", role: "War chant core" },
  { id: "tenor", gender: "male", minMidi: 48, maxMidi: 67, tessitura: [52, 64], vowel: "aah", role: "Lyrical high male" },
  { id: "dramatic_tenor", gender: "male", minMidi: 50, maxMidi: 69, tessitura: [54, 66], vowel: "aah", role: "Climax battle lead" },
  { id: "countertenor", gender: "male", minMidi: 55, maxMidi: 76, tessitura: [59, 71], vowel: "ooh", role: "Sacred eerie upper male" },
  { id: "male_unison_chant", gender: "male", minMidi: 40, maxMidi: 60, tessitura: [43, 55], vowel: "aah", role: "Octave war unison" },
  { id: "throat_drone", gender: "male", minMidi: 36, maxMidi: 48, tessitura: [38, 45], vowel: "ooh", role: "Nordic ritual drone" },
  { id: "low_male_whisper", gender: "male", minMidi: 43, maxMidi: 55, tessitura: [45, 52], vowel: "ooh", role: "Suspense rhythmic breath" },
  { id: "split_bass_fifth", gender: "male", minMidi: 38, maxMidi: 57, tessitura: [40, 52], vowel: "ooh", role: "Fifth-stacked foundation" },
  // Female (11)
  { id: "contralto", gender: "female", minMidi: 52, maxMidi: 72, tessitura: [55, 67], vowel: "ooh", role: "Warm dark lament" },
  { id: "alto", gender: "female", minMidi: 53, maxMidi: 74, tessitura: [57, 70], vowel: "ooh", role: "Inner harmonic bridge" },
  { id: "mezzo_soprano", gender: "female", minMidi: 57, maxMidi: 77, tessitura: [60, 72], vowel: "aah", role: "Expressive Eastern lead" },
  { id: "lyric_soprano", gender: "female", minMidi: 60, maxMidi: 81, tessitura: [64, 77], vowel: "aah", role: "Soaring emotional melody" },
  { id: "dramatic_soprano", gender: "female", minMidi: 59, maxMidi: 81, tessitura: [64, 79], vowel: "aah", role: "Operatic climax pierce" },
  { id: "coloratura_soprano", gender: "female", minMidi: 62, maxMidi: 84, tessitura: [67, 81], vowel: "aah", role: "High sacred ornament" },
  { id: "solo_soprano", gender: "female", minMidi: 62, maxMidi: 81, tessitura: [65, 78], vowel: "aah", role: "Isis-style solo lament" },
  { id: "female_unison_cry", gender: "female", minMidi: 60, maxMidi: 76, tessitura: [64, 74], vowel: "aah", role: "Unified bridge call" },
  { id: "treble_choir", gender: "female", minMidi: 57, maxMidi: 77, tessitura: [60, 74], vowel: "ooh", role: "Pure tragic elegy" },
  { id: "airy_female_hum", gender: "female", minMidi: 57, maxMidi: 72, tessitura: [60, 69], vowel: "ooh", role: "Closed intimate pad" },
  { id: "split_soprano_upper", gender: "female", minMidi: 64, maxMidi: 84, tessitura: [67, 80], vowel: "aah", role: "Wide heavenly divisi" },
];

/**
 * 22 Choir scales & maqamat (11 Eastern/Egyptian/Pharaonic + 11 World/Film modes).
 */
export const CHOIR_SCALES: Record<string, number[]> = {
  // Eastern / Arabic / Pharaonic (11)
  hijaz: [0, 1, 4, 5, 7, 8, 10],
  hijaz_kar: [0, 1, 4, 5, 7, 8, 11],
  nahawand: [0, 2, 3, 5, 7, 8, 11],
  kurd: [0, 1, 3, 5, 7, 8, 10],
  double_harmonic: [0, 1, 4, 5, 7, 8, 11],
  bayati: [0, 1, 3, 5, 7, 8, 10],
  saba: [0, 1, 3, 4, 7, 8, 10],
  rast: [0, 2, 4, 5, 7, 9, 10],
  sikah: [0, 1, 3, 5, 6, 8, 10],
  ajam: [0, 2, 4, 5, 7, 9, 11],
  nikriz: [0, 2, 3, 6, 7, 9, 10],
  // World / Film / Nordic (11)
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  phrygian_dominant: [0, 1, 4, 5, 7, 8, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
  harmonic_minor: [0, 2, 3, 5, 7, 8, 11],
  melodic_minor: [0, 2, 3, 5, 7, 9, 11],
  locrian: [0, 1, 3, 5, 6, 8, 10],
  hungarian_minor: [0, 2, 3, 6, 7, 8, 11],
  whole_tone: [0, 2, 4, 6, 8, 10],
  pentatonic_minor: [0, 3, 5, 7, 10],
};

function snapToConsonantChordTone(
  targetMidi: number,
  chordPcs: string[],
  scaleNotes: string[],
  minMidi = 36,
  maxMidi = 82
): number {
  const chordMods = new Set(
    chordPcs
      .map((pc) => Note.midi(`${pc}4`))
      .filter((m): m is number => m !== null)
      .map((m) => m % 12)
  );
  // First try exact chord tones near targetMidi (100% pure harmony)
  let best = targetMidi;
  let bestDist = Infinity;
  for (let oct = 2; oct <= 6; oct++) {
    for (const pc of chordPcs) {
      const m = Note.midi(`${pc}${oct}`);
      if (m === null || m < minMidi || m > maxMidi) continue;
      const d = Math.abs(m - targetMidi);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
  }
  if (bestDist <= 4) return best;
  // Fallback: scale tone guaranteed not to form a minor-2nd clash with any chord tone
  for (let oct = 2; oct <= 6; oct++) {
    for (const pc of scaleNotes) {
      const m = Note.midi(`${pc}${oct}`);
      if (m === null || m < minMidi || m > maxMidi) continue;
      const mod = m % 12;
      if (
        !chordMods.has(mod) &&
        (chordMods.has((mod + 1) % 12) || chordMods.has((mod + 11) % 12))
      ) {
        continue;
      }
      const d = Math.abs(m - targetMidi);
      if (d < bestDist) {
        bestDist = d;
        best = m;
      }
    }
  }
  return best;
}

export interface ChoirBarInput {
  bar: number;
  phrasePos: number;
  barStart: number;
  barDur: number;
  beatSec: number;
  maxBarRelease: number;
  isLastBar: boolean;
  energy: number;
  tension: number;
  satb: [number, number, number, number];
  scaleNotes: string[];
  chordPcs: string[];
  rootPc: string;
  choirStyle: ChoirStyleType;
  vocalGender: VocalGenderType;
  maqam?: string;
}

function noteAtScaleDegree(rootMidi: number, scale: number[], degree: number): number {
  const len = scale.length;
  const oct = Math.floor(degree / len);
  const idx = ((degree % len) + len) % len;
  return rootMidi + oct * 12 + scale[idx];
}

/**
 * Generate expressive, moving, register-aware choral performances (replaces static whole-bar chords).
 */
export function generateChoirBarNotes(input: ChoirBarInput): ArrangedNote[] {
  const {
    bar,
    phrasePos,
    barStart,
    barDur,
    beatSec,
    maxBarRelease,
    isLastBar,
    energy,
    tension,
    satb,
    scaleNotes,
    chordPcs,
    rootPc,
    choirStyle,
    vocalGender,
  } = input;

  const out: ArrangedNote[] = [];
  const rootBase = Note.midi(`${rootPc}3`) ?? 50;
  const safeChordPcs = chordPcs.length > 0 ? chordPcs : [rootPc];
  const activeScale =
    (input.maqam && CHOIR_SCALES[input.maqam]) ||
    (choirStyle === "eastern"
      ? CHOIR_SCALES.nahawand
      : choirStyle === "viking_war"
      ? CHOIR_SCALES.dorian
      : choirStyle === "whisper"
      ? CHOIR_SCALES.phrygian
      : CHOIR_SCALES.aeolian);

  const pushVoice = (
    midi: number,
    startBeat: number,
    durSec: number,
    vel: number,
    variant: "primary" | "secondary",
    staggerSec = 0
  ) => {
    const t = barStart + startBeat * beatSec + staggerSec;
    if (t >= barStart + maxBarRelease) return;
    const clampedDur = Math.max(0.18, Math.min(durSec, barStart + maxBarRelease * 0.92 - t));
    out.push({
      layer: "choir",
      note: Note.fromMidi(Math.max(36, Math.min(84, midi))) || "C4",
      time: t,
      duration: clampedDur,
      velocity: Math.max(0.12, Math.min(1.0, vel)),
      beatPosition: startBeat,
      instrumentVariant: variant,
    });
  };

  // Determine active genders for Call & Response, Male-only, Female-only, or Mixed
  const isFemaleTurn =
    vocalGender === "female_only" ||
    (vocalGender === "call_response" && phrasePos >= 2);
  const isMaleTurn =
    vocalGender === "male_only" ||
    (vocalGender === "call_response" && phrasePos < 2);
  const useBoth = vocalGender === "mixed";

  const [bass, tenor, alto, soprano] = satb;
  const defaultVariant: "primary" | "secondary" = energy < 0.42 ? "secondary" : "primary";

  // 1. VIKING WAR / CHANT: rhythmic organum fifths/octaves + moving modal chant melody
  if (!isLastBar && (choirStyle === "viking_war" || choirStyle === "chant")) {
    const hits = energy >= 0.7 ? [0, 1, 2, 2.5, 3] : [0, 1.5, 2.5];
    const chantDegrees =
      phrasePos === 0
        ? [0, 0, 2, 1, 0]
        : phrasePos === 1
        ? [0, 2, 3, 2, 1]
        : phrasePos === 2
        ? [4, 3, 2, 1, 0]
        : [2, 1, 0, -1, 0];

    // Sustained low male organum foundation
    if (useBoth || isMaleTurn) {
      const lowRoot = Math.max(36, Math.min(50, bass));
      pushVoice(lowRoot, 0, barDur * 1.02, 0.56 + energy * 0.28, "secondary", 0);
      pushVoice(lowRoot + 7, 0, barDur * 0.98, 0.46 + energy * 0.26, "primary", 0.018);
    }

    // Driving accented war-chant melodic movement (snapped strictly to consonant chord tones)
    hits.forEach((b, idx) => {
      const deg = chantDegrees[idx % chantDegrees.length];
      const maleTarget = noteAtScaleDegree(rootBase, activeScale, deg);
      const maleLead = snapToConsonantChordTone(maleTarget, safeChordPcs, scaleNotes, 43, 64);
      const femaleLead = snapToConsonantChordTone(maleTarget + 12, safeChordPcs, scaleNotes, 60, 79);
      const vel = (b === 0 ? 0.82 : 0.68) * (0.72 + energy * 0.28);
      const hitDur = beatSec * (choirStyle === "chant" ? 0.72 : 0.92);

      if (useBoth || isMaleTurn) {
        pushVoice(maleLead, b, hitDur, vel, energy >= 0.5 ? "primary" : "secondary", 0.012);
      }
      if ((useBoth && energy >= 0.45) || isFemaleTurn) {
        pushVoice(femaleLead, b, hitDur, vel * 0.96, "primary", 0.022);
      }
    });

    // High soprano octave soar on climax bars
    if (energy >= 0.82 && (useBoth || isFemaleTurn)) {
      pushVoice(
        Math.min(81, soprano),
        0,
        barDur * 1.04,
        0.72 + energy * 0.2,
        "primary",
        0.03
      );
    }
    return out;
  }

  // 2. EASTERN / LYRICAL SAYR: strictly consonant chord-locked solo & pad (zero minor-2nd clashes)
  if (!isLastBar && choirStyle === "eastern") {
    const isSoloBar = phrasePos === 2;
    const padDuck = isSoloBar ? 0.68 : 1.0;

    if (useBoth || isMaleTurn) {
      pushVoice(bass, 0, barDur * 0.9, (0.48 + energy * 0.22) * padDuck, "secondary", 0);
      pushVoice(bass + 7, 0, barDur * 0.86, (0.34 + energy * 0.18) * padDuck, "secondary", 0.01);
    }

    if (phrasePos === 0) {
      // Bar 0 (Qarar): anchor warmly with clean space before Bar 1
      if (useBoth || isFemaleTurn) {
        pushVoice(alto, 0, barDur * 0.88, 0.42 + energy * 0.22, "secondary", 0.012);
        pushVoice(tenor, 0, barDur * 0.88, 0.36 + energy * 0.2, "secondary", 0.008);
      }
      return out;
    }

    if (phrasePos === 1) {
      // Bar 1 (Kashf): clean separated stepwise notes (no smearing across beats)
      const rawDegs = [0, 2, 4, 2];
      const beats = [0, 1.0, 2.0, 3.0];
      beats.forEach((b, i) => {
        const target = noteAtScaleDegree(rootBase + 12, activeScale, rawDegs[i]);
        const m = snapToConsonantChordTone(target, safeChordPcs, scaleNotes, 57, 77);
        pushVoice(m, b, beatSec * 0.84, 0.56 + energy * 0.22, "primary", 0.008);
      });
      return out;
    }

    if (isSoloBar) {
      // Bar 2 (Tahliq): soaring solo soprano with clear breath between notes
      const soloDeg = [4, 7, 5, 4];
      const soloBeats = [0, 1.0, 2.25, 3.0];
      soloBeats.forEach((b, i) => {
        const target = noteAtScaleDegree(rootBase + 12, activeScale, soloDeg[i]);
        const m = snapToConsonantChordTone(target, safeChordPcs, scaleNotes, 64, 81);
        pushVoice(
          m,
          b,
          i === 1 ? beatSec * 1.08 : beatSec * 0.72,
          Math.min(0.95, (i === 1 ? 0.82 : 0.7) + energy * 0.14),
          "primary",
          0.01
        );
      });
      return out;
    }

    // Bar 3 (Qafleh): clean descending cadence resolving before next bar
    const qaflehDeg = [4, 2, 0];
    const qaflehBeats = [0, 1.5, 2.75];
    qaflehBeats.forEach((b, i) => {
      const target = noteAtScaleDegree(rootBase + 12, activeScale, qaflehDeg[i]);
      const m = snapToConsonantChordTone(target, safeChordPcs, scaleNotes, 57, 76);
      pushVoice(m, b, beatSec * 0.92, (0.58 - i * 0.06) + energy * 0.2, i === 2 ? "secondary" : "primary", 0.008);
    });
    return out;
  }

  // 3. WHISPER / THRILLER: eerie close-interval minor-second tension cluster
  if (choirStyle === "whisper") {
    pushVoice(tenor, 0, barDur * 1.02, 0.3 + energy * 0.24, "secondary", 0);
    if (tension >= 0.65) {
      pushVoice(tenor + 1, 0.25, barDur * 0.9, 0.26 + energy * 0.2, "secondary", 0.025);
    }
    if (useBoth || isFemaleTurn) {
      pushVoice(alto, 0.5, barDur * 0.85, 0.32 + energy * 0.22, "secondary", 0.03);
    }
    return out;
  }

  // 4. EPIC SATB / SACRED: pyramid staggered entry + moving upper voice + climax octave doubling
  const pool: Array<{ midi: number; gender: "male" | "female"; idx: number }> = (
    [
      { midi: bass, gender: "male" as const, idx: 0 },
      { midi: tenor, gender: "male" as const, idx: 1 },
      { midi: alto, gender: "female" as const, idx: 2 },
      { midi: soprano, gender: "female" as const, idx: 3 },
    ]
  ).filter((v) => {
    if (vocalGender === "male_only") return v.gender === "male";
    if (vocalGender === "female_only") return v.gender === "female";
    if (vocalGender === "call_response") {
      return isFemaleTurn ? v.gender === "female" : v.gender === "male";
    }
    if (energy < 0.3 && v.idx === 3) return false;
    return true;
  });

  pool.forEach((v) => {
    const stagger = v.idx * 0.022;
    const isMovingLead = v.idx === 3 && !isLastBar && bar % 2 === 1;
    if (isMovingLead) {
      // Subtle expressive 2-note sigh/lift inside the bar for living vocal motion
      pushVoice(v.midi, 0, barDur * 0.52, 0.5 + energy * 0.34, defaultVariant, stagger);
      pushVoice(
        Math.min(81, v.midi + (tension > 0.6 ? -1 : 2)),
        2.0,
        barDur * 0.54,
        0.54 + energy * 0.34,
        "primary",
        stagger
      );
    } else {
      pushVoice(
        v.midi,
        0,
        isLastBar ? barDur * 1.08 : barDur * 1.04,
        (v.idx === 3 ? 0.5 : 0.44) + energy * 0.34,
        defaultVariant,
        stagger
      );
    }
  });

  // Octave doubling on climax for monumental choral power
  if (energy >= 0.8 && !isLastBar && (useBoth || isMaleTurn)) {
    pushVoice(Math.min(72, soprano - 12), 0, barDur * 1.02, 0.58 + energy * 0.25, "primary", 0.035);
  }

  return out;
}
