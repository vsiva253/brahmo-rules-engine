"""BFS traversal: upward reach, multi-parent dedupe, cycle safety."""
from models import User
from pipeline.entry_point_resolver import resolve_entry_point
from pipeline.bfs_traversal import bfs_reach


def _reach(repo, user_id):
    u = User.from_row(repo.user(user_id))
    entry = resolve_entry_point(u, repo.levels())
    return u, entry, bfs_reach(u, repo.levels(), entry["id"])


def test_priya_entry_is_ortho_ward(repo):
    _, entry, _ = _reach(repo, "U-PRIYA")
    assert entry["id"] == "HL-10-ORTHO-W"


def test_priya_reaches_spine_to_root(repo):
    _, _, reach = _reach(repo, "U-PRIYA")
    # walks UP to the hospital root
    for anc in ("HL-08-ORTHO-GEN", "HL-05-ORTHO", "HL-03-CLIN", "HL-01"):
        assert anc in reach["ancestors"]


def test_priya_does_not_reach_other_departments(repo):
    _, _, reach = _reach(repo, "U-PRIYA")
    for foreign in ("HL-05-CARDIO", "HL-05-PAEDS", "HL-05-MED", "HL-05-ICU"):
        assert foreign not in reach["reachable_level_ids"]


def test_multiparent_post_tkr_reached_once(repo):
    # Post-TKR has parents [Ortho, Surgery]; Priya reaches it via Ortho, deduped.
    _, _, reach = _reach(repo, "U-PRIYA")
    assert "HL-08-POST-TKR" in reach["reachable_level_ids"]


def test_admin_reaches_everything(repo):
    _, _, reach = _reach(repo, "U-SURESH")
    assert len(reach["reachable_level_ids"]) == len(repo.levels())


def test_visited_set_terminates_on_cycle():
    """An accidental cycle must not infinite-loop (visited set)."""
    levels = [
        {"id": "A", "level_number": 1, "level_name": "A", "department": "x",
         "parent_ids": ["C"], "zone": 1},
        {"id": "B", "level_number": 2, "level_name": "B", "department": "x",
         "parent_ids": ["A"], "zone": 1},
        {"id": "C", "level_number": 3, "level_name": "C", "department": "x",
         "parent_ids": ["B"], "zone": 1},  # C -> B -> A -> C cycle
    ]
    u = User("u", "o", "n", "VIEWER", "x", 1, None, [])
    reach = bfs_reach(u, levels, "A")
    assert reach["reachable_level_ids"] == {"A", "B", "C"}
