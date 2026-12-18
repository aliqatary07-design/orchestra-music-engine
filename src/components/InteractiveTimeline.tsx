import { useRef } from "react";
import { LAYER_LABELS, type ArrangedScore, type ScorePlan } from "../engine/types";

interface InteractiveTimelineProps {
  plan: ScorePlan;
  arranged: ArrangedScore;
  playheadSec: number;
  effectiveBpm: number;
  onSeek: (sec: number) => void;
}

export function InteractiveTimeline({
  plan,
  arranged,
  playheadSec,
  effectiveBpm,
  onSeek,
}: InteractiveTimelineProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const duration = Math.max(1, plan.durationSec);

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio * duration);
  };

  // Build smooth SVG path for energy & tension curves
  const svgWidth = 1000;
  const svgHeight = 140;

  const energyPoints = plan.timeline.map((s) => ({
    x: (s.sec / duration) * svgWidth,
    y: svgHeight - 14 - s.energy * (svgHeight - 28),
  }));
  const lastSec = plan.timeline[plan.timeline.length - 1];
  if (lastSec) {
    energyPoints.push({
      x: svgWidth,
      y: svgHeight - 14 - lastSec.energy * (svgHeight - 28),
    });
  }

  const tensionPoints = plan.timeline.map((s) => ({
    x: (s.sec / duration) * svgWidth,
    y: svgHeight - 14 - s.tension * (svgHeight - 28),
  }));
  if (lastSec) {
    tensionPoints.push({
      x: svgWidth,
      y: svgHeight - 14 - lastSec.tension * (svgHeight - 28),
    });
  }

  const buildSmoothPath = (pts: Array<{ x: number; y: number }>) => {
    if (pts.length === 0) return "";
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const cx = (prev.x + cur.x) / 2;
      d += ` C ${cx} ${prev.y}, ${cx} ${cur.y}, ${cur.x} ${cur.y}`;
    }
    return d;
  };

  const energyPath = buildSmoothPath(energyPoints);
  const energyFillPath = energyPath
    ? `${energyPath} L ${svgWidth} ${svgHeight} L 0 ${svgHeight} Z`
    : "";
  const tensionPath = buildSmoothPath(tensionPoints);

  const playheadPct = Math.max(0, Math.min(100, (playheadSec / duration) * 100));

  return (
    <section className="rounded-md border border-[#22252f] bg-[#101218] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#9aa2b4]">
            Timeline & Energy Curve
          </h2>
          <span className="rounded border border-[#252936] bg-[#151821] px-2 py-0.5 font-mono text-[11px] text-amber-400">
            {plan.title}
          </span>
          <span className="font-mono text-[11px] text-[#7c8396]">
            {plan.key} · {effectiveBpm} BPM · {plan.mood.replace(/_/g, " ")}
          </span>
        </div>

        <div className="flex items-center gap-4 text-[11px] text-[#7c8396]">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Energy
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-sky-400/80" />
            Tension
          </span>
          <span className="hidden sm:inline text-[#5b6275]">Click anywhere to seek</span>
        </div>
      </div>

      {/* Interactive Scrubbable Canvas */}
      <div
        ref={containerRef}
        onClick={handleClick}
        className="relative cursor-pointer select-none overflow-hidden rounded border border-[#22252f] bg-[#0b0d12]"
      >
        {/* Chord Progression Lane */}
        <div className="relative flex h-7 border-b border-[#1c1f29] bg-[#0e1017]">
          {arranged.chordEvents.map((ce) => {
            const leftPct = (ce.time / duration) * 100;
            const widthPct = (ce.duration / duration) * 100;
            return (
              <div
                key={`${ce.barIndex}-${ce.time}`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className="absolute top-0 bottom-0 flex items-center border-r border-[#1c1f29] px-2 font-mono text-[11px] font-medium text-[#b8bfd0]"
              >
                {ce.chord}
              </div>
            );
          })}
        </div>

        {/* Energy + Tension SVG Curve */}
        <div className="relative h-36 w-full">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            preserveAspectRatio="none"
            className="h-full w-full"
          >
            <defs>
              <linearGradient id="energyFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.32" />
                <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Horizontal grid lines */}
            {[0.25, 0.5, 0.75].map((g) => (
              <line
                key={g}
                x1={0}
                y1={svgHeight * g}
                x2={svgWidth}
                y2={svgHeight * g}
                stroke="#1c202b"
                strokeWidth="1"
                strokeDasharray="4 4"
              />
            ))}

            {energyFillPath && <path d={energyFillPath} fill="url(#energyFill)" />}
            {tensionPath && (
              <path
                d={tensionPath}
                fill="none"
                stroke="#38bdf8"
                strokeOpacity="0.55"
                strokeWidth="2"
                strokeDasharray="5 4"
              />
            )}
            {energyPath && (
              <path
                d={energyPath}
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2.5"
              />
            )}
          </svg>

          {/* Section Dividers & Transition Badges */}
          {plan.timeline.map((sec, idx) => {
            const leftPct = (sec.sec / duration) * 100;
            return (
              <div
                key={`${sec.sec}-${idx}`}
                style={{ left: `${leftPct}%` }}
                className="pointer-events-none absolute top-0 bottom-0 border-l border-[#2a2f3d]"
              >
                <div className="ml-1.5 mt-1.5 flex items-center gap-1">
                  <span className="rounded bg-[#151822]/90 px-1.5 py-0.5 font-mono text-[10px] text-[#9aa2b4]">
                    {sec.sec}s · {sec.motion}
                  </span>
                  {sec.transition && sec.transition !== "none" && (
                    <span className="rounded border border-amber-500/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                      {sec.transition}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Section Active Layer Pills */}
        <div className="relative flex min-h-14 border-t border-[#1c1f29] bg-[#0e1017]">
          {plan.timeline.map((sec, idx) => {
            const nextSec = plan.timeline[idx + 1]?.sec ?? duration;
            const leftPct = (sec.sec / duration) * 100;
            const widthPct = ((nextSec - sec.sec) / duration) * 100;
            return (
              <div
                key={`layers-${sec.sec}-${idx}`}
                style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                className="absolute top-0 bottom-0 flex flex-wrap content-start gap-1 overflow-hidden border-r border-[#1c1f29] p-1.5"
              >
                {sec.layers.map((l) => (
                  <span
                    key={l}
                    className="rounded bg-[#191d28] px-1.5 py-0.5 text-[10px] font-medium text-[#b8bfd0]"
                  >
                    {LAYER_LABELS[l]}
                  </span>
                ))}
              </div>
            );
          })}
        </div>

        {/* Live Playhead */}
        <div
          style={{ left: `${playheadPct}%` }}
          className="pointer-events-none absolute top-0 bottom-0 z-10 w-0.5 bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.8)]"
        >
          <div className=" -ml-1.5 h-2.5 w-3.5 rounded-b-sm bg-amber-400" />
        </div>
      </div>
    </section>
  );
}
