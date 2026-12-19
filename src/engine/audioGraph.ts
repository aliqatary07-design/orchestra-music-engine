import { selectPhraseVowel, VOWEL_FORMANTS } from "./choirFormant";
import {
  ALL_LAYERS,
  type AcousticSpaceType,
  type ArrangedScore,
  type LayerName,
  type MixerMap,
  type SoundPalette,
  type TransitionEvent,
} from "./types";

const ACOUSTIC_SPACE_CONFIGS: Record<
  AcousticSpaceType,
  { durationSec: number; decayRate: number; preDelaySec: number; wetScale: number }
> = {
  dry_studio: { durationSec: 0.85, decayRate: 3.8, preDelaySec: 0.008, wetScale: 0.35 },
  chamber_hall: { durationSec: 1.45, decayRate: 2.9, preDelaySec: 0.015, wetScale: 0.48 },
  opera_hall: { durationSec: 2.6, decayRate: 2.45, preDelaySec: 0.024, wetScale: 0.58 },
  grand_cathedral: { durationSec: 2.9, decayRate: 2.4, preDelaySec: 0.028, wetScale: 0.45 },
};

export interface LayerChannelNodes {
  input: GainNode;
  calibrationGain: GainNode;
  warmthShaper?: WaveShaperNode;
  expressionGain: GainNode;
  crossfadeGain: GainNode;
  hpf: BiquadFilterNode;
  mudCutEq: BiquadFilterNode;
  deHarshEq: BiquadFilterNode;
  airEq: BiquadFilterNode;
  filter: BiquadFilterNode;
  panner: StereoPannerNode;
  dryGain: GainNode;
  preDelay: DelayNode;
  reverbSend: GainNode;
  analyser?: AnalyserNode;
}

export type ChoirSubBusName = "choir_bass" | "choir_tenor" | "choir_alto" | "choir_soprano";

export interface ChoirSubBusNodes {
  input: GainNode;
  hpf: BiquadFilterNode;
  f1: BiquadFilterNode;
  f2: BiquadFilterNode;
  preDelay: DelayNode;
  panner: StereoPannerNode;
}

export interface OrchestralGraph {
  channels: Record<LayerName, LayerChannelNodes>;
  choirSubBuses: Record<ChoirSubBusName, ChoirSubBusNodes>;
  orchestralBus: GainNode;
  reverbBus: GainNode;
  reverbWetGain: GainNode;
  convolver: ConvolverNode;
  masterCompressor: DynamicsCompressorNode;
  masterLimiter: DynamicsCompressorNode;
  masterAnalyser?: AnalyserNode;
  masterOut: GainNode;
  transitionBus: GainNode;
}

/**
 * Calibrated Orchestral Stereo Seating, Gain Calibration, HPF, and De-Harshing EQ.
 * Addresses Phase 1 findings:
 * - Cuts 250-600Hz mud on non-bass layers via HPF
 * - Tames harsh 2.5-4.5kHz peaks on strings/brass
 * - Calibrates patch loudness (e.g. full_strings 0.42x vs pizzicato 1.7x)
 * - Adds gentle high-shelf air for modern commercial clarity
 */
const LAYER_STAGING: Record<
  LayerName,
  {
    pan: number;
    dryGain: number;
    reverbSend: number;
    baseCutoff: number;
    maxCutoff: number;
    calibrationGain: number;
    hpfHz: number;
    mudCutDb: number;
    deHarshHz: number;
    deHarshDb: number;
    airHz: number;
    airDb: number;
    swellDepth: number;
    preDelaySec: number;
    warmthDrive: number;
  }
