# Demo Script — 20–25 min Loom walkthrough

Have both servers running before you hit record:
`uvicorn main:app --port 8000` and `npm run dev` (→ localhost:3000).
Speak the **bold** lines; they map to the rubric.

**Two shortcuts built for the demo:**
- **▶ Guided tour** button — auto-runs Priya → Vikram → Suresh with a caption for
  each. Use it if you want a fool-proof run; otherwise drive manually.
- **Click any funnel bar** — expands the exact nodes that check removed (ids,
  titles, why). This answers "show me a node Priya can't see and why" with a
  click. Note: this is an opt-in operator/audit overlay (`?explain=true`); the
  default candidate-set response stays silent.

---

## [2 min] Architecture — "Zero LLM, fully deterministic"

- Open `docs/architecture.md`, show the pipeline diagram.
- **"This is BRAHMO's L2 Rules Engine. Every decision is binary and
  deterministic — there is no LLM anywhere in this pipeline. An LLM making a
  permission decision would be a security failure."**
- Trace the flow: permission compile → entry point → BFS up the DAG → Zone 2
  inject → 5 sequential checks → annotated candidate set.
- **"One code path. Nothing branches on a username — behaviour comes entirely
  from the user's data row."**

## [5 min] Scenario 1 — the core pipeline (Nurse Priya)

- Select **Nurse Priya**. Point at the four stage cards: 50 → 20 (BFS) → 30
  (+Zone 2) → **13** final.
- Walk the **funnel**, narrating with numbers:
  - **"BFS reaches 20 of 50 nodes — only her department's spine and subtree."**
  - **"Zone 2 injects 10 global safety nodes → 30."**
  - **"Check 2 Compliance removes 5 MNPI/CONFIDENTIAL nodes she isn't cleared for → 25."**
  - **"Check 3 Permission removes 10 nodes below her L10 ceiling → 15."**
  - **"Check 5 Derivability removes 2 generic facts the AI already knows → 13."**
- Show the candidate set: grouped by type, each node with importance / level /
  distance / compression hint. **"This is the contract the downstream
  Composition Agent consumes."**
- Pipeline time badge: **"~0.1 ms — the whole thing, zero LLM calls."**

## [4 min] Scenario 2 — same graph, different user (Dr. Vikram)

- Switch the dropdown to **Dr. Vikram**. The final count jumps **13 → 21** live.
- **"Identical graph, identical code. He's an HOD, so the permission compiler
  lets him read all levels — those level-5 and level-8 ortho decisions Priya
  couldn't reach now appear."**
- Switch to the **Compare** tab: Priya 13 / Vikram 21 / Suresh 42 side by side.
  **"Same code, same graph, three completely different sets — driven only by the
  profile."**
- Concrete proof: **N-O02 (Paracetamol post-TKR, level 8, no sensitive tag)** —
  absent for Priya, present for Vikram. **"That's permission in isolation: not
  compliance, not department — purely her ceiling."**

## [3 min] Scenario 3 — silent exclusion + isolation (Priya)

- Back to Priya. Scroll the DAG tree: Cardiology, Paeds, Medicine branches are
  greyed `○ not reachable`.
- **"Her candidate set has zero Cardiology, Paeds, or Medicine nodes — but
  notice there is no error, no 'access denied', no 'N nodes hidden'. The
  unauthorized nodes are simply absent. That's silent exclusion — an attacker
  can't even infer they exist."**
- **"And the funnel only ever shows counts, never the content of an excluded
  node — that's how we keep an observable funnel without leaking."**

## [3 min] Scenario 4 — Zone 2 saves lives (Priya)

- In the candidate table, point at the cyan **◆ ZONE 2 GLOBAL** badges
  (N-G01 Warfarin-NSAID, etc.).
- Tick **"Remove Zone 2 injection"**. **"Watch — the drug-safety constraints
  disappear. Priya's BFS only walked the Ortho branch; without Zone 2 injection,
  the Warfarin-NSAID rule that could prevent a fatal GI bleed would never reach
  her session. That gap is the entire argument for Zone 2."**
- **"And these globals still passed all the other checks — they're not MNPI, not
  expired, not derivable."**

## [3 min] Innovation — deterministic derivability (no LLM)

- Open `http://localhost:8000/api/derivability` (or `backend/pipeline/derivability_scorer.py`).
- **"Check 5 filters on a pre-computed score — no model at query time. This is
  the offline batch job that produces that column: generic textbook phrasing
  raises the score, organisation-specific tokens lower it."**
- Give the example: **"'Standard dose of Paracetamol is 650mg' scores high — the
  AI knows it. 'Supra uses 650mg QDS post-TKR, decided by Dr. Vikram' scores low
  — that's org-specific and worth the tokens."**

## [5 min] Surprise user + scalability (live Q&A)

- **Surprise test:** ask them for the new profile. Add it to `supabase/seed.sql`
  (or insert via Supabase), re-run `build_seed_json.py`, refresh. **"No code
  change — the new role flows through the same pipeline. The entry point, the
  ceiling, the clearance all come from the row."** (Reference
  `test_surprise_user_no_code_change`.)
- **Scalability:** **"At 15,000 nodes nothing changes. BFS is bounded by the
  user's reachable subgraph — Priya touches ~8 levels regardless of total size.
  Checks 1–4 are indexed SQL WHERE clauses. Derivability is pre-computed. Latency
  is proportional to reachable nodes, not total nodes."**
- **"What if someone queries the DB directly?"** → **"In Supabase mode the checks
  are WHERE clauses / RLS, so restricted rows never leave Postgres — that's GAP-5.
  The Python layer never sees them."**

---

### Pre-record checklist
- [ ] Backend `/api/health` returns ok
- [ ] Dropdown shows all 7 users
- [ ] Priya 13 / Vikram 21 / Suresh 42
- [ ] Zone-2 toggle visibly drops the drug-safety nodes
- [ ] `pytest -q` → 20 passed (show it once)
