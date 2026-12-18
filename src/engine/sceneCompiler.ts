import type {
  AcousticSpaceType,
  EasternMaqamType,
  EasternRhythmType,
  LayerName,
  MoodType,
  MotionType,
  MusicalFormType,
  ScorePlan,
  TimeSignatureType,
  TimelineSection,
  TransitionCue,
} from "./types";

export interface VideoSceneCue {
  sec: number;
  intensity: number; // 0..1 visual intensity
  cutType?: "soft" | "hard" | "reveal" | "climax" | "silence";
  tension?: number; // optional 0..1 override
}

export interface CompileScenesOptions {
  title: string;
  mood: MoodType;
  bpm: number;
  key: string;
  durationSec: number;
  chords: string[];
  maqam?: EasternMaqamType;
  acousticSpace?: AcousticSpaceType;
  easternRhythm?: EasternRhythmType;
  timeSignature?: TimeSignatureType;
  form?: MusicalFormType;
}

function selectLayersForIntensity(intensity: number, mood: MoodType): LayerName[] {
  const isCommercial = mood === "uplifting_motion";
  if (intensity < 0.25) {
    return isCommercial ? ["piano", "pizzicato"] : ["drone", "piano"];
  }
  if (intensity < 0.5) {
    return isCommercial
      ? ["piano", "pizzicato", "light_perc"]
      : ["drone", "piano", "cello"];
  }
  if (intensity < 0.78) {
    return isCommercial
      ? ["piano", "pizzicato", "ostinato_strings", "light_perc", "full_strings"]
      : ["drone", "cello", "ostinato_strings", "full_strings", "woodwinds"];
  }
  return isCommercial
    ? ["drone", "piano", "ostinato_strings", "full_strings", "brass", "light_perc", "epic_drums"]
    : ["drone", "cello", "full_strings", "brass", "choir", "epic_drums"];
}

function selectMotion(intensity: number): MotionType {
  if (intensity < 0.22) return "static";
  if (intensity < 0.5) return "flowing";
  if (intensity < 0.76) return "pulse";
  return "driving";
}

function mapCutToTransition(cutType?: VideoSceneCue["cutType"]): TransitionCue {
  switch (cutType) {
    case "hard":
      return "impact";
    case "climax":
      return "riser";
    case "reveal":
      return "swell";
    case "silence":
      return "drop_silence";
    default:
      return "none";
  }
}

/**
 * Compile video scene cut timestamps into a bar-aligned ScorePlan.
 */
export function compileScenesToScorePlan(
  scenes: VideoSceneCue[],
  options: CompileScenesOptions
): ScorePlan {
  const sorted = [...scenes].sort((a, b) => a.sec - b.sec);
  const timeline: TimelineSection[] = (
    sorted.length > 0 ? sorted : [{ sec: 0, intensity: 0.4, cutType: "soft" }]
  ).map((scene, idx) => {
    const energy = Math.max(0.05, Math.min(1, scene.intensity));
    const tension = Math.max(
      0,
      Math.min(
        1,
        scene.tension ?? (options.mood === "dark_tension" || options.mood === "suspense" ? 0.55 + energy * 0.35 : 0.2 + energy * 0.45)
      )
    );
    return {
      sec: idx === 0 ? 0 : Math.max(0, Math.min(options.durationSec, scene.sec)),
      energy,
      tension,
      layers: selectLayersForIntensity(energy, options.mood),
      motion: selectMotion(energy),
      transition: idx === 0 ? "none" : mapCutToTransition(scene.cutType),
    };
  });

  const plan: ScorePlan = {
    title: options.title,
    mood: options.mood,
    bpm: options.bpm,
    key: options.key,
    durationSec: options.durationSec,
    chords: options.chords,
    timeline,
  };
  if (options.maqam) plan.maqam = options.maqam;
  if (options.acousticSpace) plan.acousticSpace = options.acousticSpace;
  if (options.easternRhythm) plan.easternRhythm = options.easternRhythm;
  if (options.timeSignature) plan.timeSignature = options.timeSignature;
  if (options.form) plan.form = options.form;
  return plan;
}
