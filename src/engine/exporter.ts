import { audioBufferToWav16 } from "smplr";
import { arrangeScore } from "./arranger";
import {
  applyMixerToGraph,
  createOrchestralGraph,
  loadCustomHallIR,
  scheduleLayerAutomation,
  scheduleTransitionCues,
} from "./audioGraph";
import { humanizeScore } from "./humanizer";
import { SmplrInstrumentBank } from "./instrumentBank";
import {
  ALL_LAYERS,
  type EngineSettings,
  type LayerName,
  type MixerMap,
  type ScorePlan,
} from "./types";

export interface ExportProgress {
  stage: "preparing" | "loading_samples" | "rendering" | "encoding" | "done";
  percent: number;
  message: string;
}

export interface RenderedAudioResult {
  blob: Blob;
  stats: {
    rms: number;
    peak: number;
    durationSec: number;
    sampleRate: number;
  };
}

/**
 * Render the full ScorePlan offline using OfflineAudioContext (faster than real-time)
 * with the exact same sample bank, humanization, automation, reverb, and master limiter.
 * Returns both the 16-bit stereo WAV Blob and verified audio stats.
 */
export async function exportScoreToWavWithStats(
  plan: ScorePlan,
  settings: EngineSettings,
  mixer: MixerMap,
  onProgress?: (progress: ExportProgress) => void,
  tailSec = 3.0
): Promise<RenderedAudioResult> {
  onProgress?.({
    stage: "preparing",
    percent: 5,
    message: "Arranging & humanizing orchestral score...",
  });

  const seed = settings.seed ?? 42;
  const arranged = arrangeScore(plan, settings.tempoOverride, seed);
  const score = humanizeScore(arranged, settings.humanization, seed);

  const sampleRate = 44100;
  const safeTail = Math.max(0.5, Math.min(8, tailSec));
  const totalFrames = Math.ceil((plan.durationSec + safeTail) * sampleRate);

  const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);
  const palette = settings.palette ?? "cinematic_orchestra";
  const brightness = Math.max(0, Math.min(1, settings.brightness ?? 0));
  const graph = createOrchestralGraph(
    offlineCtx,
    settings.reverbMix,
    false,
    palette,
    plan.acousticSpace
  );
  await loadCustomHallIR(
    offlineCtx,
    graph,
    plan.acousticSpace ??
      (palette === "modern_tech" || palette === "indie_editorial"
        ? "chamber_hall"
        : "opera_hall")
  );
  applyMixerToGraph(graph, mixer);

  const destinations = {} as Record<LayerName, AudioNode>;
  for (const layer of ALL_LAYERS) {
    destinations[layer] = graph.channels[layer].input;
  }

  onProgress?.({
    stage: "loading_samples",
    percent: 15,
    message: "Binding cached orchestral samples...",
  });

  const bank = new SmplrInstrumentBank(palette, brightness > 0);
  const choirSubDestinations = {
    choir_bass: graph.choirSubBuses.choir_bass.input,
    choir_tenor: graph.choirSubBuses.choir_tenor.input,
    choir_alto: graph.choirSubBuses.choir_alto.input,
    choir_soprano: graph.choirSubBuses.choir_soprano.input,
  };
  await bank.load(
    offlineCtx,
    destinations,
    (loadState) => {
      const ratio =
        loadState.totalCount > 0 ? loadState.loadedCount / loadState.totalCount : 0;
      onProgress?.({
        stage: "loading_samples",
        percent: 15 + Math.round(ratio * 35),
        message: `Preparing ${loadState.currentInstrument || "samples"}...`,
      });
    },
    choirSubDestinations
  );

  onProgress?.({
    stage: "rendering",
    percent: 55,
    message: "Scheduling notes, automation & transitions...",
  });

  const startOffset = 0.05;
  scheduleLayerAutomation(graph, score, startOffset, 0);
  scheduleTransitionCues(offlineCtx, graph, score.transitions, startOffset, 0);

  for (const note of score.notes) {
    bank.playNote(
      note.layer,
      note.note,
      startOffset + note.time,
      note.duration,
      note.velocity,
      note.instrumentVariant ?? "primary"
    );

    if (
      brightness > 0 &&
      (note.layer === "piano" || note.layer === "pizzicato") &&
      !note.isChordRoll
    ) {
      const m = /^([A-Ga-g][#b]?)(-?\d+)$/.exec(note.note);
      if (m) {
        const oct = Number(m[2]);
        if (oct <= 5) {
          bank.playAirNote(
            `${m[1]}${oct + 1}`,
            startOffset + note.time,
            Math.min(note.duration, 0.45),
            Math.min(1, note.velocity * (0.28 + 0.42 * brightness))
          );
        }
      }
    }
  }

  onProgress?.({
    stage: "rendering",
    percent: 70,
    message: "Rendering offline audio buffer...",
  });

  const renderedBuffer = await offlineCtx.startRendering();
  bank.dispose();

  const stats = validateRenderedBuffer(renderedBuffer, plan.durationSec);

  onProgress?.({
    stage: "encoding",
    percent: 90,
    message: "Encoding 16-bit stereo WAV...",
  });

  const wavBlob = audioBufferToWav16(renderedBuffer);

  onProgress?.({
    stage: "done",
    percent: 100,
    message: "WAV export ready.",
  });

  return {
    blob: wavBlob,
    stats: {
      rms: stats.rms,
      peak: stats.peak,
      durationSec: stats.duration,
      sampleRate: renderedBuffer.sampleRate,
    },
  };
}

export async function exportScoreToWav(
  plan: ScorePlan,
  settings: EngineSettings,
  mixer: MixerMap,
  onProgress?: (progress: ExportProgress) => void,
  tailSec = 3.0
): Promise<Blob> {
  const result = await exportScoreToWavWithStats(
    plan,
    settings,
    mixer,
    onProgress,
    tailSec
  );
  return result.blob;
}

/**
 * Sanity-check rendered AudioBuffer: non-silent, finite samples, expected duration.
 */
export function validateRenderedBuffer(
  buffer: AudioBuffer,
  expectedMinDurationSec: number
): { rms: number; peak: number; duration: number } {
  if (buffer.numberOfChannels < 2) {
    throw new Error("Rendered audio buffer must be stereo (2 channels).");
  }
  if (buffer.duration < expectedMinDurationSec) {
    throw new Error(
      `Rendered duration (${buffer.duration.toFixed(2)}s) is shorter than score (${expectedMinDurationSec}s).`
    );
  }

  let sumSq = 0;
  let peak = 0;
  let totalSamples = 0;

  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = buffer.getChannelData(ch);
    totalSamples += data.length;
    for (let i = 0; i < data.length; i++) {
      const s = data[i];
      if (!Number.isFinite(s)) {
        throw new Error(`Invalid non-finite sample (${s}) in rendered audio.`);
      }
      const abs = Math.abs(s);
      if (abs > peak) peak = abs;
      sumSq += s * s;
    }
  }

  const rms = totalSamples > 0 ? Math.sqrt(sumSq / totalSamples) : 0;
  if (rms <= 0) {
    throw new Error("Rendered audio buffer is completely silent (RMS = 0).");
  }

  return { rms, peak, duration: buffer.duration };
}
