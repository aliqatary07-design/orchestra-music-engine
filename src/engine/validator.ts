import { ALL_LAYERS } from "./types";
import type {
  LayerName,
  MoodType,
  MotionType,
  ScorePlan,
  TimelineSection,
  TransitionCue,
} from "./types";

const VALID_MOODS: MoodType[] = [
  "suspense",
  "drama",
  "epic_action",
  "suspense_to_epic",
  "dark_tension",
  "uplifting_motion",
];

const VALID_MOTIONS: MotionType[] = ["static", "pulse", "driving", "flowing"];

const VALID_TRANSITIONS: TransitionCue[] = [
  "none",
  "riser",
  "swell",
  "impact",
  "drop_silence",
];

export interface SanitizeOptions {
  /** Reject out-of-range numeric values instead of clamping them. */
  strict?: boolean;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function clampNumericField(
  raw: unknown,
  min: number,
  max: number,
  field: string,
  round: boolean,
  strict: boolean
): number {
  const num = Number(raw);
  if (raw === undefined || raw === null || !Number.isFinite(num)) {
    throw new Error(
      `Invalid ScorePlan field "${field}": expected a finite number in range ${min}..${max}, got ${JSON.stringify(raw)}.`
    );
  }
  const rounded = round ? Math.round(num) : num;
  if (rounded < min || rounded > max) {
    if (strict) {
      throw new Error(
        `Invalid ScorePlan field "${field}": ${rounded} is outside allowed range ${min}..${max}.`
      );
    }
    const clamped = clamp(rounded, min, max);
    console.warn(
      `[validator] Clamped "${field}" from ${rounded} to ${clamped} (allowed ${min}..${max}).`
    );
    return clamped;
  }
  return rounded;
}

export function sanitizeScorePlan(
  raw: unknown,
  options: SanitizeOptions = {}
): ScorePlan {
  if (!raw || typeof raw !== "object") {
    throw new Error("ScorePlan must be a JSON object.");
  }
  const strict = Boolean(options.strict);
  const obj = raw as Record<string, unknown>;

  const title =
    typeof obj.title === "string" && obj.title.trim()
      ? obj.title.trim().slice(0, 80)
      : "Untitled Score";

  if (!VALID_MOODS.includes(obj.mood as MoodType)) {
    throw new Error(
      `Invalid ScorePlan field "mood": got ${JSON.stringify(obj.mood)}. Allowed values: ${VALID_MOODS.join(", ")}.`
    );
  }
  const mood = obj.mood as MoodType;

  const bpm = clampNumericField(obj.bpm, 60, 150, "bpm", true, strict);
  const durationSec = clampNumericField(
    obj.durationSec,
    15,
    180,
    "durationSec",
    true,
    strict
  );

  if (typeof obj.key !== "string" || !obj.key.trim()) {
    throw new Error(
      `Invalid ScorePlan field "key": expected a non-empty key string (e.g. "Am", "Dm"), got ${JSON.stringify(obj.key)}.`
    );
  }
  const key = obj.key.trim();

  if (!Array.isArray(obj.chords)) {
    throw new Error(
      `Invalid ScorePlan field "chords": expected an array of 4-8 chord symbols.`
    );
  }
  const chords = obj.chords
    .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
    .map((c) => c.trim())
    .slice(0, 8);
  if (chords.length < 2) {
    throw new Error(
      `Invalid ScorePlan field "chords": expected at least 2 chord symbols (4-8 recommended), got ${JSON.stringify(obj.chords)}.`
    );
  }

  if (!Array.isArray(obj.timeline) || obj.timeline.length === 0) {
    throw new Error(
      `Invalid ScorePlan field "timeline": expected a non-empty array of timeline sections.`
    );
  }

  const timeline: TimelineSection[] = obj.timeline
    .map((entry, idx): TimelineSection => {
      if (!entry || typeof entry !== "object") {
        throw new Error(
          `Invalid ScorePlan field "timeline[${idx}]": expected an object.`
        );
      }
      const s = entry as Record<string, unknown>;

      if (!Array.isArray(s.layers) || s.layers.length === 0) {
        throw new Error(
          `Invalid ScorePlan field "timeline[${idx}].layers": expected a non-empty array. Allowed values: ${ALL_LAYERS.join(", ")}.`
        );
      }
      const layers: LayerName[] = s.layers.map((l) => {
        if (!ALL_LAYERS.includes(l as LayerName)) {
          throw new Error(
            `Invalid ScorePlan field "timeline[${idx}].layers": unknown layer ${JSON.stringify(l)}. Allowed values: ${ALL_LAYERS.join(", ")}.`
          );
        }
        return l as LayerName;
      });

      if (!VALID_MOTIONS.includes(s.motion as MotionType)) {
        throw new Error(
          `Invalid ScorePlan field "timeline[${idx}].motion": got ${JSON.stringify(s.motion)}. Allowed values: ${VALID_MOTIONS.join(", ")}.`
        );
      }
      const motion = s.motion as MotionType;

      let transition: TransitionCue = "none";
      if (s.transition !== undefined) {
        if (!VALID_TRANSITIONS.includes(s.transition as TransitionCue)) {
          throw new Error(
            `Invalid ScorePlan field "timeline[${idx}].transition": got ${JSON.stringify(s.transition)}. Allowed values: ${VALID_TRANSITIONS.join(", ")}.`
          );
        }
        transition = s.transition as TransitionCue;
      }

      const sec = clampNumericField(
        s.sec,
        0,
        Math.max(0, durationSec - 1),
        `timeline[${idx}].sec`,
        false,
        strict
      );
      const energy = clampNumericField(
        s.energy,
        0,
        1,
        `timeline[${idx}].energy`,
        false,
        strict
      );
      const tension = clampNumericField(
        s.tension,
        0,
        1,
        `timeline[${idx}].tension`,
        false,
        strict
      );

      return {
        sec,
        energy,
        tension,
        layers,
        motion,
        transition,
      };
    })
    .sort((a, b) => a.sec - b.sec);

  if (timeline[0].sec !== 0) {
    timeline[0].sec = 0;
  }

  return {
    title,
    mood,
    bpm,
    key,
    durationSec,
    chords,
    timeline,
  };
}

export function estimateScoreTokens(plan: ScorePlan): {
  tokens: number;
  chars: number;
  bytes: number;
} {
  const compact = JSON.stringify(plan);
  const chars = compact.length;
  const bytes = new TextEncoder().encode(compact).length;
  const tokens = Math.ceil(chars / 3.8);
  return { tokens, chars, bytes };
}
