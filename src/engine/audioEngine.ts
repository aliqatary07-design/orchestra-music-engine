import * as Tone from "tone";
import { arrangeScore } from "./arranger";
import {
  applyMixerToGraph,
  createOrchestralGraph,
  loadCustomHallIR,
  scheduleLayerAutomation,
  scheduleTransitionCues,
  type OrchestralGraph,
} from "./audioGraph";
import { humanizeScore } from "./humanizer";
import { SmplrInstrumentBank, type InstrumentBank } from "./instrumentBank";
import {
  ALL_LAYERS,
  type AcousticSpaceType,
  type ArrangedScore,
  type EngineSettings,
  type LayerName,
  type MixerMap,
  type PlaybackStatus,
  type SampleLoadState,
  type ScorePlan,
} from "./types";

export class OrchestraAudioEngine {
  private context: AudioContext | null = null;
  private graph: OrchestralGraph | null = null;
  private bank: InstrumentBank;
  private loadPromise: Promise<void> | null = null;
  private isLoaded = false;

  private currentScore: ArrangedScore | null = null;
  private scheduledEventIds: number[] = [];
  private transitionNodes: AudioNode[] = [];

  private status: PlaybackStatus = "stopped";
  private playheadSec = 0;
  private rafId: number | null = null;
  private meterBins = new Uint8Array(64);

  private onPlayhead?: (sec: number) => void;
  private onStatus?: (status: PlaybackStatus) => void;
  private onMeters?: (levels: Record<LayerName, number>) => void;
  private onLoadState?: (state: SampleLoadState) => void;

  constructor(bank?: InstrumentBank) {
    this.bank = bank ?? new SmplrInstrumentBank();
  }

  setCallbacks(callbacks: {
    onPlayhead?: (sec: number) => void;
    onStatus?: (status: PlaybackStatus) => void;
    onMeters?: (levels: Record<LayerName, number>) => void;
    onLoadState?: (state: SampleLoadState) => void;
  }): void {
    this.onPlayhead = callbacks.onPlayhead;
    this.onStatus = callbacks.onStatus;
    this.onMeters = callbacks.onMeters;
    this.onLoadState = callbacks.onLoadState;
  }

  /**
   * Unlock AudioContext on first user gesture and preload all orchestral samples.
   */
  async ensureReady(
    reverbMix = 0.45,
    acousticSpace?: AcousticSpaceType
  ): Promise<void> {
    if (!this.context) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const rawCtx = new AudioCtx();
      Tone.setContext(rawCtx);
      this.context = Tone.getContext().rawContext as AudioContext;
      this.graph = createOrchestralGraph(
        this.context,
        reverbMix,
        true,
        "cinematic_orchestra",
        acousticSpace
      );
      void loadCustomHallIR(
        this.context,
        this.graph,
        acousticSpace ?? "opera_hall"
      );
    }

    if (this.context.state === "suspended") {
      await this.context.resume();
    }
    await Tone.start();

    if (this.isLoaded) return;
    if (this.loadPromise) return this.loadPromise;

    const destinations = {} as Record<LayerName, AudioNode>;
    for (const layer of ALL_LAYERS) {
      destinations[layer] = this.graph!.channels[layer].input;
    }

    const choirSubDestinations = {
      choir_bass: this.graph!.choirSubBuses.choir_bass.input,
      choir_tenor: this.graph!.choirSubBuses.choir_tenor.input,
      choir_alto: this.graph!.choirSubBuses.choir_alto.input,
      choir_soprano: this.graph!.choirSubBuses.choir_soprano.input,
    };

    this.loadPromise = this.bank
      .load(
        this.context,
        destinations,
        (state) => {
          this.onLoadState?.(state);
        },
        choirSubDestinations
      )
      .then(() => {
        this.isLoaded = true;
      })
      .catch((err) => {
        this.loadPromise = null;
        this.onLoadState?.({
          status: "error",
          loadedCount: 0,
          totalCount: 9,
          currentInstrument: "",
          error: err instanceof Error ? err.message : "Failed to load samples",
        });
        throw err;
      });

