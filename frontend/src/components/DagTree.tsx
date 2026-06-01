"use client";
import { useMemo } from "react";
import type { GraphLevel, PipelineResult } from "@/lib/types";

/**
 * Animated SVG DAG. Levels are laid out in rows by level_number (root at top),
 * siblings spread horizontally. Parent→child edges are drawn from parent_ids.
 * Node colour reflects per-user reach and transitions when the user switches.
 */
export default function DagTree({
  levels,
  result,
}: {
  levels: GraphLevel[];
  result: PipelineResult | null;
}) {
  const reachable = useMemo(() => new Set(result?.bfs.reachable_levels ?? []), [result]);
  const allowed = useMemo(() => new Set(result?.bfs.allowed_levels ?? []), [result]);
  const entry = result?.entry_point;

  const W = 760;
  const ROW_H = 78;
  const PAD_Y = 34;

  const { pos, rows, edges } = useMemo(() => {
    // group by level_number -> rows (sorted top to bottom)
    const byRow = new Map<number, GraphLevel[]>();
    for (const l of levels) {
      if (!byRow.has(l.level_number)) byRow.set(l.level_number, []);
      byRow.get(l.level_number)!.push(l);
    }
    const rows = [...byRow.entries()].sort((a, b) => a[0] - b[0]);
    const pos: Record<string, { x: number; y: number }> = {};
    rows.forEach(([, group], ri) => {
      group.sort((a, b) => a.id.localeCompare(b.id));
      const step = W / (group.length + 1);
      group.forEach((l, i) => {
        pos[l.id] = { x: step * (i + 1), y: PAD_Y + ri * ROW_H };
      });
    });
    const edges: { from: string; to: string }[] = [];
    for (const l of levels) for (const p of l.parent_ids) {
      if (pos[p] && pos[l.id]) edges.push({ from: p, to: l.id });
    }
    return { pos, rows, edges };
  }, [levels]);

  const H = PAD_Y * 2 + (rows.length - 1) * ROW_H;

  const state = (id: string) =>
    id === entry ? "entry"
    : levels.find((l) => l.id === id)?.zone === 2 ? "global"
    : allowed.has(id) ? "allowed"
    : reachable.has(id) ? "reach"
    : "off";

  const FILL: Record<string, string> = {
    entry: "#0d9488", allowed: "#10b981", reach: "#f59e0b",
    global: "#06b6d4", off: "#e2e8f0",
  };
  const STROKE: Record<string, string> = {
    entry: "#0f766e", allowed: "#059669", reach: "#d97706",
    global: "#0891b2", off: "#cbd5e1",
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <div className="text-sm font-semibold text-slate-800">
          Hierarchy DAG{" "}
          {result && <span className="text-xs font-normal text-slate-400">· entry {entry}</span>}
        </div>
        <div className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
          {reachable.size}/{levels.length} reachable
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" style={{ maxHeight: 460 }}>
        {/* edges */}
        {edges.map((e, i) => {
          const childReach = reachable.has(e.to);
          return (
            <line
              key={i}
              className="dag-edge"
              x1={pos[e.from].x} y1={pos[e.from].y}
              x2={pos[e.to].x} y2={pos[e.to].y}
              stroke={childReach ? "#5eead4" : "#e2e8f0"}
              strokeWidth={childReach ? 2 : 1}
            />
          );
        })}
        {/* nodes */}
        {levels.map((l) => {
          const p = pos[l.id];
          if (!p) return null;
          const s = state(l.id);
          const dim = s === "off";
          return (
            <g key={l.id} className={`dag-node ${s}`} opacity={dim ? 0.55 : 1}>
              <circle
                cx={p.x} cy={p.y} r={l.node_count ? 15 : 11}
                fill={FILL[s]} stroke={STROKE[s]} strokeWidth={2}
              />
              {l.node_count > 0 && (
                <text x={p.x} y={p.y + 3.5} textAnchor="middle"
                  fontSize="9" fontWeight="700" fill={dim ? "#94a3b8" : "#ffffff"}>
                  {l.node_count}
                </text>
              )}
              <text x={p.x} y={p.y + 27} textAnchor="middle"
                fontSize="8.5" fontWeight="500" fill={dim ? "#94a3b8" : "#475569"}>
                {shortName(l.level_name)}
              </text>
              <text x={p.x} y={p.y - 19} textAnchor="middle"
                fontSize="7.5" fill="#94a3b8">
                L{l.level_number}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-slate-500">
        <Legend c="#0d9488" t="entry point" />
        <Legend c="#10b981" t="reachable + permitted" />
        <Legend c="#f59e0b" t="reachable, above ceiling" />
        <Legend c="#06b6d4" t="Zone 2 global" />
        <Legend c="#e2e8f0" t="not reachable (silently excluded)" />
        <span className="text-slate-400">· number = nodes at that level</span>
      </div>
    </div>
  );
}

function Legend({ c, t }: { c: string; t: string }) {
  return (
    <span className="flex items-center gap-1">
      <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: c }} />
      {t}
    </span>
  );
}

function shortName(name: string): string {
  return name
    .replace("Department", "Dept")
    .replace("Orthopaedics", "Ortho")
    .replace("General Medicine", "Medicine")
    .replace("Administrative", "Admin")
    .replace("Constraints", "")
    .replace("Patient: ", "")
    .trim()
    .slice(0, 16);
}