> = {
  drone: {
    pan: 0,
    dryGain: 1.0,
    reverbSend: 0.06,
    baseCutoff: 240,
    maxCutoff: 750,
    calibrationGain: 0.95,
    hpfHz: 32,
    mudCutDb: -3.0,
    deHarshHz: 3000,
    deHarshDb: 0,
    airHz: 7000,
    airDb: 0,
    swellDepth: 0.08,
    preDelaySec: 0.012,
    warmthDrive: 1.35,
  },
  piano: {
    pan: -0.18,
    dryGain: 1.0,
    reverbSend: 0.24,
    baseCutoff: 4500,
    maxCutoff: 16500,
    calibrationGain: 1.25,
    hpfHz: 185,
    mudCutDb: -4.5,
    deHarshHz: 3300,
    deHarshDb: -2.0,
    airHz: 5500,
    airDb: 4.5,
    swellDepth: 0,
    preDelaySec: 0.026,
    warmthDrive: 0,
  },
  cello: {
    pan: 0.28,
    dryGain: 0.98,
    reverbSend: 0.3,
    baseCutoff: 2200,
    maxCutoff: 10000,
    calibrationGain: 1.15,
    hpfHz: 145,
    mudCutDb: -3.5,
    deHarshHz: 3100,
    deHarshDb: -2.5,
    airHz: 6000,
    airDb: 2.0,
    swellDepth: 0.16,
    preDelaySec: 0.024,
    warmthDrive: 1.25,
  },
  pizzicato: {
    pan: 0.24,
    dryGain: 1.0,
    reverbSend: 0.22,
    baseCutoff: 5500,
    maxCutoff: 16500,
    calibrationGain: 1.85,
    hpfHz: 260,
    mudCutDb: -5.0,
    deHarshHz: 3400,
    deHarshDb: -1.5,
    airHz: 5500,
    airDb: 5.0,
    swellDepth: 0,
    preDelaySec: 0.026,
    warmthDrive: 0,
  },
  ostinato_strings: {
    pan: -0.32,
    dryGain: 0.94,
    reverbSend: 0.3,
    baseCutoff: 3800,
    maxCutoff: 13000,
    calibrationGain: 0.85,
    hpfHz: 260,
    mudCutDb: -4.5,
    deHarshHz: 3200,
    deHarshDb: -4.0,
    airHz: 6000,
    airDb: 3.5,
    swellDepth: 0.06,
    preDelaySec: 0.016,
    warmthDrive: 0,
  },
  full_strings: {
    pan: 0.1,
    dryGain: 0.92,
    reverbSend: 0.44,
    baseCutoff: 2400,
    maxCutoff: 11500,
    calibrationGain: 0.42,
    hpfHz: 240,
    mudCutDb: -5.0,
    deHarshHz: 3200,
    deHarshDb: -4.5,
    airHz: 6000,
    airDb: 3.5,
    swellDepth: 0.22,
    preDelaySec: 0.016,
    warmthDrive: 0,
  },
  brass: {
    pan: -0.14,
    dryGain: 0.86,
    reverbSend: 0.42,
    baseCutoff: 1800,
    maxCutoff: 8800,
    calibrationGain: 0.78,
    hpfHz: 200,
    mudCutDb: -4.0,
    deHarshHz: 2900,
    deHarshDb: -3.5,
    airHz: 6500,
    airDb: 1.5,
    swellDepth: 0.2,
    preDelaySec: 0.008,
    warmthDrive: 1.3,
  },
  choir: {
    pan: 0.0,
    dryGain: 0.94,
    reverbSend: 0.34,
    baseCutoff: 1600,
    maxCutoff: 8800,
    calibrationGain: 1.22,
    hpfHz: 145,
    mudCutDb: -3.2,
    deHarshHz: 3200,
    deHarshDb: -2.8,
    airHz: 6000,
    airDb: 2.0,
    swellDepth: 0.2,
    preDelaySec: 0.012,
    warmthDrive: 1.1,
  },
  woodwinds: {
    pan: -0.24,
    dryGain: 0.94,
    reverbSend: 0.36,
    baseCutoff: 2800,
    maxCutoff: 12000,
    calibrationGain: 1.05,
    hpfHz: 210,
    mudCutDb: -3.5,
    deHarshHz: 3200,
    deHarshDb: -2.0,
    airHz: 6000,
    airDb: 3.0,
    swellDepth: 0.12,
    preDelaySec: 0.016,
    warmthDrive: 0,
  },
  light_perc: {
    pan: 0.14,
    dryGain: 1.0,
    reverbSend: 0.18,
    baseCutoff: 7500,
    maxCutoff: 18000,
    calibrationGain: 1.55,
    hpfHz: 240,
    mudCutDb: -3.5,
    deHarshHz: 3800,
    deHarshDb: -1.5,
    airHz: 5500,
    airDb: 5.5,
    swellDepth: 0,
    preDelaySec: 0.026,
    warmthDrive: 0,
  },
  epic_drums: {
    pan: 0,
    dryGain: 0.86,
    reverbSend: 0.26,
    baseCutoff: 2400,
    maxCutoff: 10000,
    calibrationGain: 0.92,
    hpfHz: 36,
    mudCutDb: -3.0,
    deHarshHz: 3200,
    deHarshDb: -1.5,
    airHz: 6500,
    airDb: 2.0,
    swellDepth: 0,
    preDelaySec: 0.008,
    warmthDrive: 1.2,
  },
};

function createAnalogWarmthCurve(drive: number): Float32Array<ArrayBuffer> {
  const samples = 1024;
  const buffer = new ArrayBuffer(samples * 4);
  const curve = new Float32Array(buffer);
  const norm = Math.tanh(drive);
  for (let i = 0; i < samples; i++) {
    const x = (i * 2) / (samples - 1) - 1;
    curve[i] = Math.tanh(x * drive) / norm;
  }
  return curve;
}

/**
 * Procedurally generate a stereo-widened, RMS-normalized Impulse Response
 * with early-reflection taps and palette-aware room sizing (inspired by reverbGen).
 */
