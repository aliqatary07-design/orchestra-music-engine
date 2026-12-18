import { Check, Copy, Play, X } from "lucide-react";
import { useState } from "react";
import { estimateScoreTokens, sanitizeScorePlan } from "../engine/validator";
import type { ScorePlan } from "../engine/types";

interface JsonScoreInspectorProps {
  plan: ScorePlan;
  onApplyPlan: (newPlan: ScorePlan) => void;
  onClose: () => void;
}

export function JsonScoreInspector({
  plan,
  onApplyPlan,
  onClose,
}: JsonScoreInspectorProps) {
  const [text, setText] = useState(() => JSON.stringify(plan, null, 2));
  const [prevPlan, setPrevPlan] = useState<ScorePlan>(plan);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  if (plan !== prevPlan) {
    setPrevPlan(plan);
    setText(JSON.stringify(plan, null, 2));
    setError(null);
  }

  const stats = estimateScoreTokens(plan);

  const handleApply = () => {
    try {
      const parsed = JSON.parse(text);
      const sanitized = sanitizeScorePlan(parsed);
      setError(null);
      onApplyPlan(sanitized);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid JSON ScorePlan.");
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(plan));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API may be blocked in insecure contexts
    }
  };

  return (
    <aside className="flex h-full w-full flex-col border-l border-[#22252f] bg-[#0e1016] lg:w-96">
      <div className="flex items-center justify-between border-b border-[#22252f] px-4 py-3">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#eceef2]">
            Compact ScorePlan JSON
          </h2>
          <p className="mt-0.5 font-mono text-[11px] text-amber-400">
            ~{stats.tokens} tokens · {stats.bytes} bytes
          </p>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            className="rounded p-1.5 text-[#8d95a8] hover:bg-[#1a1e29] hover:text-white"
            title="Copy compact JSON"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1.5 text-[#8d95a8] hover:bg-[#1a1e29] hover:text-white"
            aria-label="Close JSON inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 p-3">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          spellCheck={false}
          className="h-full min-h-[320px] w-full resize-none rounded border border-[#22252f] bg-[#090b0f] p-3 font-mono text-[11px] leading-relaxed text-[#d4dae6] focus:border-amber-500/60 focus:outline-none"
        />
      </div>

      {error && (
        <div className="mx-3 mb-2 rounded border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-300">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between border-t border-[#22252f] px-4 py-3">
        <span className="text-[11px] text-[#7c8396]">
          Edit JSON & re-render live
        </span>
        <button
          type="button"
          onClick={handleApply}
          className="flex items-center gap-1.5 rounded bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#0b0c10] hover:bg-amber-400"
        >
          <Play className="h-3 w-3" />
          <span>Apply & Re-render</span>
        </button>
      </div>
    </aside>
  );
}
