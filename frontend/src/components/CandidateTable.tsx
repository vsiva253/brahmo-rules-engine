"use client";
import { useMemo, useState } from "react";
import type { Candidate } from "@/lib/types";

const TYPE_STYLE: Record<string, { dot: string; label: string }> = {
  CONSTRAINT: { dot: "bg-rose-500", label: "CONSTRAINT" },
  ANTI_PATTERN: { dot: "bg-orange-500", label: "ANTI-PATTERN" },
  DECISION: { dot: "bg-amber-500", label: "DECISION" },
  FACT: { dot: "bg-sky-500", label: "FACT" },
};

const ORDER = ["CONSTRAINT", "ANTI_PATTERN", "DECISION", "FACT"];

export default function CandidateTable({ candidates }: { candidates: Candidate[] }) {
  const [hideZone2, setHideZone2] = useState(false);

  const shown = useMemo(
    () => (hideZone2 ? candidates.filter((c) => !c.came_from_zone2) : candidates),
    [candidates, hideZone2]
  );
  const zone2Count = candidates.filter((c) => c.came_from_zone2).length;

  const groups = useMemo(() => {
    const g: Record<string, Candidate[]> = {};
    for (const c of shown) (g[c.type] ??= []).push(c);
    return g;
  }, [shown]);

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-800">
          Candidate Set <span className="text-slate-400">· {shown.length} nodes</span>
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={hideZone2}
            onChange={(e) => setHideZone2(e.target.checked)}
            className="accent-cyan-500"
          />
          Remove Zone 2
          {hideZone2 && <span className="font-semibold text-rose-600">−{zone2Count} safety lost</span>}
        </label>
      </div>

      <div className="space-y-4">
        {ORDER.filter((t) => groups[t]?.length).map((t) => (
          <div key={t}>
            <div className="mb-1.5 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <span className={`h-2 w-2 rounded-full ${TYPE_STYLE[t].dot}`} />
              {TYPE_STYLE[t].label} <span className="text-slate-400">({groups[t].length})</span>
            </div>
            <div className="space-y-1.5">
              {groups[t].map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm transition hover:border-brand-200"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-semibold text-slate-800">
                      {c.title}
                      {c.came_from_zone2 && (
                        <span className="ml-2 rounded-full bg-cyan-100 px-2 py-0.5 text-[10px] font-semibold text-cyan-700">
                          ◆ ZONE 2 GLOBAL
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-400">{c.id}</span>
                  </div>
                  <div className="mt-1 line-clamp-2 text-xs text-slate-500">{c.content}</div>
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-mono">
                    <Badge>imp {c.importance.toFixed(2)}</Badge>
                    <Badge>L{c.hierarchy_level}</Badge>
                    <Badge>dist {c.distance_from_entry}</Badge>
                    <Badge>{c.compression_hint}</Badge>
                    {c.department && <Badge>{c.department}</Badge>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-600">{children}</span>
  );
}
