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
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/70 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <Logo />
            <div>
              <div className="text-[15px] font-semibold leading-tight tracking-tight text-slate-900">
                BRAHMO <span className="font-normal text-slate-400">Rules Engine</span>
              </div>
              <div className="text-[11px] tracking-tight text-slate-500">
                BFS traversal + 5-check filter · knowledge graph → candidate set
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Pill tone="emerald">ZERO LLM</Pill>
            <Pill tone="sky">DETERMINISTIC</Pill>
            {result && <Pill tone="slate">{result.backend}</Pill>}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-7">
        {/* Tabs */}
        <div className="mb-5 flex gap-1.5">
          {(["pipeline", "compare"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-xl px-4 py-1.5 text-[13px] font-medium transition-all ${
                tab === t
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-500 hover:bg-white hover:text-slate-900"
              }`}
            >
              {t === "pipeline" ? "Pipeline" : "Compare users"}
            </button>
          ))}
        </div>

        {err && (
          <div className="mb-4 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {err} — is the backend running on :8000?{" "}
            <code className="rounded bg-rose-100 px-1">uvicorn main:app --port 8000</code>
          </div>
        )}

        {tab === "compare" ? (
          <ComparisonView />
        ) : (
          <>
            {/* Controls */}
            <div className="card mb-6 flex flex-wrap items-center gap-3 p-3.5">
              <label className="pl-1 text-[13px] font-medium text-slate-500">User</label>
              <select
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] font-medium text-slate-800 shadow-sm transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} — {u.role}, L{u.ceiling_level}, {u.department}
                  </option>
                ))}
              </select>
              <button
                onClick={() => run(userId)}
                className="rounded-xl bg-brand-600 px-4 py-2 text-[13px] font-semibold text-white shadow-sm transition-all hover:bg-brand-700 hover:shadow-md active:scale-95"
              >
                {loading ? "Running…" : "Run Pipeline"}
              </button>
              <button
                onClick={runTour}
                disabled={!!tourCaption}
                className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-[13px] font-semibold text-brand-700 transition-all hover:border-brand-300 hover:bg-brand-50 active:scale-95 disabled:opacity-50"
              >
                {tourCaption ? "Touring…" : "▶ Guided tour"}
              </button>
              {sel && (
                <span className="flex items-center gap-1.5 text-xs text-slate-500">
                  <RoleBadge role={sel.role} />
                  {sel.compliance_clearance.length ? sel.compliance_clearance.join(" · ") : "no clearance"}
                </span>
              )}
              {result && (
                <span className="ml-auto pr-1 font-mono text-[11px] text-slate-400">
                  {result.pipeline_timing.total_ms} ms · 0 LLM calls
                </span>
              )}
            </div>

            {/* Guided-tour caption */}
            {tourCaption && (
              <div className="fadeup mb-6 flex items-start gap-2.5 rounded-2xl border border-brand-200 bg-gradient-to-r from-brand-50 to-white p-3.5 text-[13px] text-brand-900">
                <span className="mt-0.5 rounded-md bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-white">TOUR</span>
                {tourCaption}
              </div>
            )}

            {/* Stage cards */}
            {result && (
              <div className={`mb-6 grid grid-cols-2 gap-3 transition-opacity duration-300 md:grid-cols-4 ${loading ? "opacity-50" : ""}`}>
                <StageCard label="Total graph" value={result.funnel.total_nodes} sub="nodes" />
                <StageCard label="BFS reach" value={result.funnel.after_bfs} sub="reachable" arrow />
                <StageCard label="+ Zone 2" value={result.funnel.after_zone2} sub="combined" arrow />
                <StageCard label="Candidate set" value={result.candidate_count} sub="after 5 checks" arrow highlight />
              </div>
            )}

            {/* Funnel */}
            {result && (
              <section className={`card mb-6 p-6 transition-opacity duration-300 ${loading ? "opacity-50" : ""}`}>
                <SectionHead title="Filter Funnel"
                  desc={`${result.funnel.total_nodes} enter · ${result.candidate_count} survive all five sequential checks`} />
                <FilterFunnel funnel={result.funnel} removed={result.removed_by_check} />
              </section>
            )}

            {/* DAG + candidates */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <section className="card card-hover p-6">
                <DagTree levels={levels} result={result} />
              </section>
              <section className="card card-hover p-6">
                {result ? (
                  <CandidateTable candidates={result.candidate_set} />
                ) : (
                  <p className="text-sm text-slate-400">No result.</p>
                )}
              </section>
            </div>
          </>
        )}

        <footer className="mt-10 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] text-slate-400">
          {["deterministic", "zero-LLM", "silent exclusion", "GAP-5"].map((t, i) => (
            <span key={t} className="flex items-center gap-2">
              {i > 0 && <span className="text-slate-300">·</span>}
              {t}
            </span>
          ))}
          <span className="text-slate-300">—</span>
          <span>same graph, different user, different result</span>
        </footer>
      </main>
    </div>
  );
}

function SectionHead({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-sm font-semibold tracking-tight text-slate-900">{title}</h2>
      <p className="mt-0.5 text-xs text-slate-500">{desc}</p>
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
        <div className="absolute -left-[11px] top-1/2 z-10 hidden -translate-y-1/2 text-lg text-slate-300 md:block">
          ›
        </div>
      )}
      <div className={`card card-hover p-5 ${highlight ? "bg-gradient-to-br from-brand-50 to-white ring-1 ring-brand-200" : ""}`}>
        <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</div>
        <CountUp
          value={value}
          className={`mt-1 block text-[40px] font-extrabold leading-none tabular-nums tracking-tight ${
            highlight ? "text-brand-600" : "text-slate-900"
          }`}
        />
        <div className="mt-1.5 text-xs text-slate-400">{sub}</div>
      </div>
    </div>
  );
}

function Pill({ children, tone }: { children: React.ReactNode; tone: "emerald" | "sky" | "slate" }) {
  const map = {
    emerald: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    sky: "bg-sky-50 text-sky-700 ring-sky-200",
    slate: "bg-slate-100 text-slate-600 ring-slate-200",
  }[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold tracking-wide ring-1 ${map}`}>
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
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
    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${tone[role] ?? "bg-slate-100 text-slate-600"}`}>
      {role}
    </span>
  );
}

function Logo() {
  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 shadow-md shadow-brand-600/20">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
        <path d="M3 5h18l-7 8.2V20l-4 2v-8.8L3 5z" fill="white" />
      </svg>
    </div>
  );
}
