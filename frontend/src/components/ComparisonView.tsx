"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import CountUp from "./CountUp";

const TRIO = ["U-PRIYA", "U-VIKRAM", "U-SURESH"];
const ACCENT = ["border-sky-200", "border-amber-200", "border-rose-200"];

export default function ComparisonView() {
  const [rows, setRows] = useState<any[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api.compare(TRIO).then(setRows).catch((e) => setErr(String(e)));
  }, []);

  if (err) return <p className="text-sm text-rose-500">{err}</p>;
  if (!rows) return <p className="text-sm text-slate-400">Loading comparison…</p>;

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
      {rows.map((r, i) => (
        <div key={r.user} className={`card border-t-4 ${ACCENT[i]} p-4`}>
          <div className="text-base font-bold text-slate-900">{r.user_name}</div>
          <div className="text-xs text-slate-500">
            {r.role} · ceiling L{r.ceiling_level} · {r.department}
          </div>
          <div className="my-3 flex items-end gap-2">
            <CountUp value={r.candidate_count} className="text-4xl font-extrabold text-brand-600 tabular-nums" />
            <span className="pb-1 text-xs text-slate-400">nodes after 5 checks</span>
          </div>
          <div className="space-y-1 font-mono text-xs">
            <Line label="BFS reach" value={r.funnel.after_bfs} />
            <Line label="+ Zone 2" value={r.funnel.after_zone2} />
            <Line label="time (ms)" value={r.total_ms} />
          </div>
          <div className="mt-2 text-[11px] text-slate-500">
            entry <span className="font-medium text-slate-700">{r.entry_point}</span>
          </div>
        </div>
      ))}
      <div className="text-center text-xs text-slate-500 md:col-span-3">
        Same graph · same code ·{" "}
        <span className="font-semibold text-slate-700">
          {rows.map((r) => r.candidate_count).join(" / ")}
        </span>{" "}
        nodes — the only difference is the user profile.
      </div>
    </div>
  );
}

function Line({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex justify-between">
      <span className="text-slate-400">{label}</span>
      <span className="text-slate-700">{value}</span>
    </div>
  );
}
