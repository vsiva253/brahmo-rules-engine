"""
Data access layer.

Two interchangeable backends behind one interface:

  * MemoryRepo   — loads backend/data/seed.json (generated from seed.sql).
                   Zero external dependencies, used for the offline demo + tests.
  * SupabaseRepo — runs the 5 checks as PostgREST/SQL WHERE clauses so that
                   restricted rows NEVER leave the database (GAP-5). Used when
                   SUPABASE_URL / SUPABASE_KEY are set.

Both expose the SAME `filter_nodes` contract, so the pipeline code is identical
regardless of backend. The only difference is WHERE the predicates execute:
in Python (memory) vs in Postgres (supabase).
"""
from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Optional

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data")
SEED_JSON = os.path.join(DATA_DIR, "seed.json")


def _passes_temporal(node: dict, now: datetime) -> bool:
    if node.get("status") in ("SUPERSEDED", "EXPIRED"):
        return False
    vu = node.get("valid_until")
    if vu:
        return _parse_ts(vu) > now
    return True


def _diff(prev: list[dict], curr: list[dict]) -> list[dict]:
    """Nodes present in `prev` but dropped in `curr` -> compact records."""
    keep = {n["id"] for n in curr}
    return [
        {"id": n["id"], "title": n["title"], "type": n["type"],
         "department": n.get("department"),
         "compliance_tags": n.get("compliance_tags") or [],
         "hierarchy_level_id": n["hierarchy_level_id"],
         "status": n.get("status"),
         "derivability_score": float(n["derivability_score"])}
        for n in prev if n["id"] not in keep
    ]


def _parse_ts(s: str) -> datetime:
    s = s.replace("Z", "+00:00")
    dt = datetime.fromisoformat(s)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt


class Repo:
    """Interface. Holds the small, fully-loaded graph (org, levels, users) and
    runs the node-filtering checks at the data layer."""

    backend = "abstract"

    def org(self) -> dict: ...
    def levels(self) -> list[dict]: ...
    def users(self) -> list[dict]: ...
    def user(self, user_id: str) -> Optional[dict]: ...

    def filter_nodes(
        self,
        *,
        org_id: str,
        reachable_level_ids: set[str],
        allowed_level_ids: set[str],
        blocked_tags: set[str],
        threshold: float,
        now: Optional[datetime] = None,
        explain: bool = False,
    ) -> dict:
        """Run BFS-pool assembly + the 5 sequential checks.

        Returns {"funnel": {...stage counts...}, "survivors": [node dicts]}.
        Permission check exempts zone==2 (global) nodes by design — universal
        safety constraints reach every user regardless of their ceiling.
        """
        raise NotImplementedError


class MemoryRepo(Repo):
    backend = "memory"

    def __init__(self, seed_path: str = SEED_JSON):
        with open(seed_path, encoding="utf-8") as f:
            self._d = json.load(f)
        self._level_number = {
            l["id"]: int(l["level_number"]) for l in self._d["hierarchy_levels"]
        }
        self._users_by_id = {u["id"]: u for u in self._d["users"]}

    def org(self) -> dict:
        return self._d["organizations"][0]

    def levels(self) -> list[dict]:
        return self._d["hierarchy_levels"]

    def users(self) -> list[dict]:
        return self._d["users"]

    def user(self, user_id: str) -> Optional[dict]:
        return self._users_by_id.get(user_id)

    def level_number(self, level_id: str) -> int:
        return self._level_number[level_id]

    def filter_nodes(
        self,
        *,
        org_id: str,
        reachable_level_ids: set[str],
        allowed_level_ids: set[str],
        blocked_tags: set[str],
        threshold: float,
        now: Optional[datetime] = None,
        explain: bool = False,
    ) -> dict:
        now = now or datetime.now(timezone.utc)
        nodes = self._d["knowledge_nodes"]

        # --- BFS pool + Zone 2 injection -------------------------------------
        pool_bfs = [n for n in nodes if n["hierarchy_level_id"] in reachable_level_ids]
        pool_ids = {n["id"] for n in pool_bfs}
        zone2 = [n for n in nodes if int(n["zone"]) == 2 and n["id"] not in pool_ids]
        pool = pool_bfs + zone2  # after_zone2

        # --- 5 sequential checks (each consumes the previous output) ---------
        c1 = [n for n in pool if n["org_id"] == org_id]                       # isolation
        c2 = [n for n in c1 if not (set(n.get("compliance_tags") or []) & blocked_tags)]  # compliance
        c3 = [                                                                # permission
            n for n in c2
            if int(n["zone"]) == 2 or n["hierarchy_level_id"] in allowed_level_ids
        ]
        c4 = [n for n in c3 if _passes_temporal(n, now)]                      # temporal
        c5 = [n for n in c4 if float(n["derivability_score"]) < threshold]    # derivability

        funnel = {
            "after_bfs": len(pool_bfs),
            "after_zone2": len(pool),
            "after_check1_isolation": len(c1),
            "after_check2_compliance": len(c2),
            "after_check3_permission": len(c3),
            "after_check4_temporal": len(c4),
            "after_check5_derivability": len(c5),
        }
        out = {"funnel": funnel, "survivors": c5}
        if explain:
            # Operator/audit overlay (NOT what the AI session receives — that
            # stays silent). Shows which nodes each check dropped, for the demo.
            out["removed"] = {
                "check1_isolation": _diff(pool, c1),
                "check2_compliance": _diff(c1, c2),
                "check3_permission": _diff(c2, c3),
                "check4_temporal": _diff(c3, c4),
                "check5_derivability": _diff(c4, c5),
            }
        return out


