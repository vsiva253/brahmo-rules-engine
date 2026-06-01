import type { UserLite, PipelineResult, GraphLevel } from "./types";

const BASE = process.env.NEXT_PUBLIC_API_BASE || "http://localhost:8000";

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`${path} -> ${res.status}`);
  return res.json();
}

export const api = {
  users: () => get<UserLite[]>("/api/users"),
  pipeline: (userId: string, explain = false) =>
    get<PipelineResult>(`/api/pipeline/${userId}${explain ? "?explain=true" : ""}`),
  graph: () => get<{ levels: GraphLevel[]; total_nodes: number }>("/api/graph"),
  compare: (ids: string[]) =>
    get<any[]>(`/api/compare?users=${encodeURIComponent(ids.join(","))}`),
};
