"""End-to-end pipeline: per-user differentiation, security, determinism."""
from pipeline.runner import run_pipeline


def test_different_users_different_candidate_sets(repo):
    sets = {uid: tuple(sorted(c["id"] for c in run_pipeline(repo, uid)["candidate_set"]))
            for uid in ["U-PRIYA", "U-VIKRAM", "U-SURESH"]}
    # The single most important property: same graph, same code, different output.
    assert sets["U-PRIYA"] != sets["U-VIKRAM"] != sets["U-SURESH"]
    assert len(set(sets.values())) == 3


def test_expected_counts_match_faq_targets(repo):
    counts = {uid: run_pipeline(repo, uid)["candidate_count"]
              for uid in ["U-PRIYA", "U-VIKRAM", "U-SURESH"]}
    # FAQ targets ~12 / ~25 / ~40. Our coherent model: 13 / 21 / 42.
    assert counts["U-PRIYA"] == 13
    assert counts["U-VIKRAM"] == 21
    assert counts["U-SURESH"] == 42
    assert counts["U-PRIYA"] < counts["U-VIKRAM"] < counts["U-SURESH"]


def test_vikram_is_superset_of_priya_minus_compliance(repo):
    # Vikram (HOD, reads all levels) sees everything Priya sees that survives
    # his (identical) compliance/temporal/derivability — proving permission is
    # the only axis separating them here.
    p = {c["id"] for c in run_pipeline(repo, "U-PRIYA")["candidate_set"]}
    v = {c["id"] for c in run_pipeline(repo, "U-VIKRAM")["candidate_set"]}
    assert p.issubset(v)


def test_priya_zero_cross_department_leak(repo):
    p = run_pipeline(repo, "U-PRIYA")
    depts = {c["department"] for c in p["candidate_set"] if c["department"]}
    assert depts == {"ortho"}


def test_priya_keeps_zone2_drug_safety(repo):
    p = run_pipeline(repo, "U-PRIYA")
    globals_in = [c["id"] for c in p["candidate_set"] if c["came_from_zone2"]]
    assert "N-G01" in globals_in  # Warfarin-NSAID — the life-saving global


def test_determinism_repeated_runs_identical(repo):
    a = run_pipeline(repo, "U-PRIYA")["candidate_set"]
    b = run_pipeline(repo, "U-PRIYA")["candidate_set"]
    assert [c["id"] for c in a] == [c["id"] for c in b]


def test_surprise_user_no_code_change(repo):
    """Simulates the live surprise test: a brand-new profile added only as DATA
    must flow through the same pipeline and produce a bounded, distinct set."""
    repo._d["users"].append({
        "id": "U-EXTERNAL", "org_id": "supra", "name": "External Auditor",
        "role": "AUDITOR", "department": "cardiology", "ceiling_level": 5,
        "write_ceiling": None, "compliance_clearance": ["MNPI"],
    })
    repo._users_by_id["U-EXTERNAL"] = repo._d["users"][-1]
    try:
        out = run_pipeline(repo, "U-EXTERNAL")
        assert out["candidate_count"] > 0
        # AUDITOR in cardiology with MNPI clearance sees cardiology + globals,
        # NOT ortho-only nodes.
        depts = {c["department"] for c in out["candidate_set"] if c["department"]}
        assert "ortho" not in depts
        assert out["candidate_count"] != run_pipeline(repo, "U-PRIYA")["candidate_count"]
    finally:
        repo._d["users"].pop()
        repo._users_by_id.pop("U-EXTERNAL", None)


def test_zero_llm_flag(repo):
    assert run_pipeline(repo, "U-PRIYA")["zero_llm"] is True
