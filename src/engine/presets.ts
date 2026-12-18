import rawPresets from "./presets.json";
import type { ScorePlan } from "./types";

export interface CinematicPreset {
  id: string;
  name: string;
  subtitle: string;
  scenePrompt: string;
  plan: ScorePlan;
}

export const CINEMATIC_PRESETS: CinematicPreset[] =
  rawPresets as CinematicPreset[];