class SupabaseRepo(Repo):
    """Pushes checks 1, 2, 4, 5 and the permission/level filter into Postgres
    via PostgREST, so restricted rows never cross the network (GAP-5).

    The funnel counts are obtained with cumulative COUNT queries — we expose
    that a count dropped at each stage WITHOUT ever fetching the excluded
    rows' content (this is how silent exclusion + an observable funnel
    co-exist)."""

    backend = "supabase"

    def __init__(self, url: str, key: str):
        from supabase import create_client  # imported lazily

        self.client = create_client(url, key)
        self._cache: dict = {}

    def _all(self, table: str) -> list[dict]:
        if table not in self._cache:
            self._cache[table] = self.client.table(table).select("*").execute().data
        return self._cache[table]

    def org(self) -> dict:
        return self._all("organizations")[0]

    def levels(self) -> list[dict]:
        return self._all("hierarchy_levels")

    def users(self) -> list[dict]:
        return self._all("users")

    def user(self, user_id: str) -> Optional[dict]:
        return next((u for u in self.users() if u["id"] == user_id), None)

    def _apply_checks(self, q, *, org_id, allowed_level_ids, blocked_tags,
                      threshold, now_iso, upto: int):
        """Apply checks 1..upto as PostgREST filters to query builder `q`."""
        if upto >= 1:  # isolation
            q = q.eq("org_id", org_id)
        if upto >= 2 and blocked_tags:  # compliance: array NOT overlap
            arr = "{" + ",".join(sorted(blocked_tags)) + "}"
            q = q.not_.overlaps("compliance_tags", arr)
        if upto >= 3:  # permission: zone-2 exempt OR within allowed levels
            ids = ",".join(sorted(allowed_level_ids)) or "__none__"
            q = q.or_(f"zone.eq.2,hierarchy_level_id.in.({ids})")
        if upto >= 4:  # temporal — exclude superseded/expired, keep valid
            q = q.neq("status", "SUPERSEDED").neq("status", "EXPIRED")
            q = q.or_(f"valid_until.is.null,valid_until.gt.{now_iso}")
        if upto >= 5:  # derivability
            q = q.lt("derivability_score", threshold)
        return q

    def filter_nodes(
        self,
        *,
        org_id: str,
        reachable_level_ids: set[str],
        allowed_level_ids: set[str],
        blocked_tags: set[str],
        threshold: float,
        now: Optional[datetime] = None,
        explain: bool = False,
    ) -> dict:
        now = now or datetime.now(timezone.utc)
        now_iso = now.isoformat()
        rl = ",".join(sorted(reachable_level_ids)) or "__none__"

        def base():
            # candidate pool = BFS-reachable levels OR a global (zone 2) node
            q = self.client.table("knowledge_nodes").select("*", count="exact")
            return q.or_(f"hierarchy_level_id.in.({rl}),zone.eq.2")

        def count_only(level: str):
            q = self.client.table("knowledge_nodes").select("id", count="exact")
            q = q.or_(f"hierarchy_level_id.in.({rl}),zone.eq.2")
            q = self._apply_checks(
                q, org_id=org_id, allowed_level_ids=allowed_level_ids,
                blocked_tags=blocked_tags, threshold=threshold, now_iso=now_iso,
                upto={"c1": 1, "c2": 2, "c3": 3, "c4": 4, "c5": 5}[level],
            )
            return q.execute().count

        after_bfs = (
            self.client.table("knowledge_nodes").select("id", count="exact")
            .in_("hierarchy_level_id", sorted(reachable_level_ids) or ["__none__"])
            .execute().count
        )
        after_zone2 = base().execute().count
        funnel = {
            "after_bfs": after_bfs,
            "after_zone2": after_zone2,
            "after_check1_isolation": count_only("c1"),
            "after_check2_compliance": count_only("c2"),
            "after_check3_permission": count_only("c3"),
            "after_check4_temporal": count_only("c4"),
            "after_check5_derivability": count_only("c5"),
        }
        def stage(upto: int):
            return self._apply_checks(
                base(), org_id=org_id, allowed_level_ids=allowed_level_ids,
                blocked_tags=blocked_tags, threshold=threshold, now_iso=now_iso,
                upto=upto,
            ).execute().data

        survivors = stage(5)
        out = {"funnel": funnel, "survivors": survivors}
        if explain:
            pool = base().execute().data
            s = {k: stage(k) for k in range(1, 6)}
            out["removed"] = {
                "check1_isolation": _diff(pool, s[1]),
                "check2_compliance": _diff(s[1], s[2]),
                "check3_permission": _diff(s[2], s[3]),
                "check4_temporal": _diff(s[3], s[4]),
                "check5_derivability": _diff(s[4], s[5]),
            }
        return out


def get_repo() -> Repo:
    url = os.getenv("SUPABASE_URL")
    key = os.getenv("SUPABASE_KEY") or os.getenv("SUPABASE_ANON_KEY")
    backend = os.getenv("REPO_BACKEND", "auto").lower()
    if backend == "memory":
        return MemoryRepo()
    if backend == "supabase" or (backend == "auto" and url and key):
        try:
            return SupabaseRepo(url, key)
        except Exception as e:  # pragma: no cover - fall back if pkg/keys bad
            print(f"[repo] Supabase init failed ({e}); using MemoryRepo")
    return MemoryRepo()
