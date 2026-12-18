import { Note } from "@tonaljs/tonal";
import {
  CacheStorage,
  DrumMachine,
  ElectricPiano,
  Mellotron,
  Smolken,
  Soundfont,
  SplendidGrandPiano,
  Versilian,
} from "smplr";
import type { LayerName, SampleLoadState, SoundPalette } from "./types";

export interface SampleInstrument {
  start(options: {
    note: string | number;
    time?: number;
    duration?: number;
    velocity?: number;
  }): void;
  stop(time?: number): void;
  disconnect?(): void;
  load: Promise<unknown>;
}

/**
 * Curated sample library catalog with verified licenses and approximate web footprints.
 */
export const INSTRUMENT_CATALOG = {
  piano: {
    library: "SplendidGrandPiano (AKAI Steinway)",
    license: "CC0 / Public Domain",
    approxSize: "~77 MB full (on-demand per-note)",
  },
  drone: {
    library: "Smolken Double Bass (Arco) + MusyngKite synth_bass_2",
    license: "CC0 1.0 + MusyngKite SF2",
    approxSize: "~3-15 MB web subset",
  },
  pizzicato: {
    library: "MusyngKite pizzicato_strings + Versilian Marimba",
    license: "CC0 1.0 (VCSL) + MusyngKite SF2",
    approxSize: "~2-6 MB",
  },
  light_perc: {
    library: "smplr DrumMachine (LM-2)",
    license: "MIT / Open Sample Pack",
    approxSize: "< 1 MB",
  },
  epic_drums: {
    library: "Versilian Bass Drum 1 + Timpani 1 - Hit",
    license: "CC0 1.0 (VCSL)",
    approxSize: "~2-4 MB",
  },
  strings_and_brass: {
    library: "MusyngKite / FluidR3_GM (cello, string_ensemble_1, french_horn, brass_section)",
    license: "MIT (FluidR3_GM) / MusyngKite SF2",
    approxSize: "~4-12 MB per patch",
  },
  choir_and_winds: {
    library: "MusyngKite / FluidR3_GM (choir_aahs, voice_oohs, orchestral_harp, clarinet, flute, celesta)",
    license: "MIT (FluidR3_GM) / MusyngKite SF2",
    approxSize: "~3-8 MB per patch",
  },
} as const;

export type ChoirSubBusMap = Record<
  "choir_bass" | "choir_tenor" | "choir_alto" | "choir_soprano",
  AudioNode
>;

export interface InstrumentBank {
  readonly name: string;
  load(
    context: BaseAudioContext,
    destinations: Record<LayerName, AudioNode>,
    onProgress?: (state: SampleLoadState) => void,
    choirSubDestinations?: ChoirSubBusMap
  ): Promise<void>;
  playNote(
    layer: LayerName,
    note: string | number,
    time: number,
    duration: number,
    velocity: number,
    variant?: "primary" | "secondary"
  ): void;
  stopAll(): void;
  dispose(): void;
}

