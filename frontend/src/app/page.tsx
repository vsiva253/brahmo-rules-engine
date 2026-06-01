"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { UserLite, PipelineResult, GraphLevel } from "@/lib/types";
import FilterFunnel from "@/components/FilterFunnel";
import CandidateTable from "@/components/CandidateTable";
import DagTree from "@/components/DagTree";
import ComparisonView from "@/components/ComparisonView";
import CountUp from "@/components/CountUp";

export default function Home() {
  const [users, setUsers] = useState<UserLite[]>([]);
  const [levels, setLevels] = useState<GraphLevel[]>([]);
  const [userId, setUserId] = useState<string>("U-PRIYA");
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<"pipeline" | "compare">("pipeline");
  const [tourCaption, setTourCaption] = useState<string | null>(null);

  useEffect(() => {
    api.users().then(setUsers).catch((e) => setErr(String(e)));
    api.graph().then((g) => setLevels(g.levels)).catch(() => {});
  }, []);

  async function run(id: string) {
    setLoading(true);
    setErr(null);
    try {
      setResult(await api.pipeline(id, true)); // explain=true -> funnel drill-down
    } catch (e) {
      setErr(String(e));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  const TOUR = [
    { id: "U-PRIYA", cap: "Nurse Priya — VIEWER, ceiling L10. BFS reaches only the Ortho branch → 13 nodes. Cardiology, Paeds, Medicine are silently absent." },
    { id: "U-VIKRAM", cap: "Dr. Vikram — HOD. Same graph, same code. Permission now opens every level → the L5/L8 ortho decisions Priya couldn't see appear. 21 nodes." },
    { id: "U-SURESH", cap: "Admin Suresh — ADMIN, full clearance. Sees the whole graph, minus only stale and AI-derivable nodes. 42 nodes." },
  ];

  async function runTour() {
    setTab("pipeline");
    for (const step of TOUR) {
      setTourCaption(step.cap);
      setUserId(step.id);
      await new Promise((r) => setTimeout(r, 4000));
    }
    setTourCaption(null);
  }

  useEffect(() => {
    if (userId) run(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const sel = users.find((u) => u.id === userId);

  return (
    <div className="min-h-screen">
      {/* App bar */}
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <Logo />
            <div>
              <div className="text-base font-bold leading-tight text-slate-900">
                BRAHMO <span className="font-medium text-slate-400">Rules Engine</span>
              </div>
              <div className="text-xs text-slate-500">
                BFS traversal + 5-check filter — knowledge graph to candidate set
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <Pill tone="emerald">● ZERO LLM</Pill>
            <Pill tone="sky">● DETERMINISTIC</Pill>
            {result && <Pill tone="slate">backend: {result.backend}</Pill>}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6">
        {/* Tabs */}
        <div className="mb-4 flex gap-2">
          {(["pipeline", "compare"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
                tab === t
                  ? "bg-brand-600 text-white shadow-sm"
                  : "bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-800"
              }`}
            >
              {t === "pipeline" ? "Pipeline" : "Compare users"}
            </button>
          ))}
        </div>

        {err && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {err} — is the backend running on :8000?{" "}
            <code className="rounded bg-rose-100 px-1">uvicorn main:app --port 8000</code>
          </div>
        )}

        {tab === "compare" ? (
          <ComparisonView />
        ) : (
          <>
            {/* Controls */}
            <div className="card mb-5 flex flex-wrap items-center gap-3 p-3">
              <label className="text-sm font-medium text-slate-600">User</label>
              <select
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-800 shadow-sm focus:border-brand-500 focus:outline-none"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {u.role}, L{u.ceiling_level}, {u.department}
                  </option>
                ))}
              </select>
              <button
                onClick={() => run(userId)}
                className="rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
              >
                {loading ? "Running…" : "Run Pipeline"}
              </button>
              <button
                onClick={runTour}
                disabled={!!tourCaption}
                className="rounded-lg border border-brand-300 bg-brand-50 px-3 py-1.5 text-sm font-semibold text-brand-700 transition hover:bg-brand-100 disabled:opacity-50"
              >
                {tourCaption ? "Touring…" : "▶ Guided tour"}
              </button>
              {sel && (
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <RoleBadge role={sel.role} />
                  clearance: {sel.compliance_clearance.length ? sel.compliance_clearance.join(", ") : "none"}
                </span>
              )}
              {result && (
                <span className="ml-auto font-mono text-xs text-slate-500">
                  {result.pipeline_timing.total_ms} ms · 0 LLM calls
                </span>
              )}
            </div>

            {/* Guided-tour caption */}
            {tourCaption && (
              <div className="fadeup mb-5 rounded-xl border border-brand-200 bg-brand-50 p-3 text-sm text-brand-800">
                <span className="mr-2 rounded bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">TOUR</span>
                {tourCaption}
              </div>
            )}

            {/* Stage cards */}
            {result && (
              <div className={`mb-5 grid grid-cols-2 gap-3 transition-opacity md:grid-cols-4 ${loading ? "opacity-50" : ""}`}>
                <StageCard label="TOTAL" value={result.funnel.total_nodes} sub="in graph" />
                <StageCard label="BFS REACH" value={result.funnel.after_bfs} sub="reachable" arrow />
                <StageCard label="+ ZONE 2" value={result.funnel.after_zone2} sub="combined" arrow />
                <StageCard label="5-CHECK" value={result.candidate_count} sub="final set" arrow highlight />
              </div>
            )}

            {/* Funnel */}
            {result && (
              <section className={`card mb-5 p-5 transition-opacity ${loading ? "opacity-50" : ""}`}>
                <h2 className="mb-1 text-sm font-semibold text-slate-800">Filter Funnel</h2>
                <p className="mb-4 text-xs text-slate-500">
                  {result.funnel.total_nodes} nodes enter · {result.candidate_count} survive all five sequential checks
                </p>
                <FilterFunnel funnel={result.funnel} removed={result.removed_by_check} />
              </section>
            )}

            {/* DAG + candidates */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className="card p-5">
                <DagTree levels={levels} result={result} />
              </section>
              <section className="card p-5">
                {result ? (
                  <CandidateTable candidates={result.candidate_set} />
                ) : (
                  <p className="text-sm text-slate-400">No result.</p>
                )}
              </section>
            </div>
          </>
        )}

        <footer className="mt-8 text-center text-[11px] text-slate-400">
          Deterministic · zero-LLM · silent exclusion · GAP-5 — same graph, different user, different result
        </footer>
      </main>
    </div>
  );
}

function StageCard({
  label, value, sub, highlight, arrow,
}: {
  label: string; value: number; sub: string; highlight?: boolean; arrow?: boolean;
}) {
  return (
    <div className="relative">
      {arrow && (
        <div className="absolute -left-2.5 top-1/2 hidden -translate-y-1/2 text-slate-300 md:block">
          →
        </div>
      )}
      <div
        className={`card p-4 ${
          highlight ? "bg-brand-50 ring-1 ring-brand-200" : ""
        }`}
      >
        <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          {label}
        </div>
        <CountUp
          value={value}
          className={`block text-4xl font-extrabold tabular-nums ${
            highlight ? "text-brand-600" : "text-slate-800"
          }`}
        />
        <div className="text-xs text-slate-400">{sub}</div>
      </div>
    </div>
  );
}

function Pill({ children, tone }: { children: React.ReactNode; tone: "emerald" | "sky" | "slate" }) {
  const map = {
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    sky: "bg-sky-50 text-sky-700 ring-sky-200",
    slate: "bg-slate-50 text-slate-600 ring-slate-200",
  }[tone];
  return (
    <span className={`rounded-full px-3 py-1 text-[11px] font-semibold ring-1 ${map}`}>
      {children}
    </span>
  );
}

function RoleBadge({ role }: { role: string }) {
  const tone: Record<string, string> = {
    ADMIN: "bg-rose-100 text-rose-700",
    HOD: "bg-amber-100 text-amber-700",
    EDITOR: "bg-sky-100 text-sky-700",
    VIEWER: "bg-slate-100 text-slate-600",
    QUALITY: "bg-violet-100 text-violet-700",
    AUDITOR: "bg-teal-100 text-teal-700",
  };
  return (
    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${tone[role] ?? "bg-slate-100 text-slate-600"}`}>
      {role}
    </span>
  );
}

function Logo() {
  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 shadow-sm">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
        <path d="M3 5h18l-7 8v6l-4 2v-8L3 5z" fill="white" />
      </svg>
    </div>
  );
}
