"""Typed data structures for the BRAHMO Rules Engine."""
from __future__ import annotations

from dataclasses import dataclass, field
from typing import Optional


# The three compliance tags the system recognises. A node is blocked for a
# user when any of its tags is NOT covered by the user's clearance.
ALL_COMPLIANCE_TAGS = {"MNPI", "PHI", "CONFIDENTIAL"}


@dataclass
class User:
    id: str
    org_id: str
    name: str
    role: str
    department: str
    ceiling_level: int
    write_ceiling: Optional[int]
    compliance_clearance: list[str] = field(default_factory=list)

    @property
    def blocked_tags(self) -> set[str]:
        """Tags this user is NOT cleared to see -> used by the compliance check."""
        return ALL_COMPLIANCE_TAGS - set(self.compliance_clearance or [])

    @classmethod
    def from_row(cls, r: dict) -> "User":
        return cls(
            id=r["id"],
            org_id=r["org_id"],
            name=r["name"],
            role=r["role"],
            department=r["department"],
            ceiling_level=int(r["ceiling_level"]),
            write_ceiling=r.get("write_ceiling"),
            compliance_clearance=r.get("compliance_clearance") or [],
        )


@dataclass
class CandidateNode:
    """One annotated node in the output candidate set (contract with the
    downstream Composition Agent — not built in this assessment)."""
    id: str
    type: str
    title: str
    content: str
    importance: float
    zone: int
    zone_label: str
    hierarchy_level: int
    department: Optional[str]
    distance_from_entry: int
    compression_hint: str
    came_from_zone2: bool

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "type": self.type,
            "title": self.title,
            "content": self.content,
            "importance": self.importance,
            "zone": self.zone,
            "zone_label": self.zone_label,
            "hierarchy_level": self.hierarchy_level,
            "department": self.department,
            "distance_from_entry": self.distance_from_entry,
            "compression_hint": self.compression_hint,
            "came_from_zone2": self.came_from_zone2,
        }


ZONE_LABELS = {1: "ADDRESSED", 2: "GLOBAL", 3: "FLOATING"}


def compression_hint(distance: int) -> str:
    if distance <= 1:
        return "FULL"
    if distance == 2:
        return "COMPRESSED"
    return "CONSTRAINT_ONLY"
