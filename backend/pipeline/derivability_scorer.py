"""
INNOVATION — Deterministic, ZERO-LLM derivability scorer.

The pipeline itself filters on the PRE-COMPUTED `derivability_score` column
(Check 5), exactly as the spec requires — no model runs at query time. This
module is the offline batch job that WOULD produce that column: a transparent,
reproducible heuristic that scores how much of a node an AI already knows from
general training.

Core idea — derivability is the tension between two signals:
  * GENERIC signal  (raises score): definitional/textbook phrasing the model
    already holds — "is a/are", "what is", "mechanism of action", "standard
    dose", "normal ... range".
  * ORG-SPECIFIC signal (lowers score): tokens that only exist inside THIS
    organisation — "Supra", a named clinician/decision, a year, a vendor, a
    patient, a specific dosing protocol, an incident, a percentage/policy.

This cleanly separates the spec's worked example:
  "Standard dose of Paracetamol is 650mg"          -> HIGH (generic)
  "Supra uses Paracetamol 650mg QDS first-line
   post-TKR, decision by Dr. Vikram Jan 2025"      -> LOW  (org-specific)

The score is `generic_weight / (generic_weight + specific_weight)`, clamped —
purely a function of the text, so the same input always yields the same score.
"""
from __future__ import annotations

import re

GENERIC_PATTERNS = [
    r"\bis an?\b", r"\bare\b", r"\bwhat is\b", r"\bmechanism\b",
    r"\bstandard (adult )?dose\b", r"\bnormal\b.*\brange", r"\bdefined as\b",
    r"\balso called\b", r"\brisk factors\b", r"\bsymptoms\b",
    r"\bclassified as\b", r"\bconsists of\b",
]

SPECIFIC_PATTERNS = [
    r"\bSupra\b", r"\bDr\.\s", r"\bdecision\b", r"\bpolicy\b", r"\bprotocol\b",
    r"\bincident\b", r"\b20\d\d\b", r"\bZimmer\b|\bSmith & Nephew\b|\bAbbott\b",
    r"\bpatient\b|\bRajan\b|\bPadma\b|\bAadhya\b", r"\bward\b", r"\bward log\b",
    r"\bRs\b|\bCr\b|%", r"\bSBAR\b|\bNABH\b|\bIRB\b", r"\bboard\b|\bHR\b",
    r"\bbudget\b|\bvendor\b|\bcontract\b|\bnegotiat", r"\bQDS\b|\bBD\b|\bSC\b",
    r"\bfirst-line\b", r"\bvalid until\b|\bsuperseded\b|\bhold\b",
]


def _count(patterns, text) -> int:
    t = text.lower()
    total = 0
    for p in patterns:
        total += len(re.findall(p, t, flags=re.IGNORECASE))
    return total


def score_text(title: str, content: str) -> float:
    text = f"{title}. {content}"
    generic = _count(GENERIC_PATTERNS, text)
    specific = _count(SPECIFIC_PATTERNS, text)
    # Smoothed ratio: base 1.0 of generic mass so short generic facts still
    # score high; each org-specific hit pulls the score down sharply.
    g = 1.0 + 1.5 * generic
    s = 0.4 + 2.0 * specific
    raw = g / (g + s)
    return round(max(0.0, min(1.0, raw)), 2)


def score_node(node: dict) -> float:
    return score_text(node.get("title", ""), node.get("content", ""))


def audit(nodes: list[dict], threshold: float = 0.7) -> list[dict]:
    """Compare the heuristic against the stored seed scores. Used by the
    /derivability endpoint to demonstrate the scorer is sane + deterministic."""
    rows = []
    for n in nodes:
        computed = score_node(n)
        stored = float(n["derivability_score"])
        rows.append({
            "id": n["id"],
            "title": n["title"],
            "stored": stored,
            "computed": computed,
            "stored_derivable": stored >= threshold,
            "computed_derivable": computed >= threshold,
            "agree": (stored >= threshold) == (computed >= threshold),
        })
    return rows
