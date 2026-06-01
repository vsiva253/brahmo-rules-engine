"""
Pipeline Orchestrator.

Wires the modules together and times each stage. The SAME code path runs for
every user — only the user-profile DATA changes the result. There is no
per-user branching anywhere (that is what makes the surprise-user test pass).

Stage order (each stage's output feeds the next):
    compile permissions -> resolve entry -> BFS reach -> [Zone 2 + 5 checks] -> assemble
"""
from __future__ import annotations

import time
from datetime import datetime, timezone

from models import User
from repo import Repo
from pipeline.permission_compiler import compile_permissions
from pipeline.entry_point_resolver import resolve_entry_point
from pipeline.bfs_traversal import bfs_reach
from pipeline.candidate_assembler import assemble, group_by_type


def _ms(t0: float) -> float:
    return round((time.perf_counter() - t0) * 1000, 2)


def run_pipeline(repo: Repo, user_id: str, *, now: datetime | None = None,
                 explain: bool = False) -> dict:
    now = now or datetime.now(timezone.utc)
    urow = repo.user(user_id)
    if urow is None:
        raise ValueError(f"unknown user {user_id}")
    user = User.from_row(urow)

    levels = repo.levels()
    level_number = {l["id"]: int(l["level_number"]) for l in levels}
    org = repo.org()
    threshold = float((org.get("config") or {}).get("derivability_threshold", 0.7))

    timing: dict[str, float] = {}

    # 1. Permission compiler — O(1) lookup, built once.
    t = time.perf_counter()
    perms = compile_permissions(user)
    timing["permission_compile_ms"] = _ms(t)

    # 2. Entry point.
    t = time.perf_counter()
    entry = resolve_entry_point(user, levels)
    timing["entry_resolve_ms"] = _ms(t)

    # 3. BFS reach.
    t = time.perf_counter()
    reach = bfs_reach(user, levels, entry["id"])
    timing["bfs_ms"] = _ms(t)

    reachable_level_ids = reach["reachable_level_ids"]
    # Permission-allowed levels = reachable levels the compiled perms can read.
    allowed_level_ids = {
        lid for lid in reachable_level_ids
        if perms.can_read(level_number.get(lid, 0))
    }

    # 4 + 5. Zone 2 injection + 5 sequential checks (data layer).
    t = time.perf_counter()
    result = repo.filter_nodes(
        org_id=user.org_id,
        reachable_level_ids=reachable_level_ids,
        allowed_level_ids=allowed_level_ids,
        blocked_tags=user.blocked_tags,
        threshold=threshold,
        now=now,
        explain=explain,
    )
    timing["zone2_and_checks_ms"] = _ms(t)

    # 6. Assemble candidate set.
    t = time.perf_counter()
    cands = assemble(result["survivors"], reach["distance_by_level"], level_number)
    timing["assemble_ms"] = _ms(t)

    timing["total_ms"] = round(sum(timing.values()), 2)

    funnel = {"total_nodes": len(_all_nodes(repo)), **result["funnel"]}

    return {
        "user": user.id,
        "user_name": user.name,
        "role": user.role,
        "department": user.department,
        "ceiling_level": user.ceiling_level,
        "compliance_clearance": user.compliance_clearance,
        "entry_point": entry["id"],
        "entry_point_name": entry["level_name"],
        "backend": repo.backend,
        "zero_llm": True,
        "pipeline_timing": timing,
        "funnel": funnel,
        "bfs": {
            "reachable_levels": sorted(reachable_level_ids),
            "allowed_levels": sorted(allowed_level_ids),
            "ancestors": sorted(reach["ancestors"]),
            "department_subtree": sorted(reach["dept_subtree"]),
        },
        "candidate_count": len(cands),
        "candidate_set": [c.to_dict() for c in cands],
        "candidate_groups": group_by_type(cands),
        # operator/audit overlay — present only when explain=true; the candidate
        # set itself stays silent (no indication of what was excluded).
        "removed_by_check": result.get("removed"),
    }


def _all_nodes(repo: Repo) -> list:
    # total graph size (for the funnel's first bar); memory + supabase safe.
    if hasattr(repo, "_d"):
        return repo._d["knowledge_nodes"]
    return repo._all("knowledge_nodes")  # type: ignore[attr-defined]
