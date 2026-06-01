"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { UserLite, PipelineResult, GraphLevel } from "@/lib/types";
import FilterFunnel from "@/components/FilterFunnel";
import CandidateTable from "@/components/CandidateTable";
import DagTree from "@/components/DagTree";
import ComparisonView from "@/components/ComparisonView";

export default function Home() {
  const [users, setUsers] = useState<UserLite[]>([]);
  const [levels, setLevels] = useState<GraphLevel[]>([]);
  const [userId, setUserId] = useState<string>("U-PRIYA");
  const [result, setResult] = useState<PipelineResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [tab, setTab] = useState<"pipeline" | "compare">("pipeline");

  useEffect(() => {
    api.users().then(setUsers).catch((e) => setErr(String(e)));
    api.graph().then((g) => setLevels(g.levels)).catch(() => {});
  }, []);

  async function run(id: string) {
    setLoading(true);
    setErr(null);
    try {
      setResult(await api.pipeline(id));
    } catch (e) {
      setErr(String(e));
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (userId) run(userId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const sel = users.find((u) => u.id === userId);

  return (
    <main className="mx-auto max-w-7xl px-4 py-6">
      {/* Header */}
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-50">
            BRAHMO Rules Engine
          </h1>
          <p className="text-sm text-slate-400">
            BFS Traversal + 5-Check Filter · knowledge graph → candidate set
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 font-semibold text-emerald-300">
            ZERO LLM
          </span>
          <span className="rounded-full bg-sky-500/15 px-3 py-1 font-semibold text-sky-300">
            DETERMINISTIC
          </span>
          {result && (
            <span className="rounded-full bg-slate-700/40 px-3 py-1 font-mono text-slate-300">
              backend: {result.backend}
            </span>
          )}
        </div>
      </header>

      {/* Tabs */}
      <div className="mb-4 flex gap-2">
        {(["pipeline", "compare"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${
              tab === t
                ? "bg-slate-700 text-white"
                : "bg-slate-800/50 text-slate-400 hover:text-slate-200"
            }`}
          >
            {t === "pipeline" ? "Pipeline" : "Compare users"}
          </button>
        ))}
      </div>

      {err && (
        <div className="mb-4 rounded-md border border-rose-500/40 bg-rose-500/10 p-3 text-sm text-rose-300">
          {err} — is the backend running on :8000? (<code>uvicorn main:app --port 8000</code>)
        </div>
      )}

      {tab === "compare" ? (
        <ComparisonView />
      ) : (
        <>
          {/* Controls */}
          <div className="mb-5 flex flex-wrap items-center gap-3 rounded-lg border border-line bg-panel/60 p-3">
            <label className="text-sm text-slate-300">User</label>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="rounded-md border border-line bg-ink px-3 py-1.5 text-sm text-slate-100"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} — {u.role}, L{u.ceiling_level}, {u.department}
                </option>
              ))}
            </select>
            <button
              onClick={() => run(userId)}
              className="rounded-md bg-emerald-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500"
            >
              {loading ? "Running…" : "Run Pipeline"}
            </button>
            {sel && (
              <span className="text-xs text-slate-400">
                clearance: {sel.compliance_clearance.length
                  ? sel.compliance_clearance.join(", ")
                  : "none"}
              </span>
            )}
            {result && (
              <span className="ml-auto font-mono text-xs text-slate-300">
                {result.pipeline_timing.total_ms} ms · {result.candidate_count} nodes ·
                0 LLM calls
              </span>
            )}
          </div>

          {/* Stage summary cards */}
          {result && (
            <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
              <StageCard label="TOTAL" value={result.funnel.total_nodes} sub="in graph" />
              <StageCard label="BFS REACH" value={result.funnel.after_bfs} sub="reachable" />
              <StageCard label="+ ZONE 2" value={result.funnel.after_zone2} sub="combined" />
              <StageCard
                label="5-CHECK"
                value={result.candidate_count}
                sub="final set"
                highlight
              />
            </div>
          )}

          {/* Funnel */}
          {result && (
            <section className="mb-5 rounded-lg border border-line bg-panel/40 p-4">
              <h2 className="mb-3 text-sm font-semibold text-slate-200">
                Filter Funnel — where each check removed nodes
              </h2>
              <FilterFunnel funnel={result.funnel} />
            </section>
          )}

          {/* DAG + candidate set */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="rounded-lg border border-line bg-panel/40 p-4">
              <DagTree levels={levels} result={result} />
            </section>
            <section className="rounded-lg border border-line bg-panel/40 p-4">
              {result ? (
                <CandidateTable candidates={result.candidate_set} />
              ) : (
                <p className="text-sm text-slate-500">No result.</p>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}

function StageCard({
  label,
  value,
  sub,
  highlight,
}: {
  label: string;
  value: number;
  sub: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-lg border p-3 ${
        highlight
          ? "border-emerald-500/40 bg-emerald-500/10"
          : "border-line bg-panel/60"
      }`}
    >
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {label}
      </div>
      <div
        className={`text-3xl font-bold ${
          highlight ? "text-emerald-300" : "text-slate-100"
        }`}
      >
        {value}
      </div>
      <div className="text-xs text-slate-500">{sub}</div>
    </div>
  );
}