export function createConcertHallIR(
  context: BaseAudioContext,
  durationSec = 2.4,
  decayRate = 2.6,
  preDelaySec = 0.022
): AudioBuffer {
  const sampleRate = context.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const impulse = context.createBuffer(2, length, sampleRate);
  const left = impulse.getChannelData(0);
  const right = impulse.getChannelData(1);

  const preDelaySamples = Math.floor(sampleRate * preDelaySec);
  // Discrete early-reflection taps (in seconds) for natural room width
  const earlyTaps = [
    { delay: preDelaySec * 0.7, gainL: 0.32, gainR: 0.14 },
    { delay: preDelaySec * 1.15, gainL: 0.12, gainR: 0.28 },
    { delay: preDelaySec * 1.65, gainL: 0.2, gainR: 0.18 },
  ];

  let lpL = 0;
  let lpR = 0;
  let sumSq = 0;

  for (let i = 0; i < length; i++) {
    if (i < preDelaySamples) {
      left[i] = 0;
      right[i] = 0;
      continue;
    }
    const t = (i - preDelaySamples) / (length - preDelaySamples);
    const envelope = Math.pow(1 - t, decayRate);

    const noiseL = Math.random() * 2 - 1;
    const noiseR = Math.random() * 2 - 1;

    // Darker reverb tail to prevent metallic high-mid wash
    const damp = 0.18 + 0.42 * (1 - t);
    lpL = lpL + damp * (noiseL - lpL);
    lpR = lpR + damp * (noiseR - lpR);

    const sL = lpL * envelope;
    const sR = lpR * envelope;
    left[i] = sL;
    right[i] = sR;
    sumSq += sL * sL + sR * sR;
  }

  for (const tap of earlyTaps) {
    const idx = Math.floor(tap.delay * sampleRate);
    if (idx > 0 && idx < length) {
      left[idx] += tap.gainL;
      right[idx] += tap.gainR;
      sumSq += tap.gainL * tap.gainL + tap.gainR * tap.gainR;
    }
  }

  const rms = Math.sqrt(sumSq / (length * 2));
  const normGain = rms > 0 ? 0.04 / rms : 1;
  for (let i = 0; i < length; i++) {
    left[i] *= normGain;
    right[i] *= normGain;
  }

  return impulse;
}

/**
 * Attempt to load a real recorded CC0/custom hall Impulse Response WAV from /ir/<space>.wav.
 * Safely falls back to the procedural concert hall IR if the file is absent or fails to decode.
 */
export async function loadCustomHallIR(
  context: BaseAudioContext,
  graph: OrchestralGraph,
  acousticSpace: AcousticSpaceType = "opera_hall",
  basePath = "/ir"
): Promise<boolean> {
  if (typeof fetch !== "function") return false;
  const url = `${basePath.replace(/\/$/, "")}/${acousticSpace}.wav`;
  try {
    const resp = await fetch(url);
    if (!resp.ok) return false;
    const arrayBuf = await resp.arrayBuffer();
    if (arrayBuf.byteLength < 1024) return false;
    const decoded = await context.decodeAudioData(arrayBuf.slice(0));
    graph.convolver.buffer = decoded;
    return true;
  } catch {
    return false;
  }
}

/**
 * Build the complete orchestral routing graph with HPF, De-Harshing EQ,
 * Dark Concert Hall Reverb, Glue Compression, and -1 dBTP Brickwall Limiter.
 */