    return this.loadPromise;
  }

  /**
   * Compile ScorePlan -> ArrangedScore -> HumanizedScore.
   */
  prepareScore(plan: ScorePlan, settings: EngineSettings): ArrangedScore {
    const seed = settings.seed ?? 42;
    const arranged = arrangeScore(plan, settings.tempoOverride, seed);
    const humanized = humanizeScore(arranged, settings.humanization, seed);
    this.currentScore = humanized;
    return humanized;
  }

  applyMixer(mixer: MixerMap): void {
    if (!this.graph) return;
    applyMixerToGraph(this.graph, mixer);
  }

  setReverbMix(mix: number): void {
    if (!this.graph || !this.context) return;
    this.graph.reverbWetGain.gain.setTargetAtTime(
      Math.max(0, Math.min(1, mix)) * 0.55,
      this.context.currentTime,
      0.04
    );
  }

  private clearScheduled(): void {
    const transport = Tone.getTransport();
    for (const id of this.scheduledEventIds) {
      transport.clear(id);
    }
    this.scheduledEventIds = [];
    transport.cancel(0);

    if (this.graph && this.context) {
      const now = this.context.currentTime;
      for (const layer of ALL_LAYERS) {
        this.graph.channels[layer].crossfadeGain.gain.cancelScheduledValues(now);
        this.graph.channels[layer].expressionGain.gain.cancelScheduledValues(now);
        this.graph.channels[layer].filter.frequency.cancelScheduledValues(now);
      }
    }

    for (const node of this.transitionNodes) {
      try {
        if ("stop" in node && typeof (node as AudioScheduledSourceNode).stop === "function") {
          (node as AudioScheduledSourceNode).stop();
        }
        node.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.transitionNodes = [];
    this.bank.stopAll();
  }

  async play(
    plan: ScorePlan,
    settings: EngineSettings,
    mixer: MixerMap,
    fromSec = this.playheadSec
  ): Promise<void> {
    await this.ensureReady(settings.reverbMix);
    if (!this.context || !this.graph) return;

    this.clearScheduled();
    const score = this.prepareScore(plan, settings);
    this.applyMixer(mixer);
    this.setReverbMix(settings.reverbMix);

    const startOffset = Math.max(0, Math.min(fromSec, plan.durationSec - 0.1));
    const transport = Tone.getTransport();
    transport.stop();
    transport.bpm.value = settings.tempoOverride ?? plan.bpm;
    transport.seconds = startOffset;

    // Schedule all humanized notes via Tone.Transport
    for (const note of score.notes) {
      if (note.time < startOffset - 0.02) continue;
      const id = transport.schedule((audioTime) => {
        this.bank.playNote(
          note.layer,
          note.note,
          audioTime,
          note.duration,
          note.velocity,
          note.instrumentVariant ?? "primary"
        );
      }, note.time);
      this.scheduledEventIds.push(id);
    }

    // Schedule end-of-score stop
    const endId = transport.schedule(() => {
      this.stop();
    }, plan.durationSec + 1.2);
    this.scheduledEventIds.push(endId);

    // Schedule LPF & crossfade automation + transition risers/impacts
    const now = this.context.currentTime + 0.03;
    scheduleLayerAutomation(this.graph, score, now, startOffset);
    this.transitionNodes = scheduleTransitionCues(
      this.context,
      this.graph,
      score.transitions,
      now,
      startOffset
    );

    transport.start(now, startOffset);
    this.status = "playing";
    this.onStatus?.("playing");
    this.startMeterLoop();
  }

  pause(): void {
    if (this.status !== "playing") return;
    const transport = Tone.getTransport();
    this.playheadSec = transport.seconds;
    transport.pause();
    this.bank.stopAll();
    this.status = "paused";
    this.onStatus?.("paused");
    this.stopMeterLoop();
  }

  stop(): void {
    const transport = Tone.getTransport();
    transport.stop();
    this.clearScheduled();
    this.playheadSec = 0;
    this.status = "stopped";
    this.onPlayhead?.(0);
    this.onStatus?.("stopped");
    this.stopMeterLoop();
    this.emitZeroMeters();
  }

  async seek(
    targetSec: number,
    plan: ScorePlan,
    settings: EngineSettings,
    mixer: MixerMap
  ): Promise<void> {
    const clamped = Math.max(0, Math.min(targetSec, plan.durationSec));
    this.playheadSec = clamped;
    this.onPlayhead?.(clamped);

    if (this.status === "playing") {
      await this.play(plan, settings, mixer, clamped);
    }
  }

  getStatus(): PlaybackStatus {
    return this.status;
  }

  getCurrentScore(): ArrangedScore | null {
    return this.currentScore;
  }

  private startMeterLoop(): void {
    this.stopMeterLoop();
    const tick = () => {
      if (this.status !== "playing") return;
      const transport = Tone.getTransport();
      this.playheadSec = transport.seconds;
      this.onPlayhead?.(this.playheadSec);

      if (this.graph && this.onMeters) {
        const levels = {} as Record<LayerName, number>;
        for (const layer of ALL_LAYERS) {
          const analyser = this.graph.channels[layer].analyser;
          if (!analyser) {
            levels[layer] = 0;
            continue;
          }
          analyser.getByteTimeDomainData(this.meterBins);
          let peak = 0;
          for (let i = 0; i < this.meterBins.length; i++) {
            const v = Math.abs(this.meterBins[i] - 128) / 128;
            if (v > peak) peak = v;
          }
          levels[layer] = Math.min(1, peak * 2.8);
        }
        this.onMeters(levels);
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private stopMeterLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private emitZeroMeters(): void {
    if (!this.onMeters) return;
    const zeros = {} as Record<LayerName, number>;
    for (const layer of ALL_LAYERS) {
      zeros[layer] = 0;
    }
    this.onMeters(zeros);
  }

  dispose(): void {
    this.stop();
    this.bank.dispose();
    if (this.context) {
      this.context.close().catch(() => {});
      this.context = null;
    }
  }
}
