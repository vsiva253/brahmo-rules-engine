"""
Module 2 — Entry Point Resolver.

Maps a user to the single hierarchy-level node where their BFS begins.

Rule (deterministic, data-driven — no hardcoded user IDs):
  1. Among levels whose `department` == user.department, pick the one whose
     level_number is closest to the user's ceiling. (A ward VIEWER lands on the
     ward; a department HOD lands on the department node.)
  2. If the user's department has no level in the hierarchy (e.g. pharmacy,
     quality, admin — cross-cutting roles), fall back to the org root. The
     permission ceiling then bounds what such a user can actually read.
"""
from __future__ import annotations

from typing import Optional


def resolve_entry_point(user, levels: list[dict]) -> dict:
    dept_levels = [l for l in levels if l.get("department") == user.department]
    if dept_levels:
        return min(
            dept_levels,
            key=lambda l: (abs(int(l["level_number"]) - user.ceiling_level),
                           int(l["level_number"])),
        )
    return _root(levels)


def _root(levels: list[dict]) -> dict:
    root: Optional[dict] = None
    for l in levels:
        if int(l["level_number"]) == 1:
            return l
        if root is None or int(l["level_number"]) < int(root["level_number"]):
            root = l
    return root
