import type {
  AcousticSpaceType,
  EasternMaqamType,
  EasternRhythmType,
  EntryStyle,
  ExitStyle,
  LayerName,
  MoodType,
  MotionType,
  MusicalFormType,
  ScorePlan,
  TimeSignatureType,
  TimelineSection,
  TransitionCue,
} from "./types";

export interface StructureTagsOptions {
  title: string;
  mood: MoodType;
  bpm: number;
  key: string;
  chords: string[];
  maqam?: EasternMaqamType;
  acousticSpace?: AcousticSpaceType;
  easternRhythm?: EasternRhythmType;
  timeSignature?: TimeSignatureType;
  form?: MusicalFormType;
  sectionDurationSec?: number;
}

const TAG_TEMPLATES: Record<
  string,
  {
    energy: number;
    tension: number;
    motion: MotionType;
    transition: TransitionCue;
    entryStyle?: EntryStyle;
    exitStyle?: ExitStyle;
    layers: LayerName[];
  }
> = {
  intro: {
    energy: 0.2,
    tension: 0.4,
    motion: "static",
    transition: "none",
    entryStyle: "swell",
    layers: ["drone", "piano"],
  },
  verse: {
    energy: 0.36,
    tension: 0.45,
    motion: "flowing",
    transition: "swell",
    layers: ["drone", "piano", "cello"],
  },
  build: {
    energy: 0.64,
    tension: 0.78,
    motion: "pulse",
    transition: "riser",
    entryStyle: "fade",
    layers: ["drone", "cello", "ostinato_strings", "full_strings", "woodwinds"],
  },
  pause: {
    energy: 0.16,
    tension: 0.88,
    motion: "static",
    transition: "drop_silence",
    exitStyle: "ring",
    layers: ["drone", "piano"],
  },
  bridge: {
    energy: 0.48,
    tension: 0.62,
    motion: "flowing",
    transition: "swell",
    layers: ["drone", "piano", "cello", "choir"],
  },
  chorus: {
    energy: 0.82,
    tension: 0.68,
    motion: "driving",
    transition: "impact",
    entryStyle: "marcato",
    layers: ["drone", "cello", "full_strings", "brass", "choir", "epic_drums"],
  },
  climax: {
    energy: 0.96,
    tension: 0.88,
    motion: "driving",
    transition: "impact",
    entryStyle: "immediate",
    layers: ["drone", "cello", "ostinato_strings", "full_strings", "brass", "choir", "epic_drums"],
  },
  outro: {
    energy: 0.22,
    tension: 0.2,
    motion: "static",
    transition: "swell",
    exitStyle: "ring",
    layers: ["drone", "piano", "woodwinds"],
  },
};

/**
 * Suno-style Custom Mode structure tag parser.
 * Example: "[Intro] [Build] [Pause] [Climax] [Outro]"
 */
export function parseStructureTags(
  tagsText: string,
  options: StructureTagsOptions
): ScorePlan {
  const matches = [...tagsText.matchAll(/\[([^\]]+)\]/g)].map((m) =>
    m[1].trim().toLowerCase()
  );
  const tagList = matches.length > 0 ? matches : ["intro", "build", "climax", "outro"];
  const stepSec = Math.max(4, Math.min(40, options.sectionDurationSec ?? 12));

  const timeline: TimelineSection[] = tagList.map((rawTag, idx) => {
    const key = rawTag.replace(/[^a-z]/g, "");
    const tpl =
      TAG_TEMPLATES[key] ??
      (key.includes("drop") || key.includes("silence") || key.includes("breath")
        ? TAG_TEMPLATES.pause
        : key.includes("hook") || key.includes("drop")
        ? TAG_TEMPLATES.chorus
        : TAG_TEMPLATES.verse);

    return {
      sec: idx * stepSec,
      energy: tpl.energy,
      tension: tpl.tension,
      motion: tpl.motion,
      transition: idx === 0 ? "none" : tpl.transition,
      layers: [...tpl.layers],
      ...(tpl.entryStyle ? { entryStyle: tpl.entryStyle } : {}),
      ...(tpl.exitStyle ? { exitStyle: tpl.exitStyle } : {}),
    };
  });

  const durationSec = Math.max(15, Math.min(180, tagList.length * stepSec));
  return {
    title: options.title,
    mood: options.mood,
    bpm: options.bpm,
    key: options.key,
    durationSec,
    chords: options.chords,
    timeline,
    ...(options.maqam ? { maqam: options.maqam } : {}),
    ...(options.acousticSpace ? { acousticSpace: options.acousticSpace } : {}),
    ...(options.easternRhythm ? { easternRhythm: options.easternRhythm } : {}),
    ...(options.timeSignature ? { timeSignature: options.timeSignature } : {}),
    ...(options.form ? { form: options.form } : {}),
  };
}

/**
 * Suno-style Extend: append new timeline sections cleanly starting after current durationSec.
 */
export function extendScorePlan(
  plan: ScorePlan,
  extraSections: Array<Omit<TimelineSection, "sec"> & { offsetSec?: number }>,
  extraDurationSec: number
): ScorePlan {
  const baseDur = plan.durationSec;
  const appended: TimelineSection[] = extraSections.map((sec, idx) => {
    const { offsetSec, ...rest } = sec;
    return {
      ...rest,
      sec: baseDur + (offsetSec ?? idx * Math.max(4, extraDurationSec / Math.max(1, extraSections.length))),
    };
  });

  return {
    ...plan,
    durationSec: Math.min(180, baseDur + Math.max(1, extraDurationSec)),
    timeline: [...plan.timeline, ...appended].sort((a, b) => a.sec - b.sec),
  };
}

/**
 * Suno-style Replace Section: surgically patch a time range [startSec, endSec)
 * without regenerating or altering unrelated sections.
 */
export function replaceScoreSection(
  plan: ScorePlan,
  startSec: number,
  endSec: number,
  patch: Partial<Omit<TimelineSection, "sec">>
): ScorePlan {
  const safeStart = Math.max(0, startSec);
  const safeEnd = Math.max(safeStart + 0.5, endSec);
  const timeline = plan.timeline.map((sec) => {
    if (sec.sec >= safeStart && sec.sec < safeEnd) {
      return {
        ...sec,
        ...patch,
        layers: patch.layers ? [...patch.layers] : sec.layers,
      };
    }
    return sec;
  });
  return {
    ...plan,
    timeline,
  };
}

/**
 * Suno-style Exclude Parameters: remove banned layers across the entire score,
 * always preserving at least one active layer per section.
 */
export function applyExcludeLayers(
  plan: ScorePlan,
  excludeLayers: LayerName[]
): ScorePlan {
  if (excludeLayers.length === 0) return plan;
  const banned = new Set(excludeLayers);
  const timeline = plan.timeline.map((sec) => {
    const filtered = sec.layers.filter((l) => !banned.has(l));
    return {
      ...sec,
      layers: filtered.length > 0 ? filtered : [sec.layers[0]],
    };
  });
  return {
    ...plan,
    timeline,
  };
}
