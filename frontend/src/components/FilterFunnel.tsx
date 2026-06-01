"use client";
import { useState } from "react";
import type { Funnel, RemovedByCheck } from "@/lib/types";

const STAGES: {
  key: keyof Funnel;
  label: string;
  color: string;
  note: string;
  removedKey?: string;
}[] = [
  { key: "after_bfs", label: "BFS reachable", color: "bg-sky-500", note: "graph topology" },
  { key: "after_zone2", label: "+ Zone 2 inject", color: "bg-cyan-400", note: "global safety" },
  { key: "after_check1_isolation", label: "1 · ISOLATION", color: "bg-emerald-500", note: "org_id", removedKey: "check1_isolation" },
  { key: "after_check2_compliance", label: "2 · COMPLIANCE", color: "bg-emerald-500", note: "MNPI / clearance", removedKey: "check2_compliance" },
  { key: "after_check3_permission", label: "3 · PERMISSION", color: "bg-amber-500", note: "ceiling", removedKey: "check3_permission" },
  { key: "after_check4_temporal", label: "4 · TEMPORAL", color: "bg-amber-500", note: "expired / superseded", removedKey: "check4_temporal" },
  { key: "after_check5_derivability", label: "5 · DERIVABILITY", color: "bg-rose-500", note: "AI already knows", removedKey: "check5_derivability" },
];

export default function FilterFunnel({
  funnel,
  removed,
}: {
  funnel: Funnel;
  removed: RemovedByCheck;
}) {
  const total = funnel.total_nodes || 1;
  const [open, setOpen] = useState<string | null>(null);
  let prev = funnel.total_nodes;

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-xs text-slate-400">
        <span className="font-mono">TOTAL GRAPH: {funnel.total_nodes} nodes</span>
        <span className="text-slate-600">→ click a check to see exactly what it removed</span>
      </div>
      {STAGES.map((s) => {
        const count = funnel[s.key] as number;
        const removedN = prev - count;
        prev = count;
        const pct = Math.max(2, (count / total) * 100);
        const list = s.removedKey ? removed?.[s.removedKey] ?? [] : [];
        const clickable = list.length > 0;
        const isOpen = open === s.removedKey;
        return (
          <div key={s.key}>
            <div
              className={`flex items-center gap-3 rounded ${clickable ? "cursor-pointer hover:bg-slate-800/40" : ""}`}
              onClick={() => clickable && setOpen(isOpen ? null : s.removedKey!)}
            >
              <div className="w-40 shrink-0 text-right font-mono text-xs text-slate-300">
                {s.label}
              </div>
              <div className="relative h-7 flex-1 rounded bg-slate-800/60">
                <div
                  className={`bar-anim flex h-7 items-center justify-end rounded ${s.color} pr-2`}
                  style={{ width: `${pct}%` }}
                >
                  <span className="text-xs font-bold text-black/80">{count}</span>
                </div>
              </div>
              <div className="w-48 shrink-0 text-xs">
                {removedN > 0 ? (
                  <span className="text-rose-300">−{removedN} removed</span>
                ) : (
                  <span className="text-slate-500">±0</span>
                )}
                <span className="ml-1 text-slate-600">({s.note})</span>
                {clickable && (
                  <span className="ml-1 text-slate-500">{isOpen ? "▲" : "▼"}</span>
                )}
              </div>
            </div>

            {isOpen && (
              <div className="ml-40 mr-0 mt-1 space-y-1 rounded-md border border-line bg-ink/70 p-2">
                {list.map((n) => (
                  <div key={n.id} className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-[10px] text-slate-500">{n.id}</span>
                    <span className="text-slate-200">{n.title}</span>
                    <span className="ml-auto flex gap-1">
                      {n.department && <Tag>{n.department}</Tag>}
                      {n.compliance_tags.map((t) => (
                        <Tag key={t} danger>{t}</Tag>
                      ))}
                      {n.status === "SUPERSEDED" && <Tag danger>SUPERSEDED</Tag>}
                      {s.removedKey === "check5_derivability" && (
                        <Tag>score {n.derivability_score.toFixed(2)}</Tag>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}
      {!removed && (
        <p className="text-[10px] text-slate-600">
          (drill-down detail loads with explain mode — counts shown above)
        </p>
      )}
    </div>
  );
}

function Tag({ children, danger }: { children: React.ReactNode; danger?: boolean }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-mono ${
        danger ? "bg-rose-500/20 text-rose-300" : "bg-slate-700/50 text-slate-300"
      }`}
    >
      {children}
    </span>
  );
}
