"""
Module 3 — BFS Traversal over the hierarchy-level DAG.

Walks the level DAG (via `parent_ids`) to determine which levels — and
therefore which knowledge nodes — a user can structurally reach.

Reachability for a user's entry point E:
    reachable = ancestors(E)        (walk UP via parent_ids — the spine to root)
              ∪ department-subtree   (every level tagged with the user's dept)
              ∪ descendants(E)       (walk DOWN via child edges)

Why the department-subtree term: a ward nurse must reach sibling sub-units of
her own department (e.g. the TKR unit, the multi-parent Post-TKR area) that are
not strictly on her ancestor spine. This single rule also yields the correct
behaviour for a root-entry ADMIN (descendants(root) == whole graph) and for the
multi-parent Post-TKR node (reached once, via the Ortho parent, deduped by the
visited set).

A `visited` set guarantees every level is processed exactly once — this both
handles multi-parent DAG nodes and makes the traversal safe against an
accidental cycle (it can never infinite-loop).
"""
from __future__ import annotations

from collections import deque


def _index(levels: list[dict]):
    parents: dict[str, list[str]] = {}
    children: dict[str, list[str]] = {}
    for l in levels:
        lid = l["id"]
        parents.setdefault(lid, [])
        children.setdefault(lid, [])
    for l in levels:
        lid = l["id"]
        for p in (l.get("parent_ids") or []):
            parents[lid].append(p)
            children.setdefault(p, []).append(lid)
    return parents, children


def _walk(start: str, adj: dict[str, list[str]]) -> set[str]:
    """BFS over `adj` from start; visited set prevents reprocessing / cycles."""
    seen = {start}
    q = deque([start])
    while q:
        cur = q.popleft()
        for nxt in adj.get(cur, []):
            if nxt not in seen:
                seen.add(nxt)
                q.append(nxt)
    return seen


def bfs_reach(user, levels: list[dict], entry_id: str) -> dict:
    parents, children = _index(levels)
    dept_of = {l["id"]: l.get("department") for l in levels}

    ancestors = _walk(entry_id, parents)        # includes entry
    descendants = _walk(entry_id, children)      # includes entry
    dept_subtree = {lid for lid, d in dept_of.items() if d and d == user.department}

    reachable = ancestors | descendants | dept_subtree

    # Distance = shortest undirected hop count from entry over parent/child edges
    undirected: dict[str, list[str]] = {l["id"]: [] for l in levels}
    for lid, ps in parents.items():
        for p in ps:
            undirected[lid].append(p)
            undirected[p].append(lid)
    distance = _bfs_distance(entry_id, undirected)

    return {
        "entry_id": entry_id,
        "reachable_level_ids": reachable,
        "ancestors": ancestors,
        "descendants": descendants,
        "dept_subtree": dept_subtree,
        "distance_by_level": distance,
    }


def _bfs_distance(start: str, undirected: dict[str, list[str]]) -> dict[str, int]:
    dist = {start: 0}
    q = deque([start])
    while q:
        cur = q.popleft()
        for nxt in undirected.get(cur, []):
            if nxt not in dist:
                dist[nxt] = dist[cur] + 1
                q.append(nxt)
    return dist
