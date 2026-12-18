import { Download, Loader2, Pause, Play, Square } from "lucide-react";
import type { ExportProgress } from "../engine/exporter";
import type { PlaybackStatus, SampleLoadState } from "../engine/types";

interface TransportBarProps {
  status: PlaybackStatus;
  playheadSec: number;
  durationSec: number;
  loadState: SampleLoadState;
  exportProgress: ExportProgress | null;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onExportWav: () => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
}

export function TransportBar({
  status,
  playheadSec,
  durationSec,
  loadState,
  exportProgress,
  onPlay,
  onPause,
  onStop,
  onExportWav,
}: TransportBarProps) {
  const isExporting =
    exportProgress !== null && exportProgress.stage !== "done";

  return (
    <footer className="border-t border-[#22252f] bg-[#101218] px-4 py-3 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {/* Transport Controls */}
        <div className="flex items-center gap-2">
          {status === "playing" ? (
            <button
              type="button"
              onClick={onPause}
              className="flex h-9 w-9 items-center justify-center rounded border border-amber-500/50 bg-amber-500/20 text-amber-300 transition-colors hover:bg-amber-500/30"
              aria-label="Pause"
            >
              <Pause className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onPlay}
              disabled={loadState.status === "loading"}
              className="flex h-9 items-center gap-1.5 rounded bg-amber-500 px-3.5 text-xs font-semibold text-[#0b0c10] transition-colors hover:bg-amber-400 disabled:opacity-60"
              aria-label="Play"
            >
              {loadState.status === "loading" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
              <span>{status === "paused" ? "Resume" : "Play"}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onStop}
            className="flex h-9 w-9 items-center justify-center rounded border border-[#252936] bg-[#151821] text-[#b0b7c7] transition-colors hover:border-[#394054] hover:text-white"
            aria-label="Stop"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
          </button>

          <div className="ml-2 rounded border border-[#22252f] bg-[#0b0d12] px-3 py-1.5 font-mono text-xs text-[#eceef2]">
            {formatTime(playheadSec)}{" "}
            <span className="text-[#5d6478]">/ {formatTime(durationSec)}</span>
          </div>
        </div>

        {/* Sample Preload Status */}
        <div className="flex items-center gap-2 text-xs">
          {loadState.status === "idle" && (
            <span className="text-[#7c8396]">
              Click Play to unlock audio & preload MusyngKite orchestra
            </span>
          )}
          {loadState.status === "loading" && (
            <div className="flex items-center gap-2 text-amber-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span className="font-mono text-[11px]">
                Loading samples ({loadState.loadedCount}/{loadState.totalCount}):{" "}
                {loadState.currentInstrument}
              </span>
            </div>
          )}
          {loadState.status === "ready" && (
            <span className="flex items-center gap-1.5 text-emerald-400">
              <span className="h-2 w-2 rounded-full bg-emerald-400" />
              Orchestra Samples Ready
            </span>
          )}
          {loadState.status === "error" && (
            <span className="text-rose-400">
              Sample load error: {loadState.error}
            </span>
          )}
        </div>

        {/* Export WAV */}
        <div className="flex items-center gap-3">
          {exportProgress && (
            <div className="flex items-center gap-2">
              <div className="h-1.5 w-28 overflow-hidden rounded-full bg-[#1a1e29]">
                <div
                  style={{ width: `${exportProgress.percent}%` }}
                  className="h-full bg-amber-400 transition-all duration-200"
                />
              </div>
              <span className="font-mono text-[11px] text-[#9aa2b4]">
                {exportProgress.percent}%
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onExportWav}
            disabled={isExporting}
            className="flex h-9 items-center gap-1.5 rounded border border-[#2c3140] bg-[#151821] px-3.5 text-xs font-medium text-[#eceef2] transition-colors hover:border-amber-500/50 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isExporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-400" />
            ) : (
              <Download className="h-3.5 w-3.5 text-amber-400" />
            )}
            <span>{isExporting ? "Rendering WAV..." : "Export WAV"}</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
