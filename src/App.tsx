import { useEffect, useMemo, useRef, useState } from "react";
import { DirectorBar } from "./components/DirectorBar";
import { InteractiveTimeline } from "./components/InteractiveTimeline";
import { JsonScoreInspector } from "./components/JsonScoreInspector";
import { OrchestraMixer } from "./components/OrchestraMixer";
import { TransportBar } from "./components/TransportBar";
import { arrangeScore } from "./engine/arranger";
import { OrchestraAudioEngine } from "./engine/audioEngine";
import { exportScoreToWav, type ExportProgress } from "./engine/exporter";
import { CINEMATIC_PRESETS } from "./engine/presets";
import {
  ALL_LAYERS,
  type EngineSettings,
  type LayerName,
  type MixerMap,
  type PlaybackStatus,
  type SampleLoadState,
  type ScorePlan,
} from "./engine/types";
import { estimateScoreTokens, sanitizeScorePlan } from "./engine/validator";

function createInitialMixer(): MixerMap {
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

export function App() {
  const defaultPreset = CINEMATIC_PRESETS[2]; // Horizon Dawn

  const [selectedPresetId, setSelectedPresetId] = useState(defaultPreset.id);
  const [durationSec, setDurationSec] = useState(defaultPreset.plan.durationSec);
  const [plan, setPlan] = useState<ScorePlan>(defaultPreset.plan);

  const [settings, setSettings] = useState<EngineSettings>({
    reverbMix: 0.45,
    humanization: 0.85,
    tempoOverride: null,
  });

  const [mixer, setMixer] = useState<MixerMap>(createInitialMixer);
  const [status, setStatus] = useState<PlaybackStatus>("stopped");
  const [playheadSec, setPlayheadSec] = useState(0);
  const [loadState, setLoadState] = useState<SampleLoadState>({
    status: "idle",
    loadedCount: 0,
    totalCount: 11,
    currentInstrument: "",
  });

  const [isInspectorOpen, setIsInspectorOpen] = useState(false);
  const [exportProgress, setExportProgress] = useState<ExportProgress | null>(
    null
  );
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const engineRef = useRef<OrchestraAudioEngine | null>(null);

  useEffect(() => {
    const engine = new OrchestraAudioEngine();
    engine.setCallbacks({
      onPlayhead: (sec) => setPlayheadSec(sec),
      onStatus: (st) => setStatus(st),
      onLoadState: (ls) => setLoadState(ls),
      onMeters: (levels) => {
        setMixer((prev) => {
          const next = { ...prev };
          for (const layer of ALL_LAYERS) {
            next[layer] = { ...prev[layer], activity: levels[layer] ?? 0 };
          }
          return next;
        });
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const arranged = useMemo(
    () => arrangeScore(plan, settings.tempoOverride),
    [plan, settings.tempoOverride]
  );

  const tokenCount = useMemo(() => estimateScoreTokens(plan).tokens, [plan]);

  const activeNowLayers = useMemo(() => {
    let active = plan.timeline[0]?.layers ?? [];
    for (const sec of plan.timeline) {
      if (sec.sec <= playheadSec + 0.05) {
        active = sec.layers;
      }
    }
    return new Set<LayerName>(active);
  }, [plan.timeline, playheadSec]);

  const handleSelectPreset = (presetId: string) => {
    const preset = CINEMATIC_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    engineRef.current?.stop();
    setSelectedPresetId(preset.id);
    setDurationSec(preset.plan.durationSec);
    setPlan(preset.plan);
    setPlayheadSec(0);
    setErrorBanner(null);
  };

  const handleDurationChange = (nextDuration: number) => {
    engineRef.current?.stop();
    setDurationSec(nextDuration);
    const scale = nextDuration / Math.max(1, plan.durationSec);
    const scaledTimeline = plan.timeline.map((s, i) => ({
      ...s,
      sec: i === 0 ? 0 : Math.round(s.sec * scale * 10) / 10,
    }));
    setPlan(
      sanitizeScorePlan({
        ...plan,
        durationSec: nextDuration,
        timeline: scaledTimeline,
      })
    );
    setPlayheadSec(0);
  };

  const handleApplyManualPlan = async (newPlan: ScorePlan) => {
    setErrorBanner(null);
    setPlan(newPlan);
    setDurationSec(newPlan.durationSec);
    if (status === "playing") {
      await engineRef.current?.play(newPlan, settings, mixer, 0);
    } else {
      engineRef.current?.stop();
    }
  };

  const handlePlay = async () => {
    setErrorBanner(null);
    try {
      await engineRef.current?.play(plan, settings, mixer, playheadSec);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Audio playback failed."
      );
    }
  };

  const handlePause = () => {
    engineRef.current?.pause();
  };

  const handleStop = () => {
    engineRef.current?.stop();
  };

  const handleSeek = async (sec: number) => {
    await engineRef.current?.seek(sec, plan, settings, mixer);
  };

  const handleChangeMixer = (
    layer: LayerName,
    patch: Partial<MixerMap[LayerName]>
  ) => {
    setMixer((prev) => {
      const next = {
        ...prev,
        [layer]: { ...prev[layer], ...patch },
      };
      engineRef.current?.applyMixer(next);
      return next;
    });
  };

  const handleChangeSettings = (patch: Partial<EngineSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.reverbMix !== undefined) {
        engineRef.current?.setReverbMix(next.reverbMix);
      }
      return next;
    });
  };

  const handleExportWav = async () => {
    setErrorBanner(null);
    try {
      const wavBlob = await exportScoreToWav(
        plan,
        settings,
        mixer,
        (prog) => setExportProgress(prog)
      );
      const url = URL.createObjectURL(wavBlob);
      const a = document.createElement("a");
      a.href = url;
      const safeName = plan.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
      a.download = `${safeName || "orchestra-score"}.wav`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setTimeout(() => setExportProgress(null), 2000);
    } catch (err) {
      setExportProgress(null);
      setErrorBanner(
        err instanceof Error ? err.message : "WAV export failed."
      );
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0b0c10] text-[#eceef2]">
      <DirectorBar
        durationSec={durationSec}
        onDurationChange={handleDurationChange}
        selectedPresetId={selectedPresetId}
        onSelectPreset={handleSelectPreset}
        isInspectorOpen={isInspectorOpen}
        onToggleInspector={() => setIsInspectorOpen((v) => !v)}
        tokenCount={tokenCount}
        acousticSpace={plan.acousticSpace}
        onAcousticSpaceChange={(acousticSpace) => {
          setPlan((prev) => ({ ...prev, acousticSpace }));
        }}
        maqam={plan.maqam}
        onMaqamChange={(maqam) => {
          setPlan((prev) => ({ ...prev, maqam }));
        }}
        easternRhythm={plan.easternRhythm}
        onEasternRhythmChange={(easternRhythm) => {
          setPlan((prev) => ({ ...prev, easternRhythm }));
        }}
        timeSignature={plan.timeSignature ?? "4/4"}
        onTimeSignatureChange={(timeSignature) => {
          setPlan((prev) => ({ ...prev, timeSignature }));
        }}
      />

      {errorBanner && (
        <div className="flex items-center justify-between border-b border-rose-500/30 bg-rose-500/10 px-6 py-2 text-xs text-rose-200">
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={() => setErrorBanner(null)}
            className="ml-4 font-semibold text-rose-300 hover:text-white"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="flex flex-1 overflow-hidden">
        <main className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
          <InteractiveTimeline
            plan={plan}
            arranged={arranged}
            playheadSec={playheadSec}
            effectiveBpm={settings.tempoOverride ?? plan.bpm}
            onSeek={handleSeek}
          />

          <OrchestraMixer
            mixer={mixer}
            onChangeMixer={handleChangeMixer}
            settings={settings}
            onChangeSettings={handleChangeSettings}
            planBpm={plan.bpm}
            activeNowLayers={activeNowLayers}
          />
        </main>

        {isInspectorOpen && (
          <JsonScoreInspector
            plan={plan}
            onApplyPlan={handleApplyManualPlan}
            onClose={() => setIsInspectorOpen(false)}
          />
        )}
      </div>

      <TransportBar
        status={status}
        playheadSec={playheadSec}
        durationSec={plan.durationSec}
        loadState={loadState}
        exportProgress={exportProgress}
        onPlay={handlePlay}
        onPause={handlePause}
        onStop={handleStop}
        onExportWav={handleExportWav}
      />
    </div>
  );
}

export default App;
