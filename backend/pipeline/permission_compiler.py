"""
Module 1 — Permission Compiler.

Compiles a user's role + ceiling into an O(1) lookup table
{level_number: {can_read, can_write}} ONCE per session. Every one of the
500+ per-node permission checks downstream is then a dict lookup, not a DB
round-trip (avoids the N+1 query disaster).

Role semantics follow the Setup Guide's compiler spec verbatim:
    VIEWER  : read levels >= ceiling, write nothing
    EDITOR  : read levels >= ceiling, write levels >= write_ceiling
    QUALITY : read levels >= ceiling, write levels >= write_ceiling
    AUDITOR : read levels >= ceiling, write nothing (clearance grants MNPI)
    HOD     : read ALL levels,        write levels >= ceiling
    ADMIN   : read ALL levels,        write ALL levels

Lower level_number = higher in the org (Hospital = 1 ... Patient = 12), so
"read levels >= ceiling" means a low-authority VIEWER sees granular/operational
levels but NOT the strategic top of the tree.
"""
from __future__ import annotations

MAX_LEVEL = 15
READ_ALL_ROLES = {"HOD", "ADMIN"}
WRITE_ALL_ROLES = {"ADMIN"}
NO_WRITE_ROLES = {"VIEWER", "AUDITOR"}


class CompiledPermissions:
    def __init__(self, table: dict[int, dict[str, bool]], role: str, ceiling: int):
        self._t = table
        self.role = role
        self.ceiling = ceiling

    def can_read(self, level_number: int) -> bool:
        entry = self._t.get(level_number)
        return bool(entry and entry["can_read"])

    def can_write(self, level_number: int) -> bool:
        entry = self._t.get(level_number)
        return bool(entry and entry["can_write"])

    def readable_levels(self) -> set[int]:
        return {lvl for lvl, v in self._t.items() if v["can_read"]}

    def as_dict(self) -> dict[int, dict[str, bool]]:
        return self._t


def compile_permissions(user) -> CompiledPermissions:
    role = user.role
    ceiling = user.ceiling_level
    write_ceiling = user.write_ceiling

    table: dict[int, dict[str, bool]] = {}
    for lvl in range(1, MAX_LEVEL + 1):
        if role in READ_ALL_ROLES:
            can_read = True
        else:
            can_read = lvl >= ceiling

        if role in WRITE_ALL_ROLES:
            can_write = True
        elif role in NO_WRITE_ROLES or write_ceiling is None:
            can_write = False
        elif role == "HOD":
            can_write = lvl >= ceiling
        else:  # EDITOR, QUALITY
            can_write = lvl >= write_ceiling

        table[lvl] = {"can_read": can_read, "can_write": can_write}
    return CompiledPermissions(table, role, ceiling)
