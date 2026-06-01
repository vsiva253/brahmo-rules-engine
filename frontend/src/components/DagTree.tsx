"use client";
import { useMemo } from "react";
import type { GraphLevel, PipelineResult } from "@/lib/types";

export default function DagTree({
  levels,
  result,
}: {
  levels: GraphLevel[];
  result: PipelineResult | null;
}) {
  const reachable = useMemo(
    () => new Set(result?.bfs.reachable_levels ?? []),
    [result]
  );
  const allowed = useMemo(
    () => new Set(result?.bfs.allowed_levels ?? []),
    [result]
  );

  // Build children map for a simple indented tree from the root.
  const byId = useMemo(() => Object.fromEntries(levels.map((l) => [l.id, l])), [levels]);
  const children = useMemo(() => {
    const c: Record<string, string[]> = {};
    for (const l of levels) for (const p of l.parent_ids) (c[p] ??= []).push(l.id);
    return c;
  }, [levels]);

  const roots = levels.filter((l) => l.parent_ids.length === 0).map((l) => l.id);
  const rows: { id: string; depth: number }[] = [];
  const seen = new Set<string>();
  const walk = (id: string, depth: number) => {
    if (seen.has(id)) return;
    seen.add(id);
    rows.push({ id, depth });
    for (const ch of children[id] ?? []) walk(ch, depth + 1);
  };
  roots.forEach((r) => walk(r, 0));
  // include global branch / any orphan
  levels.forEach((l) => !seen.has(l.id) && walk(l.id, 0));

  return (
    <div>
      <div className="mb-2 text-sm font-semibold text-slate-200">
        DAG — hierarchy levels{" "}
        {result && (
          <span className="text-xs font-normal text-slate-400">
            (entry: {result.entry_point})
          </span>
        )}
      </div>
      <div className="space-y-0.5 font-mono text-xs">
        {rows.map(({ id, depth }) => {
          const l = byId[id];
          const isEntry = result?.entry_point === id;
          const isReach = reachable.has(id);
          const isAllowed = allowed.has(id);
          const isGlobal = l.zone === 2;
          return (
            <div
              key={id}
              className="flex items-center gap-2"
              style={{ paddingLeft: depth * 14 }}
            >
              <span className="w-4 text-center">
                {isEntry ? "▶" : isGlobal ? "◆" : isReach ? (isAllowed ? "●" : "◐") : "○"}
              </span>
              <span
                className={
                  isEntry
                    ? "rounded bg-fuchsia-500/30 px-1 text-fuchsia-200"
                    : isGlobal
                    ? "text-cyan-300"
                    : isAllowed
                    ? "text-emerald-300"
                    : isReach
                    ? "text-amber-300/80"
                    : "text-slate-600"
                }
              >
                [L{l.level_number}] {l.level_name}
                {l.node_count > 0 && (
                  <span className="ml-1 text-slate-500">·{l.node_count}</span>
                )}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 space-y-0.5 text-[10px] text-slate-500">
        <div>▶ entry · ● reachable + permitted · ◐ reachable, above ceiling</div>
        <div>◆ Zone 2 global · ○ not reachable (silently excluded) · ·N = node count</div>
      </div>
    </div>
  );
}
