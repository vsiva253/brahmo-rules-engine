"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";

const TRIO = ["U-PRIYA", "U-VIKRAM", "U-SURESH"];

export default function ComparisonView() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.compare(TRIO).then(setRows).catch((e) => setErr(String(e)));
  }, []);

  if (err) return <p className="text-rose-400 text-sm">{err}</p>;
  if (!rows) return <p className="text-slate-500 text-sm">Loading comparison…</p>;

  const allIds = new Set<string>();
  rows.forEach((r) => r.candidate_ids.forEach((i: string) => allIds.add(i)));

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
      {rows.map((r) => (
        <div key={r.user} className="rounded-lg border border-line bg-panel/60 p-3">
          <div className="text-sm font-bold text-slate-100">{r.user_name}</div>
          <div className="text-xs text-slate-400">
            {r.role} · ceiling L{r.ceiling_level} · {r.department}
          </div>
          <div className="mt-2 space-y-1 font-mono text-xs">
            <Line label="BFS reach" value={r.funnel.after_bfs} />
            <Line label="+ Zone 2" value={r.funnel.after_zone2} />
            <Line label="after 5 checks" value={r.candidate_count} strong />
            <Line label="time (ms)" value={r.total_ms} />
          </div>
          <div className="mt-2 text-[11px] text-slate-400">
            entry: <span className="text-slate-200">{r.entry_point}</span>
          </div>
        </div>
      ))}
      <div className="md:col-span-3 text-center text-xs text-slate-500">
        Same graph · same code · {rows.map((r) => r.candidate_count).join(" / ")} nodes —
        the difference is entirely the user profile.
      </div>
    </div>
  );
}

function Line({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-400">{label}</span>
      <span className={strong ? "font-bold text-emerald-300" : "text-slate-200"}>
        {value}
      </span>
    </div>
  );
}
