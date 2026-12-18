import { Chord, Note, Scale } from "@tonaljs/tonal";
import { generateChoirBarNotes } from "./choirEngine";
import {
  colorizeChord,
  getAccompanimentPattern,
  getModulationOffset,
  getNeapolitanChord,
  getSecondaryDominant,
  modulateChordSymbol,
  resolveMaqamScale,
} from "./harmonyLibrary";
import {
  createCanonEntry,
  generateGapFillMotif,
  generatePiantoMotif,
  getBeatsPerBar,
  getEasternRhythmPattern,
  getLightPercPatterns,
  getOstinatoPattern,
  getPhraseMotif,
  type MotifStep,
} from "./patternEngine";
import {
  ALL_LAYERS,
  type ArrangedNote,
  type ArrangedScore,
  type LayerEnvelopePoint,
  type LayerName,
  type MotionType,
  type ScorePlan,
  type TimelineSection,
  type TransitionEvent,
} from "./types";

function createSeededRandom(seed: number): () => number {
  let state = (seed >>> 0) || 1337;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function resolveScaleNotes(keyStr: string): string[] {
  const trimmed = keyStr.trim();
  const isMinor = /m(in)?$/i.test(trimmed) && !/maj/i.test(trimmed);
  const tonic = trimmed.replace(/(maj|min|m)$/i, "") || "C";
  const scaleName = `${tonic} ${isMinor ? "minor" : "major"}`;
  const scale = Scale.get(scaleName);
  if (scale.notes.length >= 5) return scale.notes;
  return Scale.get("C minor").notes;
}

function parseChord(
  symbol: string,
  fallbackKey: string
): { root: string; pitchClasses: string[] } {
  const info = Chord.get(symbol);
  if (info.notes.length >= 2 && info.tonic) {
    return { root: info.tonic, pitchClasses: info.notes };
  }
  const scaleNotes = resolveScaleNotes(fallbackKey);
  return {
    root: scaleNotes[0] || "C",
    pitchClasses: [scaleNotes[0] || "C", scaleNotes[2] || "Eb", scaleNotes[4] || "G"],
  };
}

function toMidi(pitchClass: string, octave: number): number {
  const m = Note.midi(`${pitchClass}${octave}`);
  return m ?? 60;
}

/**
 * Smooth voice-leading within [minMidi, maxMidi] minimizing total semitone jump.
 */
function voiceLeadChord(
  pitchClasses: string[],
  prevVoicing: number[] | null,
  minMidi: number,
  maxMidi: number,
  voiceCount = 3
): number[] {
  const pcs = pitchClasses.slice(0, Math.max(3, pitchClasses.length));
  while (pcs.length < voiceCount) {
    pcs.push(pcs[0]);
  }

  const candidatesPerPc: number[][] = pcs.map((pc) => {
    const list: number[] = [];
    for (let oct = 1; oct <= 7; oct++) {
      const m = toMidi(pc, oct);
      if (m >= minMidi && m <= maxMidi) list.push(m);
    }
    if (list.length === 0) list.push(Math.round((minMidi + maxMidi) / 2));
    return list;
  });

  if (!prevVoicing || prevVoicing.length === 0) {
    const center = (minMidi + maxMidi) / 2;
    const picked = candidatesPerPc.slice(0, voiceCount).map((cands) =>
      cands.reduce((b, c) => (Math.abs(c - center) < Math.abs(b - center) ? c : b))
    );
    return picked.sort((a, b) => a - b);
  }

  const result: number[] = [];
  for (let i = 0; i < voiceCount; i++) {
    const target = prevVoicing[Math.min(i, prevVoicing.length - 1)];
    const pool = candidatesPerPc[i % candidatesPerPc.length];
    const best = pool.reduce((b, c) =>
      Math.abs(c - target) < Math.abs(b - target) ? c : b
    );
    result.push(best);
  }

  const unique = result.map((m, idx) => {
    if (idx > 0 && m === result[idx - 1]) {
      return m + 12 <= maxMidi ? m + 12 : m - 12 >= minMidi ? m - 12 : m;
    }
    return m;
  });

  return unique.sort((a, b) => a - b);
}

/**
 * Mathematical SATB (Bass, Tenor, Alto, Soprano) vocal voice-leading:
 * - Bass (Male low): G2-C4 (43-60)
 * - Tenor (Male high): E3-E4 (52-64) — respects secundo passaggio
 * - Alto (Female low): A3-C5 (57-72)
 * - Soprano (Female high): E4-G5 (64-79) — scales up smoothly with energy
 * Enforces: no voice crossing (B < T < A < S), upper spacing <= 12 semitones,
 * T - B >= 5 semitones, parsimonious motion, contrary outer-voice preference,
 * and penalty on parallel 5ths/8ves.
 */
function voiceLeadSATB(
  pitchClasses: string[],
  rootPc: string,
  prevSATB: [number, number, number, number] | null,
  energy: number
): [number, number, number, number] {
  const getPool = (pcs: string[], minM: number, maxM: number): number[] => {
    const out: number[] = [];
    for (const pc of pcs) {
      for (let oct = 2; oct <= 5; oct++) {
        const m = toMidi(pc, oct);
        if (m >= minM && m <= maxM) out.push(m);
      }
    }
    return out.length > 0 ? [...new Set(out)].sort((a, b) => a - b) : [Math.round((minM + maxM) / 2)];
  };

  const bassPool = getPool([rootPc, pitchClasses[2] || rootPc], 43, 60);
  const tenorPool = getPool(pitchClasses, 52, 64);
  const altoPool = getPool(pitchClasses, 57, 72);
  const sopranoMax = energy > 0.7 ? 79 : 74;
  const sopranoPool = getPool(pitchClasses, 64, sopranoMax);

  const targetSoprano = 65 + energy * 10; // F4 -> Eb5/F5
  let bestCombo: [number, number, number, number] = [
    bassPool[0],
    tenorPool[0],
    altoPool[0],
    sopranoPool[0],
  ];
  let bestScore = Infinity;

  for (const b of bassPool) {
    for (const t of tenorPool) {
      if (t - b < 5) continue; // Tenor-Bass overtone clearance
      for (const a of altoPool) {
        if (a <= t || a - t > 12) continue; // No crossing & <= 1 octave
        for (const s of sopranoPool) {
          if (s <= a || s - a > 12) continue; // No crossing & <= 1 octave

          let cost = Math.abs(s - targetSoprano) * 0.6;

          // Prefer covering all 3 triad pitch classes across T/A/S
          const distinctPcs = new Set([b % 12, t % 12, a % 12, s % 12]).size;
          cost -= distinctPcs * 3.0;

          if (prevSATB) {
            const [pb, pt, pa, ps] = prevSATB;
            const move =
              Math.abs(b - pb) +
              Math.abs(t - pt) +
              Math.abs(a - pa) +
              Math.abs(s - ps);
            cost += move * 1.4;

            // Reward contrary motion between outer voices (Bass & Soprano)
            const dB = b - pb;
            const dS = s - ps;
            if (dB * dS < 0) cost -= 2.5;

            // Penalize parallel 5ths and parallel octaves between any pair
            const pairs: Array<[number, number, number, number]> = [
              [pb, b, pt, t],
              [pb, b, pa, a],
              [pb, b, ps, s],
              [pt, t, pa, a],
              [pt, t, ps, s],
              [pa, a, ps, s],
            ];
            for (const [p1, n1, p2, n2] of pairs) {
              const step1 = n1 - p1;
              const step2 = n2 - p2;
              if (step1 !== 0 && step1 === step2) {
                const interval = Math.abs(n2 - n1) % 12;
                if (interval === 7 || interval === 0) cost += 25;
              }
            }
          }

          if (cost < bestScore) {
            bestScore = cost;
            bestCombo = [b, t, a, s];
          }
        }
      }
    }
  }

  return bestCombo;
}

/**
 * Snap all timeline section starts to exact bar boundaries (except 0),
 * ensuring chord changes, layer entries, and transition impacts land on bar downbeats.
 */
function snapTimelineToBars(
  timeline: TimelineSection[],
  barSec: number,
  durationSec: number
): TimelineSection[] {
  const snapped: TimelineSection[] = [];
  for (let i = 0; i < timeline.length; i++) {
    const s = timeline[i];
    let snappedSec = i === 0 ? 0 : Math.round(s.sec / barSec) * barSec;
    snappedSec = Math.max(0, Math.min(durationSec - barSec * 0.5, snappedSec));
    if (i > 0 && snappedSec <= snapped[snapped.length - 1].sec) {
      snappedSec = Math.min(
        durationSec - 0.25,
        snapped[snapped.length - 1].sec + barSec
      );
    }
    snapped.push({ ...s, sec: Number(snappedSec.toFixed(4)) });
  }
  return snapped;
}

function sampleTimelineAt(
  timeline: TimelineSection[],
  t: number
): {
  section: TimelineSection;
  nextSection?: TimelineSection;
  energy: number;
  tension: number;
  activeLayers: Set<LayerName>;
  motion: MotionType;
} {
  let idx = 0;
  for (let i = 0; i < timeline.length; i++) {
    if (timeline[i].sec <= t + 0.001) idx = i;
    else break;
  }
  const cur = timeline[idx];
  const next = timeline[idx + 1];

  let energy = cur.energy;
  let tension = cur.tension;

  if (next && next.transition !== "drop_silence") {
    const span = Math.max(0.5, next.sec - cur.sec);
    const progress = Math.max(0, Math.min(1, (t - cur.sec) / span));
    const eased = progress * progress * (3 - 2 * progress);
    energy = cur.energy + (next.energy - cur.energy) * eased * 0.65;
    tension = cur.tension + (next.tension - cur.tension) * eased * 0.65;
  }

  return {
    section: cur,
    nextSection: next,
    energy,
    tension,
    activeLayers: new Set(cur.layers),
    motion: cur.motion,
  };
}

/**
 * Harmonic Gravity Function:
 * Scores candidate melodic pitches using weighted musical gravity:
 *   Score(n) = w1 * VoiceProximity + w2 * ChordToneWeight + w3 * PhraseDirection - w4 * LeapPenalty
 * Ensures ascending/descending lines move with intentional direction instead of random jumps.
 */
function pickMelodicNoteWithGravity(
  scaleNotes: string[],
  chordPcs: string[],
  prevMidi: number,
  targetDirection: 1 | -1,
  minMidi: number,
  maxMidi: number
): number {
  const chordMidiMod = new Set(
    chordPcs.map((pc) => {
      const m = Note.midi(`${pc}4`);
      return m !== null ? m % 12 : -1;
    })
  );

  let bestMidi = prevMidi;
  let bestScore = -Infinity;

  for (let oct = 2; oct <= 6; oct++) {
    for (const pc of scaleNotes) {
      const m = toMidi(pc, oct);
      if (m < minMidi || m > maxMidi) continue;
      const dist = Math.abs(m - prevMidi);
      const isChordTone = chordMidiMod.has(m % 12) ? 1 : 0;
      const dirMatch = (m - prevMidi) * targetDirection > 0 ? 1 : 0;

      const voiceProximity = Math.max(0, 1 - dist / 12) * 3.0;
      const chordToneWeight = isChordTone * 2.2;
      const phraseDirection = dirMatch * 1.4;
      const leapPenalty = dist > 7 ? (dist - 7) * 0.9 : 0;

      const score =
        voiceProximity + chordToneWeight + phraseDirection - leapPenalty;
      if (score > bestScore) {
        bestScore = score;
        bestMidi = m;
      }
    }
  }
  return bestMidi;
}

/**
 * Modal Interchange / Secondary Dominant Substitution:
 * On repeat cycles (bar >= chords.length) at turnaround bar (phrasePos === 3),
 * optionally substitute a borrowed bVI or V7 chord when tension > 0.45.
 */
function resolveBarChordSymbol(
  plan: ScorePlan,
  bar: number,
  totalBars: number,
  tension: number,
  nextIsImpact: boolean | undefined
): string {
  const isLastBar = bar === totalBars - 1;
  const tonic = plan.chords[0] || plan.key;
  if (isLastBar) return tonic;

  const base = plan.chords[bar % plan.chords.length];
  const isRepeatCycle = bar >= plan.chords.length;
  const isTurnaround = bar % 4 === 3;

  if ((isRepeatCycle && isTurnaround && tension > 0.45) || nextIsImpact) {
    const tonicPc = tonic.replace(/(m|min|maj|7|dim|aug).*$/i, "") || "C";
    const tonicMidi = Note.midi(`${tonicPc}4`) ?? 60;
    const dominantPc = Note.pitchClass(Note.fromMidi(tonicMidi + 7) || "G");
    if (nextIsImpact || tension > 0.65) {
      if ((plan.mood === "dark_tension" || plan.mood === "suspense") && tension >= 0.82 && !nextIsImpact) {
        return getNeapolitanChord(tonicPc); // Dramatic Neapolitan bII color
      }
      return `${dominantPc}7`; // V7 dominant turnaround before impact
    }
    const nextBase = plan.chords[(bar + 1) % plan.chords.length];
    if (tension > 0.55 && nextBase && nextBase !== base) {
      const secDom = getSecondaryDominant(nextBase);
      if (secDom) return secDom; // V/next secondary dominant pull
    }
    const bVIPc = Note.pitchClass(Note.fromMidi(tonicMidi + 8) || "Ab");
    return bVIPc; // Borrowed bVI for dramatic color
  }

  return base;
}

function pickScaleToneNear(
  scaleNotes: string[],
  targetMidi: number,
  minMidi: number,
  maxMidi: number,
  avoidChordPcs: string[] = []
): number {
  const chordMod = new Set(
    avoidChordPcs
      .map((pc) => Note.midi(`${pc}4`))
      .filter((m): m is number => m !== null)
      .map((m) => m % 12)
  );
  let best = targetMidi;
  let bestDist = 999;
  for (let oct = 2; oct <= 6; oct++) {
    for (const pc of scaleNotes) {
      const m = toMidi(pc, oct);
      if (m < minMidi || m > maxMidi) continue;
      // Avoid harsh minor-second (1 semitone) clashes against active chord tones
      const mod = m % 12;
      if (
        chordMod.size > 0 &&
        !chordMod.has(mod) &&
        (chordMod.has((mod + 1) % 12) || chordMod.has((mod + 11) % 12))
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

/**
 * Generate a cohesive 4-note rhythmic/melodic motif (beat offsets + scale-step offsets)
 * that repeats, transposes over chords, and evolves across A / A' / B / A'' phrasing.
 */
function generateMotif(rand: () => number, commercial: boolean): MotifStep[] {
  if (commercial) {
    // Syncopated modern commercial hook (e.g. 0, 0.75, 1.5, 2.5, 3.0)
    const variants: MotifStep[][] = [
      [
        { beat: 0, degreeOffset: 0, durBeats: 0.7, accent: 1.0 },
        { beat: 0.75, degreeOffset: 2, durBeats: 0.65, accent: 0.85 },
        { beat: 1.5, degreeOffset: 1, durBeats: 0.8, accent: 0.9 },
        { beat: 2.5, degreeOffset: 2, durBeats: 0.5, accent: 0.8 },
        { beat: 3.0, degreeOffset: 3, durBeats: 0.9, accent: 0.95 },
      ],
      [
        { beat: 0, degreeOffset: 0, durBeats: 0.9, accent: 1.0 },
        { beat: 1.0, degreeOffset: 1, durBeats: 0.45, accent: 0.8 },
        { beat: 1.5, degreeOffset: 2, durBeats: 0.9, accent: 0.92 },
        { beat: 2.5, degreeOffset: 1, durBeats: 0.5, accent: 0.78 },
        { beat: 3.0, degreeOffset: 0, durBeats: 0.85, accent: 0.88 },
      ],
    ];
    return variants[Math.floor(rand() * variants.length)];
  }

  // Lyrical cinematic motif: mix classic gap-fill leaps, pianto sighs, and lyrical arcs
  const variants: MotifStep[][] = [
    generateGapFillMotif(4),
    generatePiantoMotif(),
    [
      { beat: 0, degreeOffset: 0, durBeats: 1.5, accent: 1.0 },
      { beat: 1.5, degreeOffset: 1, durBeats: 0.5, accent: 0.82 },
      { beat: 2.0, degreeOffset: 2, durBeats: 1.0, accent: 0.92 },
      { beat: 3.0, degreeOffset: 1, durBeats: 0.9, accent: 0.84 },
    ],
    [
      { beat: 0, degreeOffset: 0, durBeats: 1.0, accent: 1.0 },
      { beat: 1.0, degreeOffset: 2, durBeats: 1.0, accent: 0.88 },
      { beat: 2.0, degreeOffset: 3, durBeats: 1.5, accent: 0.95 },
      { beat: 3.5, degreeOffset: 2, durBeats: 0.45, accent: 0.76 },
    ],
  ];
  return variants[Math.floor(rand() * variants.length)];
}

/**
 * Procedurally arrange a ScorePlan into bar-synced, musically cohesive orchestral events.
 */
export function arrangeScore(
  plan: ScorePlan,
  tempoOverride: number | null = null,
  seed = 42
): ArrangedScore {
  const rand = createSeededRandom(seed);
  const bpm = tempoOverride ?? plan.bpm;
  const beatSec = 60 / bpm;
  const beatsPerBar = getBeatsPerBar(plan.timeSignature);
  const barSec = beatSec * beatsPerBar;
  const totalBars = Math.max(1, Math.ceil(plan.durationSec / barSec));
  const scaleNotes = plan.maqam
    ? resolveMaqamScale(plan.maqam, plan.key)
    : resolveScaleNotes(plan.key);
  const isCommercial =
    bpm >= 112 || plan.mood === "uplifting_motion" || plan.mood === "epic_action";

  const barSnappedTimeline = snapTimelineToBars(
    plan.timeline,
    barSec,
    plan.durationSec
  );

  const motif = generateMotif(rand, isCommercial);
  const notes: ArrangedNote[] = [];
  const transitions: TransitionEvent[] = [];
  const chordEvents: ArrangedScore["chordEvents"] = [];

  for (const sec of barSnappedTimeline) {
    if (sec.transition && sec.transition !== "none") {
      transitions.push({
        type: sec.transition,
        time: sec.sec,
        duration:
          sec.transition === "riser"
            ? Math.min(barSec * 2.0, 6.0)
            : sec.transition === "swell"
            ? Math.min(barSec * 1.5, 4.8)
            : 1.6,
        intensity: Math.max(0.4, sec.energy),
      });
    }
  }

  const layerEnvelopes: Record<LayerName, LayerEnvelopePoint[]> = {
    drone: [],
    piano: [],
    cello: [],
    pizzicato: [],
    ostinato_strings: [],
    full_strings: [],
    brass: [],
    choir: [],
    woodwinds: [],
    light_perc: [],
    epic_drums: [],
  };

  for (const sec of barSnappedTimeline) {
    for (const layer of ALL_LAYERS) {
      layerEnvelopes[layer].push({
        time: sec.sec,
        active: sec.layers.includes(layer),
        energy: sec.energy,
        tension: sec.tension,
        dropSilence: sec.transition === "drop_silence",
        isImpact: sec.transition === "impact",
        entryStyle: sec.entryStyle,
        exitStyle: sec.exitStyle,
      });
    }
  }

  let prevPianoVoicing: number[] | null = null;
  let prevStringsVoicing: number[] | null = null;
  let prevSATB: [number, number, number, number] | null = null;
  let prevCelloMidi = toMidi(scaleNotes[0] || "D", 3);

  const tonicChordSymbol = plan.chords[0] || plan.key;

  for (let bar = 0; bar < totalBars; bar++) {
    const barStart = bar * barSec;
    if (barStart >= plan.durationSec - 0.15) break;

    const isLastBar = bar === totalBars - 1 || barStart + barSec >= plan.durationSec;
    const barDur = Math.min(barSec, plan.durationSec - barStart);

    const { section, nextSection, energy, tension, activeLayers, motion } =
      sampleTimelineAt(barSnappedTimeline, barStart + 0.05);

    const nextIsDrop =
      nextSection &&
      nextSection.transition === "drop_silence" &&
      Math.abs(nextSection.sec - (barStart + barSec)) < barSec * 0.6;
    const nextIsImpact =
      nextSection &&
      (nextSection.transition === "impact" || nextSection.transition === "riser") &&
      Math.abs(nextSection.sec - (barStart + barSec)) < barSec * 0.6;

    const rawBaseChord = resolveBarChordSymbol(
      plan,
      bar,
      totalBars,
      tension,
      Boolean(nextIsImpact)
    );
    const modShift = isLastBar ? 0 : getModulationOffset(plan.form, bar, totalBars);
    const rawChordSymbol =
      modShift !== 0 ? modulateChordSymbol(rawBaseChord, modShift) : rawBaseChord;
    const chordSymbol = colorizeChord(rawChordSymbol, bar, tension, energy);
    const chord = parseChord(chordSymbol, plan.key);

    chordEvents.push({
      chord: chordSymbol,
      time: barStart,
      duration: barDur,
      barIndex: bar,
    });

    const phrasePos = bar % 4; // A (0), A' (1), B (2), A'' (3)
    // If next section is drop_silence, leave only a tight 1-beat breath at end of bar
    const maxBarRelease = nextIsDrop ? Math.max(beatSec * 2, barDur - beatSec * 0.75) : barDur;

    // 1. DRONE: Continuous Bass-Kick Lock + Scalar Approach Note (C1-G2, MIDI 24-43)
    if (activeLayers.has("drone")) {
      const subMidi = Math.max(
        28,
        Math.min(43, toMidi(chord.root, 1) + (toMidi(chord.root, 1) < 28 ? 12 : 0))
      );
      const nextChordSymbol =
        bar + 1 >= totalBars - 1
          ? tonicChordSymbol
          : plan.chords[(bar + 1) % plan.chords.length];
      const nextChord = parseChord(nextChordSymbol, plan.key);
      const nextSubMidi = Math.max(
        28,
        Math.min(43, toMidi(nextChord.root, 1) + (toMidi(nextChord.root, 1) < 28 ? 12 : 0))
      );

      if (isLastBar || motion === "static") {
        notes.push({
          layer: "drone",
          note: Note.fromMidi(subMidi) || "D2",
          time: barStart,
          duration: maxBarRelease * 1.02,
          velocity: 0.5 + energy * 0.3,
          beatPosition: 0,
        });
      } else {
        // Beat 1 root sustained through beat 2.5, then beat 2.5/3 fifth or approach into next bar
        notes.push({
          layer: "drone",
          note: Note.fromMidi(subMidi) || "D2",
          time: barStart,
          duration: Math.min(maxBarRelease, beatSec * 2.55),
          velocity: 0.56 + energy * 0.28,
          beatPosition: 0,
        });
        const midTime = barStart + beatSec * 2.5;
        if (midTime < barStart + maxBarRelease) {
          const fifthMidi = Math.min(43, subMidi + 7);
          notes.push({
            layer: "drone",
            note: Note.fromMidi(fifthMidi) || "A2",
            time: midTime,
            duration: Math.min(beatSec * 1.05, barStart + maxBarRelease - midTime),
            velocity: 0.44 + energy * 0.24,
            beatPosition: 2.5,
          });
        }
        const approachTime = barStart + beatSec * 3.5;
        if (approachTime < barStart + maxBarRelease) {
          const approachMidi = pickScaleToneNear(
            scaleNotes,
            nextSubMidi - 1,
            28,
            43
          );
          notes.push({
            layer: "drone",
            note: Note.fromMidi(approachMidi) || "C2",
            time: approachTime,
            duration: Math.min(beatSec * 0.55, barStart + maxBarRelease - approachTime),
            velocity: 0.42 + energy * 0.22,
            beatPosition: 3.5,
          });
        }
      }
    }

    // 2. PIANO: Sustain-Pedal Legato Harmony + Motif Phrasing (C4-C6, MIDI 60-84)
    if (activeLayers.has("piano")) {
      const pianoVoicing = voiceLeadChord(
        chord.pitchClasses,
        prevPianoVoicing,
        60,
        84,
        4
      );
      prevPianoVoicing = pianoVoicing;

      if (isLastBar || motion === "static" || energy < 0.28) {
        pianoVoicing.forEach((m, idx) => {
          notes.push({
            layer: "piano",
            note: Note.fromMidi(m) || "C4",
            time: barStart,
            duration: Math.min(maxBarRelease * 1.04, beatSec * 4.1),
            velocity: 0.44 + energy * 0.28,
            beatPosition: 0,
            isChordRoll: true,
            rollIndex: idx,
          });
        });
      } else {
        // Only add left-hand sustain pad if strings aren't already holding the harmonic bed
        if (!isCommercial || (!activeLayers.has("ostinato_strings") && !activeLayers.has("full_strings"))) {
          notes.push({
            layer: "piano",
            note: Note.fromMidi(pianoVoicing[0]) || "C4",
            time: barStart,
            duration: maxBarRelease * 1.02,
            velocity: 0.34 + energy * 0.18,
            beatPosition: 0,
          });
        }

        if (motion === "flowing" && !activeLayers.has("cello")) {
          const accomSteps = getAccompanimentPattern(motion, isCommercial, bar);
          for (const step of accomSteps) {
            const t = barStart + step.beat * beatSec;
            if (t >= barStart + maxBarRelease) break;
            const midi = pianoVoicing[step.voiceIndex % pianoVoicing.length];
            notes.push({
              layer: "piano",
              note: Note.fromMidi(midi) || "C4",
              time: t,
              duration: Math.min(step.durBeats * beatSec * 1.25, barStart + maxBarRelease - t),
              velocity: (0.42 + energy * 0.3) * step.velScale,
              beatPosition: step.beat,
            });
          }
        } else {
          const activeMotif = getPhraseMotif(motif, bar, energy);

          for (const step of activeMotif) {
            const t = barStart + step.beat * beatSec;
            if (t >= barStart + maxBarRelease) break;
            const baseIdx = ((step.degreeOffset % pianoVoicing.length) + pianoVoicing.length) % pianoVoicing.length;
            let midi = pianoVoicing[baseIdx];
            if (phrasePos === 3 && step.beat >= 2.5) {
              midi = pickScaleToneNear(
                scaleNotes,
                midi + 2,
                60,
                86,
                chord.pitchClasses
              );
            }
            // Crisp rhythmic articulation at fast BPM (>=115), warm sustain pedal at slower tempos
            const legatoDur =
              bpm >= 115
                ? Math.max(0.14, step.durBeats * beatSec * 0.88)
                : Math.max(step.durBeats * beatSec * 1.45, beatSec * 0.95);
            notes.push({
              layer: "piano",
              note: Note.fromMidi(midi) || "C4",
              time: t,
              duration: Math.min(legatoDur, barStart + maxBarRelease - t),
              velocity: (0.45 + energy * 0.34) * step.accent,
              beatPosition: step.beat,
            });
          }
        }
      }
    }

    // 3. CELLO: True Legato Call & Response (Question bars 0-1, Answer bars 2-3, Resolve last bar)
    if (activeLayers.has("cello")) {
      const targetMidis = chord.pitchClasses.map((pc) => {
        const cands = [toMidi(pc, 3), toMidi(pc, 4)].filter((m) => m >= 48 && m <= 67);
        if (cands.length === 0) return 55;
        return cands.reduce((b, c) =>
          Math.abs(c - prevCelloMidi) < Math.abs(b - prevCelloMidi) ? c : b
        );
      });
      if (isLastBar) {
        notes.push({
          layer: "cello",
          note: Note.fromMidi(targetMidis[0]) || "D3",
          time: barStart,
          duration: maxBarRelease * 1.05,
          velocity: 0.48 + energy * 0.3,
          beatPosition: 0,
        });
      } else {
        const isCall = phrasePos < 2;
        const firstNote = isCall
          ? targetMidis[1 % targetMidis.length] ?? targetMidis[0]
          : targetMidis[2 % targetMidis.length] ?? targetMidis[0];
        // When tension > 0.65, inject sus4/9th suspension before resolving in bar 3
        const susMidi = pickScaleToneNear(
          scaleNotes,
          toMidi(chord.root, 3) + (phrasePos % 2 === 0 ? 5 : 2),
          48,
          67
        );
        const secondNote =
          tension > 0.65 && phrasePos < 3
            ? susMidi
            : pickMelodicNoteWithGravity(
                scaleNotes,
                chord.pitchClasses,
                firstNote,
                isCall ? 1 : -1,
                48,
                67
              );

        notes.push({
          layer: "cello",
          note: Note.fromMidi(firstNote) || "F3",
          time: barStart,
          duration: Math.min(maxBarRelease, beatSec * 2.18), // 1.09x legato overlap
          velocity: 0.48 + energy * 0.32,
          beatPosition: 0,
        });
        prevCelloMidi = firstNote;

        if (barStart + beatSec * 2 < barStart + maxBarRelease) {
          notes.push({
            layer: "cello",
            note: Note.fromMidi(secondNote) || "A3",
            time: barStart + beatSec * 2,
            duration: Math.max(0.25, (maxBarRelease - beatSec * 2) * 1.06),
            velocity: 0.44 + energy * 0.3,
            beatPosition: 2,
          });
          prevCelloMidi = secondNote;
        }
      }
    }

    // 4. PIZZICATO / MARIMBA PLUCKS: Complementary Groove Matrix + Density Gate
    if (activeLayers.has("pizzicato") && !isLastBar) {
      // If both piano & ostinato_strings are busy at fast BPM, keep pizzicato as sparse punctuation
      const pizzBeats =
        bpm >= 115 && activeLayers.has("piano") && activeLayers.has("ostinato_strings")
          ? [1.5, 3.5]
          : activeLayers.has("ostinato_strings")
          ? [0.5, 1.5, 2.75, 3.5]
          : isCommercial
          ? [0, 0.75, 1.5, 2.5, 3.25]
          : [0, 1, 2, 3];
      const pizzPool = chord.pitchClasses.map((pc) => {
        const m = toMidi(pc, 4);
        return m < 60 ? m + 12 : m > 79 ? m - 12 : m;
      });
      pizzBeats.forEach((b, idx) => {
        const t = barStart + b * beatSec;
        if (t >= barStart + maxBarRelease) return;
        const m = pizzPool[(idx + phrasePos) % pizzPool.length];
        notes.push({
          layer: "pizzicato",
          note: Note.fromMidi(m) || "C4",
          time: t,
          duration: beatSec * 0.38,
          velocity: (b === 0 || b === 2 ? 0.62 : 0.46) + energy * 0.25,
          beatPosition: b,
          instrumentVariant: isCommercial ? "secondary" : "primary",
        });
      });
    }

    // 5. OSTINATO STRINGS: Euclidean & pattern-driven grid (capped at 8ths for bpm >= 115)
    if (activeLayers.has("ostinato_strings") && !isLastBar) {
      const ostiVoicing = voiceLeadChord(
        chord.pitchClasses,
        null,
        55, // G3
        74, // D5
        3
      );

      const rawHits = getOstinatoPattern(motion, energy, bar);
      // Cap minimum spacing at 8th notes when bpm >= 115 so slow string attacks never smear
      const minBeatSpacing = bpm >= 115 ? 0.45 : 0.2;
      let lastHitBeat = -1;

      rawHits.forEach((hit, s) => {
        if (hit.beat - lastHitBeat < minBeatSpacing && lastHitBeat >= 0) return;
        lastHitBeat = hit.beat;
        const t = barStart + hit.beat * beatSec;
        if (t >= barStart + maxBarRelease) return;
        const idx = phrasePos < 2 ? s % 2 : (s + 1) % ostiVoicing.length;
        const pitch = ostiVoicing[idx % ostiVoicing.length];
        notes.push({
          layer: "ostinato_strings",
          note: Note.fromMidi(pitch) || "G3",
          time: t,
          duration: Math.max(0.12, hit.durBeats * beatSec * (bpm >= 115 ? 0.82 : 0.94)),
          velocity: Math.min(1.0, (0.44 + energy * 0.28) * hit.accent),
          beatPosition: hit.beat,
        });
      });
    }

    // 6. FULL STRINGS: Wide upper register pads (C4-C6, MIDI 60-84)
    if (activeLayers.has("full_strings")) {
      const stringVoicing = voiceLeadChord(
        chord.pitchClasses,
        prevStringsVoicing,
        60, // C4
        84, // C6
        4
      );
      prevStringsVoicing = stringVoicing;

      // Duck strings slightly when choir is singing so human voices sit cleanly on top
      const choirDuck = activeLayers.has("choir") ? 0.82 : 1.0;

      stringVoicing.forEach((m, idx) => {
        // On high tension, color the 3rd voice with a 9th/sus2 suspension
        const finalMidi =
          tension > 0.65 && idx === 2 && !isLastBar
            ? pickScaleToneNear(scaleNotes, m + 2, 60, 84)
            : m;
        notes.push({
          layer: "full_strings",
          note: Note.fromMidi(finalMidi) || "C4",
          time: barStart,
          duration: isLastBar ? barDur : maxBarRelease * 0.98,
          velocity: (0.4 + energy * 0.42) * choirDuck,
          beatPosition: 0,
        });
      });
    }

    // 7. BRASS: Warm French horn root/fifth (G2-G4, MIDI 43-67)
    if (activeLayers.has("brass")) {
      const hornRoot = Math.max(43, Math.min(60, toMidi(chord.root, 3)));
      const fifthPc = chord.pitchClasses[2] || chord.root;
      const hornFifth = Math.max(43, Math.min(67, toMidi(fifthPc, 3)));

      notes.push({
        layer: "brass",
        note: Note.fromMidi(hornRoot) || "D3",
        time: barStart,
        duration: isLastBar ? barDur : maxBarRelease * 0.92,
        velocity: 0.52 + energy * 0.34,
        beatPosition: 0,
        instrumentVariant: "primary",
      });

      if (energy > 0.7 && !isLastBar) {
        notes.push({
          layer: "brass",
          note: Note.fromMidi(hornFifth) || "A3",
          time: barStart,
          duration: maxBarRelease * 0.88,
          velocity: 0.46 + energy * 0.32,
          beatPosition: 0,
          instrumentVariant: "primary",
        });
      }
    }

    // 7b. CHOIR: register-aware, style-driven choral engine (SATB, Viking war chant, Eastern maqam, call & response)
    if (activeLayers.has("choir")) {
      const satb = voiceLeadSATB(chord.pitchClasses, chord.root, prevSATB, energy);
      prevSATB = satb;
      const inferredStyle =
        plan.choirStyle ??
        (plan.maqam
          ? "eastern"
          : plan.mood === "dark_tension"
          ? "whisper"
          : plan.mood === "epic_action"
          ? "viking_war"
          : "epic_satb");
      const choirNotes = generateChoirBarNotes({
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
        chordPcs: chord.pitchClasses,
        rootPc: chord.root,
        choirStyle: inferredStyle,
        vocalGender: plan.vocalGender ?? "mixed",
        maqam: plan.maqam,
      });
      notes.push(...choirNotes);
    }

    // 7c. WOODWINDS & HARP: Timbral counterpoint & delicate upper arpeggios
    if (activeLayers.has("woodwinds")) {
      const wwPool = chord.pitchClasses.map((pc) => {
        const m = toMidi(pc, 4);
        return m < 60 ? m + 12 : m > 81 ? m - 12 : m;
      });
      if (isLastBar || motion === "static") {
        notes.push({
          layer: "woodwinds",
          note: Note.fromMidi(wwPool[wwPool.length - 1] ?? 72) || "C5",
          time: barStart,
          duration: maxBarRelease * 1.02,
          velocity: 0.4 + energy * 0.25,
          beatPosition: 0,
          instrumentVariant: isCommercial ? "secondary" : "primary",
        });
      } else if (activeLayers.has("cello") && motion === "flowing" && phrasePos % 2 === 1) {
        // True staggered canon imitation answering the cello motif
        const canonSteps = createCanonEntry(motif, 1.5, 0);
        canonSteps.forEach((step, idx) => {
          const t = barStart + step.beat * beatSec;
          if (t >= barStart + maxBarRelease) return;
          const m = wwPool[(Math.abs(step.degreeOffset) + idx) % wwPool.length];
          notes.push({
            layer: "woodwinds",
            note: Note.fromMidi(m) || "E4",
            time: t,
            duration: Math.min(beatSec * step.durBeats, barStart + maxBarRelease - t),
            velocity: Math.min(0.9, (0.38 + energy * 0.28) * step.accent),
            beatPosition: step.beat % beatsPerBar,
            instrumentVariant: "primary",
          });
        });
      } else {
        // Orchestral Handoff: when piano is leading beats 0-2, woodwinds answer on beats 2.5-3.75
        const wwBeats = activeLayers.has("piano")
          ? [2.5, 3.0, 3.5]
          : phrasePos % 2 === 0
          ? [0.5, 1.5, 2.5, 3.5]
          : [0, 1.0, 2.5];
        wwBeats.forEach((b, idx) => {
          const t = barStart + b * beatSec;
          if (t >= barStart + maxBarRelease) return;
          const m = wwPool[(idx + phrasePos) % wwPool.length];
          notes.push({
            layer: "woodwinds",
            note: Note.fromMidi(m) || "E4",
            time: t,
            duration: Math.min(beatSec * 1.15, barStart + maxBarRelease - t),
            velocity: 0.42 + energy * 0.28,
            beatPosition: b,
            instrumentVariant: phrasePos === 2 ? "secondary" : "primary",
          });
        });
      }
    }

    // 8. LIGHT PERC: Euclidean & pattern-driven DrumMachine groove (kick C2=36, snare D2=38, hihat F#2=42, open A#2=46)
    if (activeLayers.has("light_perc") && !isLastBar) {
      const { hats, accents } = getLightPercPatterns(motion, energy, isCommercial, bar);

      hats.forEach((hit, idx) => {
        const t = barStart + hit.beat * beatSec;
        if (t >= barStart + maxBarRelease) return;
        const isOpenLift = phrasePos % 2 === 1 && idx === hats.length - 1 && energy > 0.45;
        notes.push({
          layer: "light_perc",
          note: isOpenLift ? "A#2" : "F#2",
          time: t,
          duration: beatSec * (isOpenLift ? 0.45 : 0.24),
          velocity: Math.min(1.0, (0.34 + energy * 0.22) * hit.accent),
          beatPosition: hit.beat,
        });
      });

      accents.forEach((hit) => {
        const t = barStart + hit.beat * beatSec;
        if (t >= barStart + maxBarRelease) return;
        notes.push({
          layer: "light_perc",
          note: "D2",
          time: t,
          duration: beatSec * 0.34,
          velocity: Math.min(1.0, (0.48 + energy * 0.28) * hit.accent),
          beatPosition: hit.beat,
        });
      });

      if (nextIsImpact) {
        [3.25, 3.5, 3.75].forEach((b, idx) => {
          const t = barStart + b * beatSec;
          if (t < barStart + maxBarRelease) {
            notes.push({
              layer: "light_perc",
              note: "D2",
              time: t,
              duration: beatSec * 0.2,
              velocity: 0.5 + idx * 0.14,
              beatPosition: b,
            });
          }
        });
      }
    }

    // 9. EPIC DRUMS: Eastern rhythmic cycles when configured, else locked kick-bass groove
    if (activeLayers.has("epic_drums")) {
      const easternHits =
        !isLastBar && plan.easternRhythm
          ? getEasternRhythmPattern(plan.easternRhythm)
          : null;
      const kickBeats = isLastBar
        ? [0]
        : easternHits
        ? easternHits.low.map((h) => h.beat)
        : isCommercial
        ? activeLayers.has("light_perc")
          ? [0, 1.5, 2]
          : [0, 2]
        : [0, 1.5, 2.5];

      kickBeats.forEach((b) => {
        const t = barStart + b * beatSec;
        if (t >= barStart + maxBarRelease) return;
        notes.push({
          layer: "epic_drums",
          note: "C2",
          time: t,
          duration: beatSec * 0.85,
          velocity: (b === 0 ? 0.86 : 0.66) + energy * 0.12,
          beatPosition: b,
          instrumentVariant: "primary",
        });
      });

      if (section.transition === "impact" && bar === Math.round(section.sec / barSec)) {
        // Extra timpani reinforcement on impact downbeat
        notes.push({
          layer: "epic_drums",
          note: Note.fromMidi(Math.max(36, toMidi(chord.root, 2))) || "D2",
          time: barStart,
          duration: beatSec * 1.5,
          velocity: 0.85,
          beatPosition: 0,
          instrumentVariant: "secondary",
        });
      }
    }
  }

  const clampedNotes = notes
    .map((n) => ({
      ...n,
      time: Math.max(0, n.time),
      duration: Math.max(
        0.05,
        Math.min(n.duration, Math.max(0.05, plan.durationSec + 0.5 - n.time))
      ),
    }))
    .sort((a, b) => a.time - b.time);

  return {
    plan,
    notes: clampedNotes,
    transitions,
    layerEnvelopes,
    chordEvents,
  };
}
