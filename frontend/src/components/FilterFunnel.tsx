"use client";
import { useState } from "react";
import type { Funnel, RemovedByCheck } from "@/lib/types";
import CountUp from "./CountUp";

const STAGES: {
  key: keyof Funnel;
  label: string;
  grad: string;
  note: string;
  removedKey?: string;
}[] = [
  { key: "after_bfs", label: "BFS reachable", grad: "from-sky-400 to-sky-500", note: "graph topology" },
  { key: "after_zone2", label: "+ Zone 2 inject", grad: "from-cyan-400 to-cyan-500", note: "global safety" },
  { key: "after_check1_isolation", label: "1 · ISOLATION", grad: "from-emerald-400 to-emerald-500", note: "org_id", removedKey: "check1_isolation" },
  { key: "after_check2_compliance", label: "2 · COMPLIANCE", grad: "from-emerald-500 to-teal-500", note: "MNPI / clearance", removedKey: "check2_compliance" },
  { key: "after_check3_permission", label: "3 · PERMISSION", grad: "from-amber-400 to-amber-500", note: "ceiling", removedKey: "check3_permission" },
  { key: "after_check4_temporal", label: "4 · TEMPORAL", grad: "from-orange-400 to-orange-500", note: "expired / superseded", removedKey: "check4_temporal" },
  { key: "after_check5_derivability", label: "5 · DERIVABILITY", grad: "from-rose-400 to-rose-500", note: "AI already knows", removedKey: "check5_derivability" },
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
    <div className="space-y-1.5">
      {STAGES.map((s) => {
        const count = funnel[s.key] as number;
        const removedN = prev - count;
        prev = count;
        const pct = Math.max(6, (count / total) * 100);
        const list = s.removedKey ? removed?.[s.removedKey] ?? [] : [];
        const clickable = list.length > 0;
        const isOpen = open === s.removedKey;
        return (
          <div key={s.key}>
            <div
              className={`flex items-center gap-3 rounded-lg px-1 py-0.5 ${clickable ? "cursor-pointer hover:bg-slate-50" : ""}`}
              onClick={() => clickable && setOpen(isOpen ? null : s.removedKey!)}
            >
              <div className="w-36 shrink-0 text-right font-mono text-[11px] font-medium text-slate-600">
                {s.label}
              </div>
              {/* centered bar -> funnel silhouette */}
              <div className="flex flex-1 justify-center">
                <div
                  className={`bar-anim flex h-8 items-center justify-center rounded-full bg-gradient-to-r ${s.grad} shadow-sm`}
                  style={{ width: `${pct}%` }}
                >
                  <CountUp value={count} className="text-[13px] font-bold text-white tabular-nums" />
                </div>
              </div>
              <div className="flex w-44 shrink-0 items-center gap-1 text-[11px]">
                {removedN > 0 ? (
                  <span className="font-semibold text-rose-600">−{removedN}</span>
                ) : (
                  <span className="text-slate-400">±0</span>
                )}
                <span className="text-slate-400">{s.note}</span>
                {clickable && <span className="text-slate-400">{isOpen ? "▲" : "▼"}</span>}
              </div>
            </div>

            {isOpen && (
              <div className="fadeup ml-36 mt-1 space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-2">
                {list.map((n) => (
                  <div key={n.id} className="flex items-center gap-2 text-xs">
                    <span className="font-mono text-[10px] text-slate-400">{n.id}</span>
                    <span className="text-slate-700">{n.title}</span>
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
      <p className="pt-1 text-center text-[11px] text-slate-400">
        click any check to reveal the exact nodes it removed
      </p>
    </div>
  );
}

function Tag({ children, danger }: { children: React.ReactNode; danger?: boolean }) {
  return (
    <span
      className={`rounded px-1.5 py-0.5 text-[10px] font-mono ${
        danger ? "bg-rose-100 text-rose-700" : "bg-slate-200 text-slate-600"
      }`}
    >
      {children}
    </span>
  );
}
