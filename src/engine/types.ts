export type MoodType =
  | "suspense"
  | "drama"
  | "epic_action"
  | "suspense_to_epic"
  | "dark_tension"
  | "uplifting_motion";

export type LayerName =
  | "drone"
  | "piano"
  | "cello"
  | "pizzicato"
  | "ostinato_strings"
  | "full_strings"
  | "brass"
  | "choir"
  | "woodwinds"
  | "light_perc"
  | "epic_drums";

export type TransitionCue =
  | "none"
  | "riser"
  | "swell"
  | "impact"
  | "drop_silence";

export type MotionType = "static" | "pulse" | "driving" | "flowing";

export type EntryStyle = "auto" | "fade" | "immediate" | "marcato" | "swell";
export type ExitStyle = "auto" | "fade" | "ring" | "cut";

export interface TimelineSection {
  sec: number; // Start timestamp in seconds
  energy: number; // 0.0 (whisper quiet) to 1.0 (full climax)
  tension: number; // 0.0 (resolved/warm) to 1.0 (dissonant/anxious)
  layers: LayerName[]; // Active orchestral sections
  motion: MotionType;
  transition?: TransitionCue; // Transition cue entering this section
  entryStyle?: EntryStyle; // Optional attack style for entering layers (default "auto")
  exitStyle?: ExitStyle; // Optional release style for exiting layers (default "auto")
}

export type EasternMaqamType =
  | "hijaz"
  | "nahawand"
  | "kurd"
  | "double_harmonic";

export type AcousticSpaceType =
  | "dry_studio"
  | "chamber_hall"
  | "opera_hall"
  | "grand_cathedral";

export type EasternRhythmType =
  | "maqsum"
  | "saidi"
  | "ayoub"
  | "samai_10_8";

export type TimeSignatureType = "4/4" | "3/4" | "6/8" | "5/4" | "10/8";

export type MusicalFormType =
  | "loop"
  | "theme_variations"
  | "arch_build"
  | "rondo_suspense";

export type ChoirStyleType =
  | "epic_satb"
  | "viking_war"
  | "eastern"
  | "sacred"
  | "whisper"
  | "chant";

export type VocalGenderType =
  | "mixed"
  | "male_only"
  | "female_only"
  | "call_response";

export interface ScorePlan {
  title: string;
  mood: MoodType;
  bpm: number; // 60 - 150
  key: string; // e.g., "Dm", "Cm", "Am", "F"
  durationSec: number; // e.g., 15 - 180
  chords: string[]; // 4 to 8 chord symbols, e.g., ["Dm", "Bb", "Gm", "A7"]
  timeline: TimelineSection[];
  maqam?: EasternMaqamType;
  acousticSpace?: AcousticSpaceType;
  easternRhythm?: EasternRhythmType;
  timeSignature?: TimeSignatureType;
  form?: MusicalFormType;
  choirStyle?: ChoirStyleType;
  vocalGender?: VocalGenderType;
}

export interface ArrangedNote {
  layer: LayerName;
  note: string; // e.g. "D3", "F4", or MIDI number string
  time: number; // Start time in seconds (from 0)
  duration: number; // Duration in seconds
  velocity: number; // 0..1 normalized velocity
  beatPosition: number; // 0..3.99 within bar for downbeat accenting
  isChordRoll?: boolean;
  rollIndex?: number;
  instrumentVariant?: "primary" | "secondary"; // e.g. french_horn vs brass_section
}

export interface TransitionEvent {
  type: TransitionCue;
  time: number; // Exact target downbeat / section start time in seconds
  duration: number; // Pre-riser lead-in duration in seconds
  intensity: number; // 0..1
}

export interface LayerEnvelopePoint {
  time: number;
  active: boolean;
  energy: number;
  tension: number;
  dropSilence: boolean;
  isImpact?: boolean;
  entryStyle?: EntryStyle;
  exitStyle?: ExitStyle;
}

export interface ArrangedScore {
  plan: ScorePlan;
  notes: ArrangedNote[];
  transitions: TransitionEvent[];
  layerEnvelopes: Record<LayerName, LayerEnvelopePoint[]>;
  chordEvents: Array<{
    chord: string;
    time: number;
    duration: number;
    barIndex: number;
  }>;
}

export interface LayerMixerState {
  volume: number; // 0..1.5 (1.0 = 0dB)
  muted: boolean;
  solo: boolean;
  activity: number; // 0..1 live meter level
}

export type MixerMap = Record<LayerName, LayerMixerState>;

export type SoundPalette =
  | "cinematic_orchestra"
  | "modern_tech"
  | "indie_editorial"
  | "dark_hybrid";

export interface EngineSettings {
  reverbMix: number; // 0..1
  humanization: number; // 0..1
  tempoOverride: number | null; // null = use ScorePlan.bpm
  seed?: number; // Deterministic PRNG seed
  palette?: SoundPalette; // Curated instrument timbre palette
  brightness?: number; // 0..1 optional air/shimmer layer (vibraphone/marimba)
}

export type PlaybackStatus = "stopped" | "playing" | "paused";

export interface SampleLoadState {
  status: "idle" | "loading" | "ready" | "error";
  loadedCount: number;
  totalCount: number;
  currentInstrument: string;
  error?: string;
}

export const ALL_LAYERS: LayerName[] = [
  "drone",
  "piano",
  "cello",
  "pizzicato",
  "ostinato_strings",
  "full_strings",
  "brass",
  "choir",
  "woodwinds",
  "light_perc",
  "epic_drums",
];

export const LAYER_LABELS: Record<LayerName, string> = {
  drone: "Sub Drone",
  piano: "Grand Piano",
  cello: "Solo Cello",
  pizzicato: "Pizzicato",
  ostinato_strings: "Ostinato Strings",
  full_strings: "Full Strings",
  brass: "Brass & Horns",
  choir: "Choir SATB",
  woodwinds: "Winds & Harp",
  light_perc: "Light Perc",
  epic_drums: "Epic Drums",
};
