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

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function sanitizeScorePlan(raw: unknown): ScorePlan {
  if (!raw || typeof raw !== "object") {
    throw new Error("ScorePlan must be a JSON object.");
  }
  const obj = raw as Record<string, unknown>;

  const title =
    typeof obj.title === "string" && obj.title.trim()
      ? obj.title.trim().slice(0, 80)
      : "Untitled Score";

  const mood: MoodType = VALID_MOODS.includes(obj.mood as MoodType)
    ? (obj.mood as MoodType)
    : "drama";

  const bpm = clamp(Math.round(Number(obj.bpm) || 88), 60, 150);
  const durationSec = clamp(Math.round(Number(obj.durationSec) || 45), 15, 180);
  const key =
    typeof obj.key === "string" && obj.key.trim() ? obj.key.trim() : "Dm";

  const rawChords = Array.isArray(obj.chords) ? obj.chords : [];
  const chords = rawChords
    .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
    .slice(0, 8);
  if (chords.length < 2) {
    chords.push("Dm", "Bb", "Gm", "A7");
  }

  const rawTimeline = Array.isArray(obj.timeline) ? obj.timeline : [];
  const timeline: TimelineSection[] = rawTimeline
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
    .map((s): TimelineSection => {
      const layersRaw = Array.isArray(s.layers) ? s.layers : [];
      const layers: LayerName[] = layersRaw.filter((l): l is LayerName =>
        ALL_LAYERS.includes(l as LayerName)
      );
      return {
        sec: clamp(Number(s.sec) || 0, 0, Math.max(0, durationSec - 1)),
        energy: clamp(Number(s.energy ?? 0.5), 0, 1),
        tension: clamp(Number(s.tension ?? 0.5), 0, 1),
        layers: layers.length > 0 ? layers : ["piano"],
        motion: VALID_MOTIONS.includes(s.motion as MotionType)
          ? (s.motion as MotionType)
          : "flowing",
        transition: VALID_TRANSITIONS.includes(s.transition as TransitionCue)
          ? (s.transition as TransitionCue)
          : "none",
      };
    })
    .sort((a, b) => a.sec - b.sec);

  if (timeline.length === 0) {
    timeline.push({
      sec: 0,
      energy: 0.4,
      tension: 0.4,
      layers: ["drone", "piano", "cello"],
      motion: "flowing",
      transition: "none",
    });
  } else {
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
