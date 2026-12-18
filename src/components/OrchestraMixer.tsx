import { Sliders } from "lucide-react";
import {
  ALL_LAYERS,
  LAYER_LABELS,
  type EngineSettings,
  type LayerName,
  type MixerMap,
} from "../engine/types";

interface OrchestraMixerProps {
  mixer: MixerMap;
  onChangeMixer: (layer: LayerName, patch: Partial<MixerMap[LayerName]>) => void;
  settings: EngineSettings;
  onChangeSettings: (patch: Partial<EngineSettings>) => void;
  planBpm: number;
  activeNowLayers: Set<LayerName>;
}

export function OrchestraMixer({
  mixer,
  onChangeMixer,
  settings,
  onChangeSettings,
  planBpm,
  activeNowLayers,
}: OrchestraMixerProps) {
  return (
    <section className="rounded-md border border-[#22252f] bg-[#101218] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sliders className="h-3.5 w-3.5 text-amber-400" />
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9aa2b4]">
            Orchestra Mixer & Staging
          </h2>
        </div>

        {/* Global Controls */}
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs text-[#b0b7c7]">
            <span>Hall Reverb</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={settings.reverbMix}
              onChange={(e) =>
                onChangeSettings({ reverbMix: Number(e.target.value) })
              }
              className="w-20"
            />
            <span className="w-8 font-mono text-[11px] text-amber-400">
              {Math.round(settings.reverbMix * 100)}%
            </span>
          </label>

          <label className="flex items-center gap-2 text-xs text-[#b0b7c7]">
            <span>Humanize</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.humanization}
              onChange={(e) =>
                onChangeSettings({ humanization: Number(e.target.value) })
              }
              className="w-20"
            />
            <span className="w-8 font-mono text-[11px] text-amber-400">
              {Math.round(settings.humanization * 100)}%
            </span>
          </label>

          <div className="flex items-center gap-2 text-xs text-[#b0b7c7]">
            <span>Tempo</span>
            <input
              type="range"
              min={60}
              max={150}
              step={1}
              value={settings.tempoOverride ?? planBpm}
              onChange={(e) =>
                onChangeSettings({ tempoOverride: Number(e.target.value) })
              }
              className="w-20"
            />
            <span className="w-14 font-mono text-[11px] text-amber-400">
              {settings.tempoOverride ?? planBpm} BPM
            </span>
            {settings.tempoOverride !== null && (
              <button
                type="button"
                onClick={() => onChangeSettings({ tempoOverride: null })}
                className="rounded border border-[#2a2f3d] px-1.5 py-0.5 text-[10px] text-[#9aa2b4] hover:text-white"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 11-Channel Mixer Strip Grid */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 lg:grid-cols-6 xl:grid-cols-11">
        {ALL_LAYERS.map((layer) => {
          const ch = mixer[layer];
          const isActiveInSection = activeNowLayers.has(layer);
          const meterPct = Math.round(ch.activity * 100);

          return (
            <div
              key={layer}
              className={`flex flex-col justify-between rounded border p-2.5 transition-colors ${
                isActiveInSection
                  ? "border-[#2e3444] bg-[#141822]"
                  : "border-[#1c202a] bg-[#0d0f15] opacity-75"
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="truncate text-[11px] font-semibold text-[#e2e6f0]">
                  {LAYER_LABELS[layer]}
                </span>
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    isActiveInSection ? "bg-emerald-400" : "bg-[#323848]"
                  }`}
                  title={isActiveInSection ? "Active in current section" : "Idle"}
                />
              </div>

              {/* Activity Meter */}
              <div className="my-2 h-1.5 w-full overflow-hidden rounded-full bg-[#090a0e]">
                <div
                  style={{ width: `${meterPct}%` }}
                  className="h-full bg-linear-to-r from-emerald-500 via-amber-400 to-rose-500 transition-[width] duration-75"
                />
              </div>

              {/* Volume Slider */}
              <div className="flex items-center gap-1.5">
                <input
                  type="range"
                  min={0}
                  max={1.4}
                  step={0.02}
                  value={ch.volume}
                  onChange={(e) =>
                    onChangeMixer(layer, { volume: Number(e.target.value) })
                  }
                  className="w-full"
                  aria-label={`${LAYER_LABELS[layer]} volume`}
                />
              </div>

              <div className="mt-2 flex items-center justify-between gap-1">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onChangeMixer(layer, { muted: !ch.muted })}
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                      ch.muted
                        ? "border-rose-500/60 bg-rose-500/20 text-rose-300"
                        : "border-[#262b38] bg-[#11141c] text-[#8d95a8] hover:text-white"
                    }`}
                  >
                    M
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeMixer(layer, { solo: !ch.solo })}
                    className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                      ch.solo
                        ? "border-amber-500/60 bg-amber-500/20 text-amber-300"
                        : "border-[#262b38] bg-[#11141c] text-[#8d95a8] hover:text-white"
                    }`}
                  >
                    S
                  </button>
                </div>
                <span className="font-mono text-[10px] text-[#7c8396]">
                  {Math.round(ch.volume * 100)}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