let sharedCacheStorage: CacheStorage | undefined;
function getStorage(): CacheStorage | undefined {
  if (sharedCacheStorage) return sharedCacheStorage;
  if (typeof window !== "undefined" && "caches" in window) {
    try {
      sharedCacheStorage = new CacheStorage("orchestra-sf-cache-v2");
      return sharedCacheStorage;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

interface LoadJob {
  layer: LayerName;
  slot: "primary" | "secondary";
  label: string;
  create: (dest: AudioNode) => SampleInstrument;
  fallback: (dest: AudioNode) => SampleInstrument;
}

export class SmplrInstrumentBank implements InstrumentBank {
  readonly name: string;
  private readonly palette: SoundPalette;
  private readonly enableAir: boolean;
  private instances = new Map<string, SampleInstrument>();
  private layerMap = new Map<
    LayerName,
    { primary: SampleInstrument; secondary?: SampleInstrument }
  >();
  private choirSubInstances = new Map<keyof ChoirSubBusMap, SampleInstrument>();
  private airInstrument?: SampleInstrument;

  constructor(palette: SoundPalette = "cinematic_orchestra", enableAir = false) {
    this.palette = palette;
    this.enableAir = enableAir;
    this.name = `Curated Bank (${palette})`;
  }

  async load(
    context: BaseAudioContext,
    destinations: Record<LayerName, AudioNode>,
    onProgress?: (state: SampleLoadState) => void,
    choirSubDestinations?: ChoirSubBusMap
  ): Promise<void> {
    this.dispose();

    const ctx = context as AudioContext;
    const storage = getStorage();

    const mkSf = (
      instrument: string,
      dest: AudioNode,
      kit: "MusyngKite" | "FluidR3_GM" = "MusyngKite"
    ): SampleInstrument =>
      new Soundfont(ctx, {
        instrument,
        kit,
        destination: dest,
        loadLoopData: false,
        storage,
        volume: 100,
      }) as unknown as SampleInstrument;

    const p = this.palette;

    const loadQueue: LoadJob[] = [
      {
        layer: "drone",
        slot: "primary",
        label: p === "modern_tech" || p === "dark_hybrid" ? "synth_bass_2" : "Smolken Double Bass",
        create: (dest) =>
          p === "modern_tech" || p === "dark_hybrid"
            ? mkSf("synth_bass_2", dest)
            : (new Smolken(ctx, {
                instrument: p === "indie_editorial" ? "Pizzicato" : "Arco",
                destination: dest,
                volume: 100,
              }) as unknown as SampleInstrument),
        fallback: (dest) => mkSf("synth_bass_2", dest),
      },
      {
        layer: "piano",
        slot: "primary",
        label:
          p === "modern_tech"
            ? "ElectricPiano WurlitzerEP200"
            : p === "indie_editorial"
            ? "ElectricPiano CP80"
            : "SplendidGrandPiano",
        create: (dest) =>
          p === "modern_tech"
            ? (new ElectricPiano(ctx, {
                instrument: "WurlitzerEP200",
                destination: dest,
                storage,
                volume: 100,
              }) as unknown as SampleInstrument)
            : p === "indie_editorial"
            ? (new ElectricPiano(ctx, {
                instrument: "CP80",
                destination: dest,
                storage,
                volume: 100,
              }) as unknown as SampleInstrument)
            : (new SplendidGrandPiano(ctx, {
                destination: dest,
                storage,
                volume: 100,
              }) as unknown as SampleInstrument),
        fallback: (dest) => mkSf("acoustic_grand_piano", dest),
      },
      {
        layer: "cello",
        slot: "primary",
        label: "cello",
        create: (dest) => mkSf("cello", dest),
        fallback: (dest) => mkSf("cello", dest, "FluidR3_GM"),
      },
      {
        layer: "pizzicato",
        slot: "primary",
        label: "pizzicato_strings",
        create: (dest) => mkSf("pizzicato_strings", dest),
        fallback: (dest) => mkSf("pizzicato_strings", dest, "FluidR3_GM"),
      },
      {
        layer: "pizzicato",
        slot: "secondary",
        label: "Versilian Marimba",
        create: (dest) =>
          new Versilian(ctx, {
            instrument: "Idiophones/Struck Idiophones/Marimba",
            destination: dest,
            storage,
            volume: 100,
          }) as unknown as SampleInstrument,
        fallback: (dest) => mkSf("marimba", dest),
      },
      {
        layer: "ostinato_strings",
        slot: "primary",
        label: "string_ensemble_1 (spiccato)",
        create: (dest) => mkSf("string_ensemble_1", dest),
        fallback: (dest) => mkSf("string_ensemble_1", dest, "FluidR3_GM"),
      },
      {
        layer: "full_strings",
        slot: "primary",
        label:
          p === "dark_hybrid"
            ? "Mellotron 8VOICE CHOIR"
            : p === "indie_editorial"
            ? "Mellotron TRON 16VLNS"
            : "string_ensemble_1",
        create: (dest) =>
          p === "dark_hybrid"
            ? (new Mellotron(ctx, {
                instrument: "8VOICE CHOIR",
                destination: dest,
                storage,
                volume: 100,
              }) as unknown as SampleInstrument)
            : p === "indie_editorial"
            ? (new Mellotron(ctx, {
                instrument: "TRON 16VLNS",
                destination: dest,
                storage,
                volume: 100,
              }) as unknown as SampleInstrument)
            : mkSf("string_ensemble_1", dest),
        fallback: (dest) =>
          mkSf(p === "dark_hybrid" ? "choir_aahs" : "string_ensemble_1", dest),
      },
      {
        layer: "brass",
        slot: "primary",
        label: "french_horn",
        create: (dest) => mkSf("french_horn", dest),
        fallback: (dest) => mkSf("french_horn", dest, "FluidR3_GM"),
      },
      {
        layer: "brass",
        slot: "secondary",
        label: "brass_section",
        create: (dest) => mkSf("brass_section", dest),
        fallback: (dest) => mkSf("brass_section", dest, "FluidR3_GM"),
      },
      {
        layer: "choir",
        slot: "primary",
        label: "choir_aahs (SATB)",
        create: (dest) => mkSf("choir_aahs", dest),
        fallback: (dest) => mkSf("choir_aahs", dest, "FluidR3_GM"),
      },
      {
        layer: "choir",
        slot: "secondary",
        label: "voice_oohs (warm)",
        create: (dest) => mkSf("voice_oohs", dest),
        fallback: (dest) => mkSf("choir_aahs", dest),
      },
      {
        layer: "woodwinds",
        slot: "primary",
        label: p === "indie_editorial" ? "orchestral_harp" : "clarinet",
        create: (dest) =>
          mkSf(p === "indie_editorial" ? "orchestral_harp" : "clarinet", dest),
        fallback: (dest) => mkSf("acoustic_grand_piano", dest),
      },
      {
        layer: "woodwinds",
        slot: "secondary",
        label: p === "modern_tech" ? "celesta" : "oboe",
        create: (dest) => mkSf(p === "modern_tech" ? "celesta" : "oboe", dest),
        fallback: (dest) => mkSf("cello", dest),
      },
      {
        layer: "light_perc",
        slot: "primary",
        label: "DrumMachine LM-2",
        create: (dest) =>
          new DrumMachine(ctx, {
            instrument: "LM-2",
            destination: dest,
            storage,
            volume: 100,
          }) as unknown as SampleInstrument,
        fallback: (dest) => mkSf("woodblock", dest),
      },
      {
        layer: "epic_drums",
        slot: "primary",
        label: "Versilian Bass Drum 1",
        create: (dest) =>
          new Versilian(ctx, {
            instrument: "Membranophones/Struck Membranophones/Bass Drum 1",
            destination: dest,
            storage,
            volume: 100,
          }) as unknown as SampleInstrument,
        fallback: (dest) => mkSf("taiko_drum", dest),
      },
      {
        layer: "epic_drums",
        slot: "secondary",
        label: "Versilian Timpani",
        create: (dest) =>
          new Versilian(ctx, {
            instrument: "Membranophones/Struck Membranophones/Timpani 1 - Hit",
            destination: dest,
            storage,
            volume: 100,
          }) as unknown as SampleInstrument,
        fallback: (dest) => mkSf("timpani", dest),
      },
    ];

    if (this.enableAir) {
      loadQueue.push({
        layer: "pizzicato",
        slot: "secondary",
        label: p === "modern_tech" ? "vibraphone (air)" : "celesta (air)",
        create: (dest) =>
          mkSf(p === "modern_tech" ? "vibraphone" : "celesta", dest),
        fallback: (dest) => mkSf("marimba", dest),
      });
    }

    const totalCount = loadQueue.length;
    let loadedCount = 0;

    onProgress?.({
      status: "loading",
      loadedCount: 0,
      totalCount,
      currentInstrument: loadQueue[0]?.label ?? "",
    });

    const batchSize = 4;
    for (let i = 0; i < loadQueue.length; i += batchSize) {
      const batch = loadQueue.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (job) => {
          const dest = destinations[job.layer];
          try {
            const inst = job.create(dest);
            await inst.load;
            if (job.label.endsWith("(air)")) {
              this.airInstrument = inst;
              this.instances.set("air:primary", inst);
            } else {
              this.assignInstrument(job.layer, job.slot, inst);
            }
          } catch {
            const fb = job.fallback(dest);
            await fb.load;
            if (job.label.endsWith("(air)")) {
              this.airInstrument = fb;
              this.instances.set("air:primary", fb);
            } else {
              this.assignInstrument(job.layer, job.slot, fb);
            }
          }
          loadedCount++;
          onProgress?.({
            status: "loading",
            loadedCount,
            totalCount,
            currentInstrument: job.label,
          });
        })
      );
    }

    if (choirSubDestinations) {
      const subConfigs: Array<{ key: keyof ChoirSubBusMap; patch: "voice_oohs" | "choir_aahs" }> = [
        { key: "choir_bass", patch: "voice_oohs" },
        { key: "choir_tenor", patch: "choir_aahs" },
        { key: "choir_alto", patch: "voice_oohs" },
        { key: "choir_soprano", patch: "choir_aahs" },
      ];
      await Promise.all(
        subConfigs.map(async ({ key, patch }) => {
          try {
            const inst = mkSf(patch, choirSubDestinations[key]);
            await inst.load;
            this.choirSubInstances.set(key, inst);
            this.instances.set(`sub:${key}`, inst);
          } catch {
            // Safely fall back to the main choir bus if sub-bus load fails
          }
        })
      );
    }

    onProgress?.({
      status: "ready",
      loadedCount: totalCount,
      totalCount,
      currentInstrument: "Ready",
    });
  }

  private assignInstrument(
    layer: LayerName,
    slot: "primary" | "secondary",
    inst: SampleInstrument
  ): void {
    const key = `${layer}:${slot}`;
    this.instances.set(key, inst);
    const existing = this.layerMap.get(layer) ?? { primary: inst };
    if (slot === "primary") {
      existing.primary = inst;
    } else {
      existing.secondary = inst;
    }
    this.layerMap.set(layer, existing);
  }

  playNote(
    layer: LayerName,
    note: string | number,
    time: number,
    duration: number,
    velocity: number,
    variant: "primary" | "secondary" = "primary"
  ): void {
    const midiVel = Math.max(1, Math.min(127, Math.round(velocity * 127)));
    if (layer === "choir" && this.choirSubInstances.size === 4) {
      const midiNum = typeof note === "number" ? note : Note.midi(String(note)) ?? 60;
      const subKey: keyof ChoirSubBusMap =
        midiNum < 53
          ? "choir_bass"
          : midiNum <= 60
          ? "choir_tenor"
          : midiNum <= 67
          ? "choir_alto"
          : "choir_soprano";
      const subInst = this.choirSubInstances.get(subKey);
      if (subInst) {
        subInst.start({ note, time, duration, velocity: midiVel });
        return;
      }
    }
    const pair = this.layerMap.get(layer);
    if (!pair) return;
    const target =
      variant === "secondary" && pair.secondary ? pair.secondary : pair.primary;
    target.start({
      note,
      time,
      duration,
      velocity: midiVel,
    });
  }

  playAirNote(
    note: string | number,
    time: number,
    duration: number,
    velocity: number
  ): void {
    if (!this.airInstrument) return;
    const midiVel = Math.max(1, Math.min(127, Math.round(velocity * 127)));
    this.airInstrument.start({
      note,
      time,
      duration,
      velocity: midiVel,
    });
  }

  stopAll(): void {
    for (const inst of this.instances.values()) {
      try {
        inst.stop();
      } catch {
        // Ignore stop errors
      }
    }
  }

  dispose(): void {
    this.stopAll();
    for (const inst of this.instances.values()) {
      try {
        inst.disconnect?.();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.instances.clear();
    this.layerMap.clear();
  }
}