export function createOrchestralGraph(
  context: BaseAudioContext,
  reverbMix = 0.45,
  withAnalysers = true,
  palette: SoundPalette = "cinematic_orchestra",
  acousticSpace?: AcousticSpaceType
): OrchestralGraph {
  const orchestralBus = context.createGain();
  orchestralBus.gain.value = 0.88;

  const reverbBus = context.createGain();
  reverbBus.gain.value = 1.0;

  // High-pass & low-pass the reverb send so hall tail stays warm and mud-free
  const reverbHpf = context.createBiquadFilter();
  reverbHpf.type = "highpass";
  reverbHpf.frequency.value = 220;

  const reverbLpf = context.createBiquadFilter();
  reverbLpf.type = "lowpass";
  reverbLpf.frequency.value = 6500;

  const convolver = context.createConvolver();
  const isTightSpace = palette === "modern_tech" || palette === "indie_editorial";
  const resolvedSpace: AcousticSpaceType =
    acousticSpace ?? (isTightSpace ? "chamber_hall" : "opera_hall");
  const spaceCfg = ACOUSTIC_SPACE_CONFIGS[resolvedSpace];
  convolver.buffer = createConcertHallIR(
    context,
    spaceCfg.durationSec,
    spaceCfg.decayRate,
    spaceCfg.preDelaySec
  );

  const reverbWetGain = context.createGain();
  reverbWetGain.gain.value = Math.max(0, Math.min(1, reverbMix)) * spaceCfg.wetScale;

  const transitionBus = context.createGain();
  transitionBus.gain.value = 0.85;

  // Glue Compressor
  const masterCompressor = context.createDynamicsCompressor();
  masterCompressor.threshold.value = -16;
  masterCompressor.knee.value = 10;
  masterCompressor.ratio.value = 2.8;
  masterCompressor.attack.value = 0.012;
  masterCompressor.release.value = 0.18;

  // Sub-bass warmth + Low-mid mud cut + Air clarity
  // For modern_tech, tilt away from sub-bass dominance and lift upper presence
  const isModernTech = palette === "modern_tech";
  const lowWarmth = context.createBiquadFilter();
  lowWarmth.type = "lowshelf";
  lowWarmth.frequency.value = isModernTech ? 90 : 75;
  lowWarmth.gain.value = isModernTech ? -3.5 : 2.5;

  const mudDip = context.createBiquadFilter();
  mudDip.type = "peaking";
  mudDip.frequency.value = 360;
  mudDip.Q.value = 1.05;
  mudDip.gain.value = -4.0;

  const isWarmOrchestral =
    palette === "cinematic_orchestra" || palette === "dark_hybrid";

  const airShelf = context.createBiquadFilter();
  airShelf.type = "highshelf";
  airShelf.frequency.value = isModernTech ? 3200 : 6200;
  airShelf.gain.value = isModernTech ? 5.5 : isWarmOrchestral ? 0.5 : 3.5;

  // Makeup gain targeting -14 to -15.5 LUFS web-video loudness
  const makeupGain = context.createGain();
  makeupGain.gain.value = 1.32;

  // Brickwall Limiter (relaxed for orchestral dynamic headroom while keeping peak <= 1.0)
  const masterLimiter = context.createDynamicsCompressor();
  masterLimiter.threshold.value = isWarmOrchestral ? -1.8 : -2.0;
  masterLimiter.knee.value = isWarmOrchestral ? 2.0 : 0.0;
  masterLimiter.ratio.value = isWarmOrchestral ? 16 : 20;
  masterLimiter.attack.value = isWarmOrchestral ? 0.002 : 0.001;
  masterLimiter.release.value = isWarmOrchestral ? 0.1 : 0.06;

  // Soft safety ceiling guarantees zero float overshoot > 0.94 on brutal impacts
  const safetyClipper = context.createWaveShaper();
  safetyClipper.oversample = "2x";
  const clipSamples = 1024;
  const clipBuf = new ArrayBuffer(clipSamples * 4);
  const clipCurve = new Float32Array(clipBuf);
  const ceil = 0.94;
  for (let i = 0; i < clipSamples; i++) {
    const x = (i * 2) / (clipSamples - 1) - 1;
    clipCurve[i] = Math.tanh(x / ceil) * ceil;
  }
  safetyClipper.curve = clipCurve;

  const masterOut = context.createGain();
  masterOut.gain.value = 0.92;

  let masterAnalyser: AnalyserNode | undefined;
  if (withAnalysers && "createAnalyser" in context) {
    masterAnalyser = context.createAnalyser();
    masterAnalyser.fftSize = 256;
  }

  orchestralBus.connect(masterCompressor);
  transitionBus.connect(masterCompressor);
  reverbBus.connect(reverbHpf);
  reverbHpf.connect(reverbLpf);

  // Early Reflections Delay Matrix (11ms, 17ms, 23ms, 31ms) for physical room depth
  const erMix = context.createGain();
  erMix.gain.value = 0.22;
  const erTaps = [
    { delay: 0.011, pan: -0.6, gain: 0.45 },
    { delay: 0.017, pan: 0.65, gain: 0.38 },
    { delay: 0.023, pan: -0.4, gain: 0.3 },
    { delay: 0.031, pan: 0.45, gain: 0.25 },
  ];
  for (const tap of erTaps) {
    const dNode = context.createDelay(0.1);
    dNode.delayTime.value = tap.delay;
    const gNode = context.createGain();
    gNode.gain.value = tap.gain;
    const pNode = context.createStereoPanner();
    pNode.pan.value = tap.pan;
    reverbLpf.connect(dNode);
    dNode.connect(gNode);
    gNode.connect(pNode);
    pNode.connect(erMix);
  }
  erMix.connect(masterCompressor);

  reverbLpf.connect(convolver);
  convolver.connect(reverbWetGain);
  reverbWetGain.connect(masterCompressor);

  masterCompressor.connect(lowWarmth);
  lowWarmth.connect(mudDip);
  mudDip.connect(airShelf);
  airShelf.connect(makeupGain);
  makeupGain.connect(masterLimiter);
  masterLimiter.connect(safetyClipper);
  if (masterAnalyser) {
    safetyClipper.connect(masterAnalyser);
    masterAnalyser.connect(masterOut);
  } else {
    safetyClipper.connect(masterOut);
  }
  masterOut.connect(context.destination);

  const channels = {} as Record<LayerName, LayerChannelNodes>;

  for (const layer of ALL_LAYERS) {
    const cfg = LAYER_STAGING[layer];
    const input = context.createGain();
    input.gain.value = 1.0;

    const calibrationGain = context.createGain();
    calibrationGain.gain.value = cfg.calibrationGain;

    const expressionGain = context.createGain();
    expressionGain.gain.value = 1.0;

    const crossfadeGain = context.createGain();
    crossfadeGain.gain.value = 1.0;

    const hpf = context.createBiquadFilter();
    hpf.type = "highpass";
    hpf.frequency.value = cfg.hpfHz;

    const mudCutEq = context.createBiquadFilter();
    mudCutEq.type = "peaking";
    mudCutEq.frequency.value = 360;
    mudCutEq.Q.value = 1.1;
    mudCutEq.gain.value = isWarmOrchestral ? cfg.mudCutDb * 0.55 : cfg.mudCutDb;

    const deHarshEq = context.createBiquadFilter();
    deHarshEq.type = "peaking";
    deHarshEq.frequency.value = cfg.deHarshHz;
    deHarshEq.Q.value = 1.4;
    deHarshEq.gain.value = cfg.deHarshDb;

    const airEq = context.createBiquadFilter();
    airEq.type = "highshelf";
    airEq.frequency.value = cfg.airHz;
    airEq.gain.value = isWarmOrchestral ? Math.min(cfg.airDb, 0.5) : cfg.airDb;

    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cfg.maxCutoff;
    filter.Q.value = layer === "drone" ? 1.1 : 0.7;

    const panner = context.createStereoPanner();
    panner.pan.value = cfg.pan;

    const dryGain = context.createGain();
    dryGain.gain.value = cfg.dryGain;

    const preDelay = context.createDelay(0.1);
    preDelay.delayTime.value = cfg.preDelaySec;

    const reverbSend = context.createGain();
    reverbSend.gain.value = cfg.reverbSend;

    let warmthShaper: WaveShaperNode | undefined;
    if (cfg.warmthDrive > 0) {
      warmthShaper = context.createWaveShaper();
      warmthShaper.curve = createAnalogWarmthCurve(cfg.warmthDrive);
      warmthShaper.oversample = "2x";
    }

    let analyser: AnalyserNode | undefined;
    if (withAnalysers && "createAnalyser" in context) {
      analyser = context.createAnalyser();
      analyser.fftSize = 128;
    }

    input.connect(calibrationGain);
    if (warmthShaper) {
      calibrationGain.connect(warmthShaper);
      warmthShaper.connect(expressionGain);
    } else {
      calibrationGain.connect(expressionGain);
    }
    expressionGain.connect(crossfadeGain);
    crossfadeGain.connect(hpf);
    hpf.connect(mudCutEq);
    mudCutEq.connect(deHarshEq);
    deHarshEq.connect(airEq);
    airEq.connect(filter);
    filter.connect(panner);

    if (analyser) {
      panner.connect(analyser);
      analyser.connect(dryGain);
      analyser.connect(preDelay);
    } else {
      panner.connect(dryGain);
      panner.connect(preDelay);
    }

    preDelay.connect(reverbSend);
    dryGain.connect(orchestralBus);
    reverbSend.connect(reverbBus);

    channels[layer] = {
      input,
      calibrationGain,
      warmthShaper,
      expressionGain,
      crossfadeGain,
      hpf,
      mudCutEq,
      deHarshEq,
      airEq,
      filter,
      panner,
      dryGain,
      preDelay,
      reverbSend,
      analyser,
    };
  }

  const choirSubBuses = {} as Record<ChoirSubBusName, ChoirSubBusNodes>;
  const subSpecs: Record<
    ChoirSubBusName,
    { pan: number; hpfHz: number; preDelaySec: number; gain: number }
  > = {
    choir_bass: { pan: -0.14, hpfHz: 100, preDelaySec: 0.01, gain: 0.96 },
    choir_tenor: { pan: 0.26, hpfHz: 160, preDelaySec: 0.016, gain: 1.02 },
    choir_alto: { pan: -0.38, hpfHz: 210, preDelaySec: 0.022, gain: 0.98 },
    choir_soprano: { pan: 0.44, hpfHz: 280, preDelaySec: 0.03, gain: 1.15 },
  };
  for (const subName of Object.keys(subSpecs) as ChoirSubBusName[]) {
    const spec = subSpecs[subName];
    const input = context.createGain();
    input.gain.value = spec.gain;

    const hpf = context.createBiquadFilter();
    hpf.type = "highpass";
    hpf.frequency.value = spec.hpfHz;

    const f1 = context.createBiquadFilter();
    f1.type = "peaking";
    f1.frequency.value = VOWEL_FORMANTS.oh.f1;
    f1.Q.value = VOWEL_FORMANTS.oh.q1;
    f1.gain.value = VOWEL_FORMANTS.oh.gainDb;

    const f2 = context.createBiquadFilter();
    f2.type = "peaking";
    f2.frequency.value = VOWEL_FORMANTS.oh.f2;
    f2.Q.value = VOWEL_FORMANTS.oh.q2;
    f2.gain.value = VOWEL_FORMANTS.oh.gainDb * 0.85;

    const preDelay = context.createDelay(0.08);
    preDelay.delayTime.value = spec.preDelaySec;

    const panner = context.createStereoPanner();
    panner.pan.value = spec.pan;

    input.connect(hpf);
    hpf.connect(f1);
    f1.connect(f2);
    f2.connect(preDelay);
    preDelay.connect(panner);
    panner.connect(channels.choir.input);

    choirSubBuses[subName] = { input, hpf, f1, f2, preDelay, panner };
  }

  return {
    channels,
    choirSubBuses,
    orchestralBus,
    reverbBus,
    reverbWetGain,
    convolver,
    masterCompressor,
    masterLimiter,
    masterAnalyser,
    masterOut,
    transitionBus,
  };
}

