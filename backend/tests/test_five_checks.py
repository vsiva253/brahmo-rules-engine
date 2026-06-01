"""The 5 sequential checks: monotonic funnel + each check's specific effect."""
from pipeline.runner import run_pipeline


def test_funnel_is_monotonic_non_increasing(repo):
    for uid in [u["id"] for u in repo.users()]:
        f = run_pipeline(repo, uid)["funnel"]
        seq = [
            f["after_bfs"], f["after_zone2"],  # zone2 only adds, handled below
        ]
        checks = [
            f["after_check1_isolation"], f["after_check2_compliance"],
            f["after_check3_permission"], f["after_check4_temporal"],
            f["after_check5_derivability"],
        ]
        assert f["after_zone2"] >= f["after_bfs"]            # injection adds
        assert checks == sorted(checks, reverse=True)         # checks only remove


def test_compliance_hides_mnpi_from_uncleared(repo):
    priya = {c["id"] for c in run_pipeline(repo, "U-PRIYA")["candidate_set"]}
    assert "N-O11" not in priya  # MNPI
    assert "N-O12" not in priya  # MNPI + CONFIDENTIAL


def test_compliance_is_clearance_driven(repo):
    # Check 2 in isolation: identical reach/permission, only blocked_tags differ.
    # Proves the filter is driven by the user's clearance DATA, not hardcoding.
    levels = {"HL-05-ORTHO"}
    common = dict(org_id="supra", reachable_level_ids=levels,
                  allowed_level_ids=levels, threshold=1.0)
    no_clearance = repo.filter_nodes(blocked_tags={"MNPI", "PHI", "CONFIDENTIAL"}, **common)
    mnpi_cleared = repo.filter_nodes(blocked_tags={"PHI", "CONFIDENTIAL"}, **common)
    n0 = {n["id"] for n in no_clearance["survivors"]}
    n1 = {n["id"] for n in mnpi_cleared["survivors"]}
    assert "N-O11" not in n0      # MNPI hidden from uncleared
    assert "N-O11" in n1          # MNPI visible once cleared
    assert "N-O12" not in n1      # still hidden — needs CONFIDENTIAL too


def test_permission_blocks_below_ceiling(repo):
    priya = {c["id"] for c in run_pipeline(repo, "U-PRIYA")["candidate_set"]}
    vikram = {c["id"] for c in run_pipeline(repo, "U-VIKRAM")["candidate_set"]}
    # N-O02 sits at level 8; Priya's ceiling is 10 -> blocked; Vikram (HOD) -> ok
    assert "N-O02" not in priya
    assert "N-O02" in vikram


def test_temporal_excludes_superseded(repo):
    for uid in ["U-SURESH", "U-SHARMA", "U-ANANYA"]:
        ids = {c["id"] for c in run_pipeline(repo, uid)["candidate_set"]}
        assert "N-M08" not in ids  # SUPERSEDED Sepsis v2


def test_derivability_excludes_generic_knowledge(repo):
    suresh = {c["id"] for c in run_pipeline(repo, "U-SURESH")["candidate_set"]}
    for generic in ("N-D01", "N-D02", "N-D03", "N-D04", "N-D05"):
        assert generic not in suresh  # AI already knows these
