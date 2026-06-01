"""
Module 6 — Candidate Set Assembler.

Annotates each surviving node with the metadata the downstream Composition
Agent consumes, and groups/sorts for presentation. This is the interface
contract — the pipeline's job ends here (it does NOT compress or build a prompt).
"""
from __future__ import annotations

from models import CandidateNode, ZONE_LABELS, compression_hint

# CONSTRAINT first (safety), then ANTI_PATTERN, DECISION, FACT.
TYPE_ORDER = {"CONSTRAINT": 0, "ANTI_PATTERN": 1, "DECISION": 2, "FACT": 3}


def assemble(survivors: list[dict], distance_by_level: dict[str, int],
             level_number: dict[str, int]) -> list[CandidateNode]:
    out: list[CandidateNode] = []
    for n in survivors:
        lid = n["hierarchy_level_id"]
        dist = distance_by_level.get(lid, 99)
        zone = int(n["zone"])
        out.append(CandidateNode(
            id=n["id"],
            type=n["type"],
            title=n["title"],
            content=n["content"],
            importance=float(n["importance"]),
            zone=zone,
            zone_label=ZONE_LABELS.get(zone, "ADDRESSED"),
            hierarchy_level=level_number.get(lid, 0),
            department=n.get("department"),
            distance_from_entry=dist,
            compression_hint=compression_hint(dist),
            came_from_zone2=(zone == 2),
        ))
    out.sort(key=lambda c: (TYPE_ORDER.get(c.type, 9), -c.importance, c.id))
    return out


def group_by_type(cands: list[CandidateNode]) -> dict[str, list[dict]]:
    groups: dict[str, list[dict]] = {}
    for c in cands:
        groups.setdefault(c.type, []).append(c.to_dict())
    return groups
