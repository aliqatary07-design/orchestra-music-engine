export type VowelName = "ooh" | "oh" | "ah" | "eh" | "ee";

export interface FormantSpec {
  f1: number;
  f2: number;
  q1: number;
  q2: number;
  gainDb: number;
}

/**
 * Subtle acoustic vocal tract formant nudges (F1 / F2 in Hz) tuned for pre-recorded
 * choir samples so timbre breathes smoothly without nasal/honky resonance.
 */
export const VOWEL_FORMANTS: Record<VowelName, FormantSpec> = {
  ooh: { f1: 320, f2: 800, q1: 0.9, q2: 1.0, gainDb: 1.2 },
  oh: { f1: 480, f2: 860, q1: 0.9, q2: 1.0, gainDb: 1.6 },
  ah: { f1: 720, f2: 1120, q1: 0.9, q2: 1.1, gainDb: 2.0 },
  eh: { f1: 530, f2: 1800, q1: 1.0, q2: 1.1, gainDb: 1.8 },
  ee: { f1: 300, f2: 2150, q1: 1.0, q2: 1.2, gainDb: 1.5 },
};

/**
 * Choose an expressive vowel journey across a 4-bar phrase based on energy & tension.
 */
export function selectPhraseVowel(
  barIndex: number,
  energy: number,
  tension: number
): VowelName {
  const pos = barIndex % 4;
  if (energy < 0.35) {
    return pos === 2 ? "oh" : "ooh";
  }
  if (energy < 0.65) {
    const arc: VowelName[] = ["ooh", "oh", "ah", "oh"];
    return arc[pos];
  }
  if (tension >= 0.72) {
    const intense: VowelName[] = ["oh", "ah", "eh", "ah"];
    return intense[pos];
  }
  const soaring: VowelName[] = ["oh", "ah", "ee", "ah"];
  return soaring[pos];
}
