"use client";
import { useMemo, useState } from "react";
import type { Candidate } from "@/lib/types";

const TYPE_STYLE: Record<string, { dot: string; label: string }> = {
  CONSTRAINT: { dot: "bg-rose-500", label: "🔴 CONSTRAINT" },
  ANTI_PATTERN: { dot: "bg-orange-500", label: "🟠 ANTI_PATTERN" },
  DECISION: { dot: "bg-amber-400", label: "🟡 DECISION" },
  FACT: { dot: "bg-sky-400", label: "🔵 FACT" },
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
        <div className="text-sm font-semibold text-slate-200">
          Candidate Set ({shown.length} nodes)
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={hideZone2}
            onChange={(e) => setHideZone2(e.target.checked)}
            className="accent-cyan-400"
          />
          Remove Zone 2 injection
          {hideZone2 && (
            <span className="text-rose-300">
              (−{zone2Count} drug-safety nodes lost)
            </span>
          )}
        </label>
      </div>

      <div className="space-y-4">
        {ORDER.filter((t) => groups[t]?.length).map((t) => (
          <div key={t}>
            <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <span className={`h-2 w-2 rounded-full ${TYPE_STYLE[t].dot}`} />
              {TYPE_STYLE[t].label} ({groups[t].length})
            </div>
            <div className="space-y-1.5">
              {groups[t].map((c) => (
                <div
                  key={c.id}
                  className="rounded-md border border-line bg-panel/60 p-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-medium text-slate-100">
                      {c.title}
                      {c.came_from_zone2 && (
                        <span className="ml-2 rounded bg-cyan-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-cyan-300">
                          ◆ ZONE 2 GLOBAL
                        </span>
                      )}
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-slate-500">
                      {c.id}
                    </span>
                  </div>
                  <div className="mt-1 line-clamp-2 text-xs text-slate-400">
                    {c.content}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5 text-[10px] font-mono">
                    <Badge>imp {c.importance.toFixed(2)}</Badge>
                    <Badge>L{c.hierarchy_level}</Badge>
                    <Badge>dist {c.distance_from_entry}</Badge>
                    <Badge>{c.zone_label}</Badge>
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
    <span className="rounded bg-slate-700/50 px-1.5 py-0.5 text-slate-300">
      {children}
    </span>
  );
}
