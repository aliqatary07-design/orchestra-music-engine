import { Code2 } from "lucide-react";
import { CINEMATIC_PRESETS } from "../engine/presets";
import type {
  AcousticSpaceType,
  EasternMaqamType,
  EasternRhythmType,
  TimeSignatureType,
} from "../engine/types";

interface DirectorBarProps {
  durationSec: number;
  onDurationChange: (sec: number) => void;
  selectedPresetId: string;
  onSelectPreset: (presetId: string) => void;
  isInspectorOpen: boolean;
  onToggleInspector: () => void;
  tokenCount: number;
  acousticSpace?: AcousticSpaceType;
  onAcousticSpaceChange?: (space: AcousticSpaceType | undefined) => void;
  maqam?: EasternMaqamType;
  onMaqamChange?: (maqam: EasternMaqamType | undefined) => void;
  easternRhythm?: EasternRhythmType;
  onEasternRhythmChange?: (rhythm: EasternRhythmType | undefined) => void;
  timeSignature?: TimeSignatureType;
  onTimeSignatureChange?: (ts: TimeSignatureType) => void;
}

const DURATION_OPTIONS = [15, 20, 30, 45, 60, 90, 120, 150];
const SPACE_OPTIONS: AcousticSpaceType[] = ["opera_hall", "chamber_hall", "grand_cathedral", "dry_studio"];
const MAQAM_OPTIONS: EasternMaqamType[] = ["hijaz", "nahawand", "kurd", "double_harmonic"];
const RHYTHM_OPTIONS: EasternRhythmType[] = ["maqsum", "saidi", "ayoub", "samai_10_8"];
const METER_OPTIONS: TimeSignatureType[] = ["4/4", "3/4", "6/8", "5/4", "10/8"];

export function DirectorBar({
  durationSec,
  onDurationChange,
  selectedPresetId,
  onSelectPreset,
  isInspectorOpen,
  onToggleInspector,
  tokenCount,
  acousticSpace,
  onAcousticSpaceChange,
  maqam,
  onMaqamChange,
  easternRhythm,
  onEasternRhythmChange,
  timeSignature = "4/4",
  onTimeSignatureChange,
}: DirectorBarProps) {
  return (
    <header className="border-b border-[#22252f] bg-[#101218] px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded border border-amber-500/40 bg-amber-500/10 text-amber-400">
            <svg
              viewBox="0 0 24 24"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 18V5l12-2v13" />
              <circle cx="6" cy="18" r="3" />
              <circle cx="18" cy="16" r="3" />
            </svg>
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight text-[#f1f3f8]">
              Orchestra Engine
            </h1>
            <p className="text-[11px] text-[#7c8396]">
              Offline Deterministic Web Audio Orchestra & Motion-Graphic Score Engine
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded border border-[#252936] bg-[#151821] px-2.5 py-1.5">
            <span className="text-[11px] font-medium text-[#7c8396]">Preset</span>
            <select
              value={selectedPresetId}
              onChange={(e) => onSelectPreset(e.target.value)}
              className="bg-transparent text-xs font-medium text-[#eceef2] focus:outline-none"
              aria-label="Select Preset"
            >
              {CINEMATIC_PRESETS.map((p) => (
                <option key={p.id} value={p.id} className="bg-[#151821] text-[#eceef2]">
                  {p.name} — {p.subtitle}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 rounded border border-[#252936] bg-[#151821] px-2.5 py-1.5">
            <span className="text-[11px] text-[#7c8396]">Duration</span>
            <select
              value={durationSec}
              onChange={(e) => onDurationChange(Number(e.target.value))}
              className="bg-transparent font-mono text-xs text-[#eceef2] focus:outline-none"
              aria-label="Duration in seconds"
            >
              {DURATION_OPTIONS.map((d) => (
                <option key={d} value={d} className="bg-[#151821] text-[#eceef2]">
                  {d}s
                </option>
              ))}
            </select>
          </div>

          {onMaqamChange && (
            <div className="flex items-center gap-1.5 rounded border border-[#252936] bg-[#151821] px-2.5 py-1.5">
              <span className="text-[11px] font-medium text-[#7c8396]">Maqam</span>
              <select
                value={maqam ?? ""}
                onChange={(e) =>
                  onMaqamChange((e.target.value || undefined) as EasternMaqamType | undefined)
                }
                className="bg-transparent text-xs text-[#eceef2] focus:outline-none"
                aria-label="Maqam"
              >
                <option value="" className="bg-[#151821]">Western</option>
                {MAQAM_OPTIONS.map((m) => (
                  <option key={m} value={m} className="bg-[#151821]">{m}</option>
                ))}
              </select>
            </div>
          )}

          {onAcousticSpaceChange && (
            <div className="flex items-center gap-1.5 rounded border border-[#252936] bg-[#151821] px-2.5 py-1.5">
              <span className="text-[11px] font-medium text-[#7c8396]">Hall</span>
              <select
                value={acousticSpace ?? ""}
                onChange={(e) =>
                  onAcousticSpaceChange((e.target.value || undefined) as AcousticSpaceType | undefined)
                }
                className="bg-transparent text-xs text-[#eceef2] focus:outline-none"
                aria-label="Acoustic Hall"
              >
                <option value="" className="bg-[#151821]">Auto</option>
                {SPACE_OPTIONS.map((s) => (
                  <option key={s} value={s} className="bg-[#151821]">{s}</option>
                ))}
              </select>
            </div>
          )}

          {onEasternRhythmChange && (
            <div className="flex items-center gap-1.5 rounded border border-[#252936] bg-[#151821] px-2.5 py-1.5">
              <span className="text-[11px] font-medium text-[#7c8396]">Rhythm</span>
              <select
                value={easternRhythm ?? ""}
                onChange={(e) =>
                  onEasternRhythmChange((e.target.value || undefined) as EasternRhythmType | undefined)
                }
                className="bg-transparent text-xs text-[#eceef2] focus:outline-none"
                aria-label="Eastern Rhythm"
              >
                <option value="" className="bg-[#151821]">Standard</option>
                {RHYTHM_OPTIONS.map((r) => (
                  <option key={r} value={r} className="bg-[#151821]">{r}</option>
                ))}
              </select>
            </div>
          )}

          {onTimeSignatureChange && (
            <div className="flex items-center gap-1.5 rounded border border-[#252936] bg-[#151821] px-2.5 py-1.5">
              <span className="text-[11px] font-medium text-[#7c8396]">Meter</span>
              <select
                value={timeSignature}
                onChange={(e) => onTimeSignatureChange(e.target.value as TimeSignatureType)}
                className="bg-transparent font-mono text-xs text-[#eceef2] focus:outline-none"
                aria-label="Time Signature"
              >
                {METER_OPTIONS.map((ts) => (
                  <option key={ts} value={ts} className="bg-[#151821]">{ts}</option>
                ))}
              </select>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleInspector}
            className={`flex items-center gap-1.5 rounded border px-2.5 py-1.5 text-xs font-medium transition-colors ${
              isInspectorOpen
                ? "border-amber-500/50 bg-amber-500/15 text-amber-300"
                : "border-[#252936] bg-[#151821] text-[#c8cdd8] hover:border-[#394054] hover:text-white"
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Score JSON</span>
            <span className="rounded bg-[#1f2430] px-1.5 py-0.5 font-mono text-[10px] text-amber-400">
              ~{tokenCount}t
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
