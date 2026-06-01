# BRAHMO Rules Engine — BFS Traversal + 5-Check Filter Pipeline

A **deterministic, ZERO-LLM** pipeline that takes a knowledge graph of clinical
nodes and filters it down to the right candidate set **for one specific user**.
Same graph, same code — the result changes only because the user changes.

> Nurse Priya (VIEWER, L10) sees **13** nodes. Dr. Vikram (HOD, L4) sees **21**.
> Admin Suresh (ADMIN, L1) sees **42**. From the identical 50-node graph.

```
permission compile → entry point → BFS reach → Zone 2 inject → 5 checks → candidate set
        O(1)            data-driven    DAG-up      global safety   SQL WHERE     annotated JSON
```

The five sequential sieves:

| # | Check | Rule | Removes |
|---|-------|------|---------|
| 1 | ISOLATION | `org_id = user.org_id` | other tenants |
| 2 | COMPLIANCE | node tags ∩ user.blocked_tags = ∅ | MNPI/PHI/CONFIDENTIAL beyond clearance |
| 3 | PERMISSION | compiled `can_read(level)` (Zone 2 exempt) | nodes above the user's ceiling |
| 4 | TEMPORAL | not SUPERSEDED/EXPIRED, still valid | stale / replaced protocols |
| 5 | DERIVABILITY | `derivability_score < threshold` | facts the AI already knows |

---

## Quick start (offline — no Supabase needed)

The system ships with an in-memory backend generated from `supabase/seed.sql`,
so it runs end-to-end with zero external setup.

### 1. Backend (FastAPI)

```bash
# from repo root
python3 -m venv venv && source venv/bin/activate    # Windows: .\venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt

cd backend
python build_seed_json.py          # regenerate data/seed.json from seed.sql (already committed)
uvicorn main:app --reload --port 8000
```

Backend is now at `http://localhost:8000` (try `/api/health`, `/docs`).

### 2. Frontend (Next.js + Tailwind)

```bash
cd frontend
npm install
npm run dev                         # http://localhost:3000
```

Open **http://localhost:3000**, pick a user, watch the funnel.

### 3. Tests

```bash
cd backend && python -m pytest -q   # 20 tests: BFS, 5 checks, e2e, surprise user
```

---

## Using real Supabase (optional, the "production" path)

The five checks are written to run as **PostgREST/SQL WHERE clauses** so that
restricted rows never leave the database (GAP-5). To use it:

1. Create a Supabase project (free tier).
2. SQL Editor → run `supabase/schema.sql`, then `supabase/seed.sql`.
   Verify: `SELECT COUNT(*) FROM knowledge_nodes;` → 50.
3. Copy `.env.example` → `.env`, set `SUPABASE_URL`, `SUPABASE_KEY`,
   `REPO_BACKEND=supabase`.
4. Restart uvicorn. `/api/health` now reports `"backend":"supabase"`.

Both backends implement the **same `filter_nodes` contract**; only *where* the
predicates execute differs (Python vs Postgres). See
[docs/architecture.md](docs/architecture.md).

---

## Project layout

```
.
├── supabase/
│   ├── schema.sql              # tables + indexes (run first)
│   └── seed.sql                # 1 org · 20 levels · 7 users · 50 nodes · edges
├── backend/
│   ├── build_seed_json.py      # parses seed.sql → data/seed.json (single source of truth)
│   ├── data/seed.json          # generated mirror used by the offline engine
│   ├── models.py               # User, CandidateNode
│   ├── repo.py                 # MemoryRepo + SupabaseRepo (the 5 checks live here)
│   ├── pipeline/
│   │   ├── permission_compiler.py   # O(1) {level: can_read/can_write}
│   │   ├── entry_point_resolver.py  # user.department → DAG leaf
│   │   ├── bfs_traversal.py         # upward DAG walk, visited set, multi-parent
│   │   ├── derivability_scorer.py   # INNOVATION: deterministic offline scorer
│   │   ├── candidate_assembler.py   # annotate type/importance/distance/compression
│   │   └── runner.py                # orchestrates + times each stage
│   ├── main.py                 # FastAPI endpoints
│   └── tests/                  # pytest: bfs / five_checks / pipeline
├── frontend/                   # Next.js app: funnel, DAG tree, candidate table, compare
└── docs/
    ├── architecture.md         # design + the spec-reconciliation decisions
    └── data_sources.md         # where every piece of clinical data came from
```

## API

| Endpoint | Purpose |
|----------|---------|
| `GET /api/health` | backend + zero-LLM flag |
| `GET /api/users` | dropdown data (7 users) |
| `GET /api/graph` | hierarchy levels for the DAG view |
| `GET /api/pipeline/{user_id}` | full result: funnel + timing + candidate set |
| `GET /api/compare?users=a,b,c` | side-by-side summaries |
| `GET /api/derivability` | innovation: heuristic scorer vs stored scores |

## Key properties (and how they're enforced)

- **Zero LLM** — no model call anywhere; Check 5 reads a pre-computed column.
- **Silent exclusion** — unauthorized nodes are simply absent; no 403, no
  "N nodes hidden". The funnel shows aggregate *counts*, never excluded content.
- **Dynamic, not hardcoded** — every check is driven by the user row. A brand-new
  user added as DATA flows through unchanged (see `test_surprise_user_no_code_change`).
- **GAP-5** — in Supabase mode the checks are SQL WHERE clauses; restricted rows
  never cross the network.
- **Deterministic** — same input → identical output, every run.

See [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) for the 20-minute walkthrough.