export function applyMixerToGraph(graph: OrchestralGraph, mixer: MixerMap): void {
  const anySolo = ALL_LAYERS.some((l) => mixer[l].solo);
  for (const layer of ALL_LAYERS) {
    const state = mixer[layer];
    const audible = anySolo ? state.solo && !state.muted : !state.muted;
    graph.channels[layer].input.gain.value = audible ? state.volume : 0;
  }
}

export function scheduleLayerAutomation(
  graph: OrchestralGraph,
  score: ArrangedScore,
  startTimeOffset: number,
  playbackOffsetSec = 0
): void {
  for (const layer of ALL_LAYERS) {
    const ch = graph.channels[layer];
    const cfg = LAYER_STAGING[layer];
    const points = score.layerEnvelopes[layer];
    if (!points || points.length === 0) continue;

    ch.crossfadeGain.gain.cancelScheduledValues(startTimeOffset);
    ch.expressionGain.gain.cancelScheduledValues(startTimeOffset);
    ch.filter.frequency.cancelScheduledValues(startTimeOffset);

    // Per-bar CC11-style expression swells for sustained orchestral/vocal layers
    if (cfg.swellDepth > 0 && score.chordEvents.length > 0) {
      ch.expressionGain.gain.setValueAtTime(1.0 - cfg.swellDepth * 0.5, startTimeOffset);
      for (const ce of score.chordEvents) {
        if (ce.time + ce.duration <= playbackOffsetSec) continue;
        const bStart = Math.max(
          startTimeOffset,
          startTimeOffset + (ce.time - playbackOffsetSec)
        );
        const bEnd = startTimeOffset + (ce.time + ce.duration - playbackOffsetSec);
        const bSpan = bEnd - bStart;
        if (bSpan < 0.35) continue;
        const low = Math.max(0.5, 1.0 - cfg.swellDepth * 0.7);
        const high = Math.min(1.25, 1.0 + cfg.swellDepth * 0.45);
        ch.expressionGain.gain.setValueAtTime(low, bStart);
        ch.expressionGain.gain.linearRampToValueAtTime(high, bStart + bSpan * 0.48);
        ch.expressionGain.gain.linearRampToValueAtTime(low + 0.04, bEnd - 0.02);

        // Coupled CC1-style timbral brightness hairpin (sustained orchestral instruments brighten as they swell)
        if (layer === "full_strings" || layer === "brass" || layer === "cello" || layer === "choir") {
          const baseF = Math.max(120, cfg.baseCutoff);
          const peakF = Math.min(cfg.maxCutoff, baseF + (cfg.maxCutoff - baseF) * 0.65);
          ch.filter.frequency.setValueAtTime(baseF, bStart);
          ch.filter.frequency.linearRampToValueAtTime(peakF, bStart + bSpan * 0.48);
          ch.filter.frequency.linearRampToValueAtTime(baseF * 1.15, bEnd - 0.02);
        }
      }

      // Live F1/F2 vowel-formant morphing across the 4 stereo choir sub-buses
      if (layer === "choir" && graph.choirSubBuses) {
        const subNames = Object.keys(graph.choirSubBuses) as ChoirSubBusName[];
        for (const [sIdx, subName] of subNames.entries()) {
          const sub = graph.choirSubBuses[subName];
          sub.f1.frequency.cancelScheduledValues(startTimeOffset);
          sub.f2.frequency.cancelScheduledValues(startTimeOffset);
          for (const ce of score.chordEvents) {
            if (ce.time + ce.duration <= playbackOffsetSec) continue;
            const bStart = Math.max(
              startTimeOffset,
              startTimeOffset + (ce.time - playbackOffsetSec)
            );
            const bSpan = ce.duration;
            if (bSpan < 0.35) continue;
            const activeEnv =
              points.reduce((acc, p) => (p.time <= ce.time + 0.05 ? p : acc), points[0]);
            const vowel = selectPhraseVowel(
              ce.barIndex + (sIdx >= 2 ? 0 : 1),
              activeEnv.energy,
              activeEnv.tension
            );
            const spec = VOWEL_FORMANTS[vowel];
            const glideEnd = bStart + Math.min(bSpan * 0.65, 1.8);
            sub.f1.frequency.linearRampToValueAtTime(spec.f1, glideEnd);
            sub.f1.Q.linearRampToValueAtTime(spec.q1, glideEnd);
            sub.f1.gain.linearRampToValueAtTime(spec.gainDb, glideEnd);
            sub.f2.frequency.linearRampToValueAtTime(spec.f2, glideEnd);
            sub.f2.Q.linearRampToValueAtTime(spec.q2, glideEnd);
            sub.f2.gain.linearRampToValueAtTime(spec.gainDb * 0.85, glideEnd);
          }
        }
      }
    } else {
      ch.expressionGain.gain.setValueAtTime(1.0, startTimeOffset);
    }

    let initPoint = points[0];
    for (const p of points) {
      if (p.time <= playbackOffsetSec) initPoint = p;
    }

    ch.crossfadeGain.gain.setValueAtTime(
      initPoint.active ? 1.0 : 0.0,
      startTimeOffset
    );
    const initCutoff = Math.max(
      80,
      cfg.baseCutoff + (cfg.maxCutoff - cfg.baseCutoff) * initPoint.energy
    );
    ch.filter.frequency.setValueAtTime(initCutoff, startTimeOffset);

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      if (p.time <= playbackOffsetSec) continue;

      const atTime = Math.max(
        startTimeOffset,
        startTimeOffset + (p.time - playbackOffsetSec)
      );
      const targetGain = p.active ? 1.0 : 0.0;
      const targetCutoff = Math.max(
        80,
        cfg.baseCutoff + (cfg.maxCutoff - cfg.baseCutoff) * p.energy
      );

      if (p.dropSilence) {
        const prevActive = points[i - 1]?.active ? 1.0 : 0.0;
        const declickEnd = atTime + 0.04;
        ch.crossfadeGain.gain.setValueAtTime(prevActive, atTime);
        ch.crossfadeGain.gain.linearRampToValueAtTime(targetGain, declickEnd);
        ch.filter.frequency.linearRampToValueAtTime(targetCutoff, declickEnd);
      } else {
        const prevActive = points[i - 1]?.active ? 1.0 : 0.0;
        if (prevActive === 0 && targetGain === 1) {
          const requested = p.entryStyle ?? "auto";
          const isInstantLayer =
            layer === "epic_drums" ||
            layer === "pizzicato" ||
            layer === "light_perc" ||
            layer === "piano";
          const isWindOrBrass = layer === "brass" || layer === "woodwinds";
          const style =
            requested !== "auto"
              ? requested
              : isInstantLayer
              ? "immediate"
              : isWindOrBrass && (p.isImpact || p.energy >= 0.72)
              ? "marcato"
              : isWindOrBrass
              ? "fade"
              : p.isImpact
              ? "immediate"
              : "fade";

          if (style === "immediate") {
            // Instant acoustic attack (10ms de-click only — no forced fade-in)
            ch.crossfadeGain.gain.setValueAtTime(0.0, atTime);
            ch.crossfadeGain.gain.linearRampToValueAtTime(1.0, atTime + 0.01);
            ch.filter.frequency.setValueAtTime(targetCutoff, atTime);
          } else if (style === "marcato") {
            // Heavy orchestral bite / sforzando-like punch settling cleanly
            ch.crossfadeGain.gain.setValueAtTime(0.0, atTime);
            ch.crossfadeGain.gain.linearRampToValueAtTime(1.12, atTime + 0.032);
            ch.crossfadeGain.gain.linearRampToValueAtTime(1.0, atTime + 0.22);
            ch.filter.frequency.setValueAtTime(targetCutoff, atTime);
          } else if (style === "swell") {
            ch.crossfadeGain.gain.setValueAtTime(0.0, atTime);
            ch.crossfadeGain.gain.linearRampToValueAtTime(1.0, atTime + 0.95);
            ch.filter.frequency.linearRampToValueAtTime(targetCutoff, atTime + 0.9);
          } else {
            // Classic smooth orchestral fade-in
            const fadeDur = isWindOrBrass ? 0.18 : 0.55;
            ch.crossfadeGain.gain.setValueAtTime(0.0, atTime);
            ch.crossfadeGain.gain.linearRampToValueAtTime(1.0, atTime + fadeDur);
            ch.filter.frequency.linearRampToValueAtTime(targetCutoff, atTime + 0.4);
          }
        } else if (prevActive === 1 && targetGain === 0) {
          const requestedExit = p.exitStyle ?? "auto";
          const isRingingLayer =
            layer === "piano" || layer === "epic_drums" || layer === "pizzicato";
          const exitStyle =
            requestedExit !== "auto"
              ? requestedExit
              : isRingingLayer
              ? "ring"
              : "fade";
          const exitDur =
            exitStyle === "cut" ? 0.03 : exitStyle === "ring" ? 1.4 : 0.85;
          ch.crossfadeGain.gain.setValueAtTime(1.0, atTime);
          ch.crossfadeGain.gain.linearRampToValueAtTime(0.0, atTime + exitDur);
          ch.filter.frequency.linearRampToValueAtTime(targetCutoff, atTime + Math.min(exitDur, 0.4));
        } else {
          ch.filter.frequency.linearRampToValueAtTime(targetCutoff, atTime + 0.4);
        }
      }
    }
  }
}

