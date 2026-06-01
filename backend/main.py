"""
BRAHMO Rules Engine — FastAPI app.

Run:  uvicorn main:app --reload --port 8000   (from the backend/ directory)

Endpoints:
  GET  /api/health
  GET  /api/users                 -> user dropdown data
  GET  /api/graph                 -> hierarchy levels (DAG viz) + node-per-level counts
  GET  /api/pipeline/{user_id}    -> full pipeline result (funnel + candidate set)
  GET  /api/compare?users=a,b,c   -> side-by-side summaries
  GET  /api/derivability          -> innovation: heuristic scorer vs stored scores
"""
from __future__ import annotations

import os

from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

load_dotenv(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env"))

from repo import get_repo  # noqa: E402
from pipeline.runner import run_pipeline  # noqa: E402
from pipeline import derivability_scorer  # noqa: E402

app = FastAPI(title="BRAHMO Rules Engine", version="1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

repo = get_repo()


@app.get("/api/health")
def health():
    return {"status": "ok", "backend": repo.backend, "zero_llm": True}


@app.get("/api/users")
def users():
    out = []
    for u in repo.users():
        out.append({
            "id": u["id"],
            "name": u["name"],
            "role": u["role"],
            "department": u["department"],
            "ceiling_level": u["ceiling_level"],
            "compliance_clearance": u.get("compliance_clearance") or [],
        })
    return out


@app.get("/api/graph")
def graph():
    levels = repo.levels()
    nodes = repo._d["knowledge_nodes"] if hasattr(repo, "_d") else repo._all("knowledge_nodes")  # type: ignore
    counts: dict[str, int] = {}
    for n in nodes:
        counts[n["hierarchy_level_id"]] = counts.get(n["hierarchy_level_id"], 0) + 1
    return {
        "levels": [
            {
                "id": l["id"],
                "level_number": l["level_number"],
                "level_name": l["level_name"],
                "department": l.get("department"),
                "parent_ids": l.get("parent_ids") or [],
                "zone": l["zone"],
                "node_count": counts.get(l["id"], 0),
            }
            for l in levels
        ],
        "total_nodes": len(nodes),
    }


@app.get("/api/pipeline/{user_id}")
def pipeline(user_id: str, explain: bool = False):
    try:
        return run_pipeline(repo, user_id, explain=explain)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@app.get("/api/compare")
def compare(users: str = Query(..., description="comma-separated user ids")):
    ids = [u.strip() for u in users.split(",") if u.strip()]
    out = []
    for uid in ids:
        try:
            r = run_pipeline(repo, uid)
        except ValueError:
            continue
        out.append({
            "user": r["user"],
            "user_name": r["user_name"],
            "role": r["role"],
            "department": r["department"],
            "ceiling_level": r["ceiling_level"],
            "entry_point": r["entry_point"],
            "funnel": r["funnel"],
            "candidate_count": r["candidate_count"],
            "total_ms": r["pipeline_timing"]["total_ms"],
            "candidate_ids": [c["id"] for c in r["candidate_set"]],
        })
    return out


@app.get("/api/derivability")
def derivability():
    nodes = repo._d["knowledge_nodes"] if hasattr(repo, "_d") else repo._all("knowledge_nodes")  # type: ignore
    org = repo.org()
    threshold = float((org.get("config") or {}).get("derivability_threshold", 0.7))
    rows = derivability_scorer.audit(nodes, threshold)
    agree = sum(1 for r in rows if r["agree"])
    return {
        "threshold": threshold,
        "agreement": f"{agree}/{len(rows)}",
        "note": "Heuristic batch scorer (ZERO-LLM). Pipeline filters on the "
                "stored column; this shows how that column is produced offline.",
        "rows": rows,
    }
