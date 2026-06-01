"use client";
import type { Funnel } from "@/lib/types";

const STAGES: { key: keyof Funnel; label: string; color: string; note: string }[] = [
  { key: "after_bfs", label: "BFS reachable", color: "bg-sky-500", note: "graph topology" },
  { key: "after_zone2", label: "+ Zone 2 inject", color: "bg-cyan-400", note: "global safety" },
  { key: "after_check1_isolation", label: "1 · ISOLATION", color: "bg-emerald-500", note: "org_id" },
  { key: "after_check2_compliance", label: "2 · COMPLIANCE", color: "bg-emerald-500", note: "MNPI / clearance" },
  { key: "after_check3_permission", label: "3 · PERMISSION", color: "bg-amber-500", note: "ceiling" },
  { key: "after_check4_temporal", label: "4 · TEMPORAL", color: "bg-amber-500", note: "expired / superseded" },
  { key: "after_check5_derivability", label: "5 · DERIVABILITY", color: "bg-rose-500", note: "AI already knows" },
];

export default function FilterFunnel({ funnel }: { funnel: Funnel }) {
  const total = funnel.total_nodes || 1;
  let prev = funnel.total_nodes;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <span className="font-mono">TOTAL GRAPH: {funnel.total_nodes} nodes</span>
        <span className="text-slate-600">→ each bar is the count after that stage</span>
      </div>
      {STAGES.map((s) => {
        const count = funnel[s.key] as number;
        const removed = prev - count;
        prev = count;
        const pct = Math.max(2, (count / total) * 100);
        return (
          <div key={s.key} className="flex items-center gap-3">
            <div className="w-40 shrink-0 text-right font-mono text-xs text-slate-300">
              {s.label}
            </div>
            <div className="relative h-7 flex-1 rounded bg-slate-800/60">
              <div
                className={`bar-anim h-7 rounded ${s.color} flex items-center justify-end pr-2`}
                style={{ width: `${pct}%` }}
              >
                <span className="text-xs font-bold text-black/80">{count}</span>
              </div>
            </div>
            <div className="w-44 shrink-0 text-xs">
              {removed > 0 ? (
                <span className="text-rose-300">−{removed} removed</span>
              ) : (
                <span className="text-slate-500">±0</span>
              )}
              <span className="ml-1 text-slate-600">({s.note})</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
