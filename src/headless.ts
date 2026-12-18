import { exportScoreToWavWithStats } from "./engine/exporter";
import {
  ALL_LAYERS,
  type EngineSettings,
  type MixerMap,
  type ScorePlan,
  type SoundPalette,
} from "./engine/types";
import { sanitizeScorePlan } from "./engine/validator";

function createDefaultMixer(): MixerMap {
  const map = {} as MixerMap;
  for (const layer of ALL_LAYERS) {
    map[layer] = {
      volume: layer === "drone" ? 0.85 : layer === "brass" ? 0.92 : 1.0,
      muted: false,
      solo: false,
      activity: 0,
    };
  }
  return map;
}

export interface HeadlessRenderOptions {
  reverbMix?: number;
  humanization?: number;
  tempoOverride?: number | null;
  tailSec?: number;
  seed?: number;
  palette?: SoundPalette;
  brightness?: number;
  strict?: boolean;
  soloLayer?: string;
}

export interface HeadlessRenderOutput {
  wavBase64: string;
  stats: {
    rms: number;
    peak: number;
    durationSec: number;
    sampleRate: number;
  };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  const parts: string[] = [];
  for (let i = 0; i < bytes.length; i += chunkSize) {
    parts.push(
      String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)))
    );
  }
  return btoa(parts.join(""));
}

declare global {
  interface Window {
    __renderScoreToWav: (
      rawPlan: ScorePlan,
      options?: HeadlessRenderOptions
    ) => Promise<HeadlessRenderOutput>;
  }
}

window.__renderScoreToWav = async (rawPlan, options = {}) => {
  const plan = sanitizeScorePlan(rawPlan, { strict: options.strict });
  const settings: EngineSettings = {
    reverbMix: options.reverbMix ?? 0.45,
    humanization: options.humanization ?? 0.85,
    tempoOverride: options.tempoOverride ?? null,
    seed: options.seed ?? 42,
    palette: options.palette ?? "cinematic_orchestra",
    brightness: options.brightness ?? 0,
  };
  const mixer = createDefaultMixer();
  if (options.soloLayer && options.soloLayer in mixer) {
    mixer[options.soloLayer as keyof MixerMap].solo = true;
  }
  const tailSec = options.tailSec ?? 3.0;

  const { blob, stats } = await exportScoreToWavWithStats(
    plan,
    settings,
    mixer,
    undefined,
    tailSec
  );

  const arrayBuffer = await blob.arrayBuffer();
  return {
    wavBase64: arrayBufferToBase64(arrayBuffer),
    stats,
  };
};
