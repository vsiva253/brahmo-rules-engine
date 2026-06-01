# Data Sources

This document records where every piece of data in the system came from, as
required by the assessment.

## Summary

All seed data — the organisation, the 20-level hierarchy DAG, the 7 user
profiles, the 50 knowledge nodes, and the 10 edges — is the **seed data
provided in the BRAHMO Assessment Setup Guide**. It was transcribed verbatim
into [`supabase/seed.sql`](../supabase/seed.sql), which is the single source of
truth. `backend/data/seed.json` is generated from it by
[`backend/build_seed_json.py`](../backend/build_seed_json.py) so the two backends
can never drift.

We did **not** invent or source external clinical data: the assessment supplies
a fixed 50-node dataset and the task is the filtering pipeline over it. Building
our own clinical corpus would change the expected outputs the graders verify
against.

## Per-table provenance

| Table | Rows | Source |
|-------|:----:|--------|
| `organizations` | 1 | Setup Guide — "Supra Multi-Specialty Hospital" |
| `hierarchy_levels` | 20 | Setup Guide — 15-level DAG definition (incl. multi-parent Post-TKR, Zone-2 Global) |
| `users` | 7 | Setup Guide — Priya, Vikram, Ananya, Sharma, Ravi, Sunita, Suresh |
| `knowledge_nodes` | 50 | Setup Guide — 10 global + 15 ortho + 8 medicine + 5 cardio + 3 paeds + 4 admin + 5 high-derivability |
| `edges` | 10 | Setup Guide — typed relationships (SUPPORTS, DERIVED_FROM, SUPERSEDES, REQUIRES) |

## Clinical content notes

The clinical facts embedded in the seed nodes (e.g. Warfarin–NSAID interaction,
DVT prophylaxis with Enoxaparin, the WHO 5-moment hand hygiene, Morse Fall
Scale) are standard, widely-published clinical knowledge as written by the
assessment authors. They are used **as opaque text** by this pipeline — the
engine never interprets clinical meaning; it only filters on structured metadata
(org, level, tags, status, derivability score). No external medical database,
API, or LLM was consulted to produce or validate them.

## Intentional transcription change

The Setup Guide seed uses a few non-ASCII characters (the ₹ rupee sign and the °
degree sign). To keep `seed.sql` encoding-safe across Postgres clients and the
SQL→JSON parser, these were transcribed as ASCII:

- `₹4.2 Cr` → `Rs 4.2 Cr` (nodes N-O11, N-A01, N-A02)
- `36.1-37.2°C` → `36.1-37.2C` (node N-D03)

These are cosmetic and do not affect any filter (no check reads these
substrings). Everything else — ids, levels, tags, scores, statuses,
`valid_until`, `superseded_by` — is byte-for-byte from the guide.

## Derivability scores

The `derivability_score` on each node is the value provided in the Setup Guide
seed. Separately, `backend/pipeline/derivability_scorer.py` implements a
deterministic, zero-LLM heuristic that *reproduces* such scores offline (the
"innovation" component); `GET /api/derivability` shows its agreement with the
provided values. The pipeline itself always filters on the stored column, never
the live heuristic.