export function scheduleTransitionCues(
  context: BaseAudioContext,
  graph: OrchestralGraph,
  transitions: TransitionEvent[],
  startTimeOffset: number,
  playbackOffsetSec = 0
): AudioNode[] {
  const createdNodes: AudioNode[] = [];

  for (const tr of transitions) {
    const targetTime = startTimeOffset + (tr.time - playbackOffsetSec);
    if (targetTime < startTimeOffset - 0.1) continue;

    if (tr.type === "riser" || tr.type === "swell") {
      const dur = tr.duration;
      const riserStart = Math.max(startTimeOffset, targetTime - dur);
      const actualDur = targetTime - riserStart;
      if (actualDur <= 0.15) continue;

      // Long natural cinematic tail so whoosh/swell never cuts off abruptly after the downbeat
      const releaseTail = tr.type === "riser" ? 1.8 : 2.2;
      const midDecay = targetTime + releaseTail * 0.28;
      const fadeEnd = targetTime + releaseTail;
      const totalDur = actualDur + releaseTail + 0.12;
      const bufLen = Math.floor(context.sampleRate * totalDur);
      const noiseBuf = context.createBuffer(2, bufLen, context.sampleRate);
      for (let ch = 0; ch < 2; ch++) {
        const data = noiseBuf.getChannelData(ch);
        for (let i = 0; i < bufLen; i++) {
          data[i] = Math.random() * 2 - 1;
        }
      }

      const noiseSrc = context.createBufferSource();
      noiseSrc.buffer = noiseBuf;

      const bpFilter = context.createBiquadFilter();
      bpFilter.type = "bandpass";
      bpFilter.Q.value = tr.type === "riser" ? 1.8 : 1.1;
      bpFilter.frequency.setValueAtTime(140, riserStart);
      bpFilter.frequency.exponentialRampToValueAtTime(
        tr.type === "riser" ? 3600 : 1900,
        targetTime
      );
      bpFilter.frequency.exponentialRampToValueAtTime(
        tr.type === "riser" ? 1100 : 750,
        midDecay
      );
      bpFilter.frequency.exponentialRampToValueAtTime(240, fadeEnd);

      const peakGain = Math.max(0.001, 0.2 * tr.intensity);
      const peakTime = Math.max(riserStart + 0.04, targetTime - 0.03);
      const midRise = riserStart + actualDur * 0.55;
      const envGain = context.createGain();
      envGain.gain.setValueAtTime(0.0001, riserStart);
      // Two-stage rise: audible warm body earlier, smooth bloom into the downbeat
      envGain.gain.exponentialRampToValueAtTime(
        Math.max(0.0005, peakGain * 0.3),
        midRise
      );
      envGain.gain.exponentialRampToValueAtTime(peakGain, peakTime);
      // Two-stage release: gentle exhale right past the peak, then long airy fade-out
      envGain.gain.exponentialRampToValueAtTime(
        Math.max(0.0005, peakGain * 0.28),
        midDecay
      );
      envGain.gain.exponentialRampToValueAtTime(0.0001, fadeEnd);
      envGain.gain.linearRampToValueAtTime(0, fadeEnd + 0.06);

      noiseSrc.connect(bpFilter);
      bpFilter.connect(envGain);
      envGain.connect(graph.transitionBus);
      envGain.connect(graph.reverbBus);

      noiseSrc.start(riserStart);
      noiseSrc.stop(fadeEnd + 0.08);
      createdNodes.push(noiseSrc);
    }

    if (tr.type === "impact" || tr.type === "riser") {
      const osc = context.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(90, targetTime);
      osc.frequency.exponentialRampToValueAtTime(34, targetTime + 1.1);

      const subGain = context.createGain();
      subGain.gain.setValueAtTime(0.0001, targetTime);
      subGain.gain.linearRampToValueAtTime(
        Math.max(0.001, 0.45 * tr.intensity),
        targetTime + 0.02
      );
      subGain.gain.exponentialRampToValueAtTime(0.0001, targetTime + 1.85);

      osc.connect(subGain);
      subGain.connect(graph.transitionBus);

      osc.start(targetTime);
      osc.stop(targetTime + 1.9);
      createdNodes.push(osc);
    }
  }

  return createdNodes;
}
